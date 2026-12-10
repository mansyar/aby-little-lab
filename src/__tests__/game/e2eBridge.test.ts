import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  E2EFixItMachineState,
  E2EHubGroups,
  E2EHubPlayTime,
  E2EHubToast,
  E2EParentGuideState,
  E2EProgressState,
  E2ERecoverState,
  E2ERobotPathState,
  E2ERoundGeometry,
  E2ERoundTarget,
  E2ESettingsState,
} from "../../game/e2eBridge";
import { initE2EBridge } from "../../game/e2eBridge";
import { addProfile, earnSticker } from "../../utils/storage";

/** The slice of a scene the bridge reads, with nothing of Phaser booted. */
interface FakeScene {
  scene: { key: string };
  completedRounds?: number;
  e2eRoundGeometry?: () => E2ERoundGeometry | null;
  e2eHubTiles?: () => E2ERoundTarget[];
  e2eHubRibbonTiles?: () => E2ERoundTarget[];
  e2eHubToast?: () => E2EHubToast | null;
  e2eParentGuide?: () => E2EParentGuideState | null;
  e2eHubReady?: () => boolean;
  e2eSettings?: () => E2ESettingsState;
  e2eHubPlayTime?: () => E2EHubPlayTime;
  e2eHubGroups?: () => E2EHubGroups;
  e2eRecoverButton?: () => E2ERecoverState | null;
  e2eRobotPath?: () => E2ERobotPathState | null;
  e2eFixItMachine?: () => E2EFixItMachineState | null;
}

interface FakeGame {
  game: Phaser.Game;
  scenes: FakeScene[];
}

/** A game whose active-scene list is read live, so a test can swap scenes. */
function createGame(scenes: FakeScene[]): FakeGame {
  const game = {
    scene: {
      getScenes: () => scenes,
    },
  } as unknown as Phaser.Game;
  return { game, scenes };
}

/** A minimal active scene with no progress dots and no geometry hook. */
function sceneWith(key: string): FakeScene {
  return { scene: { key } };
}

/** Installs the bridge behind `?e2e=1` and returns it. */
function install(scenes: FakeScene[] = []): FakeGame {
  window.history.replaceState({}, "", "/?e2e=1");
  const fake = createGame(scenes);
  initE2EBridge(fake.game);
  return fake;
}

/**
 * The settings state of a scene that publishes no panel: no gate, no panel, and
 * the second page at rest. A fresh object each call, so an assertion against it
 * compares values rather than a shared reference.
 */
function noPanelSettings(): E2ESettingsState {
  return {
    gate: null,
    open: false,
    toggles: [],
    progressRow: null,
    progress: null,
    pace: null,
    narrationPace: "gentle",
    helpButton: null,
    help: null,
    degraded: false,
    voiceLine: null,
    resetRow: null,
    resetConfirm: null,
    page: 0,
    switchPage: { x: 0, y: 0 },
    backupRows: [],
    backupResult: "",
    choices: [],
  };
}

describe("initE2EBridge", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
    delete window.__abyE2E;
  });

  afterEach(() => {
    delete window.__abyE2E;
    window.history.replaceState({}, "", "/");
  });

  describe("the gate", () => {
    it("installs nothing without the query parameter", () => {
      const { game } = createGame([sceneWith("Hub")]);

      initE2EBridge(game);

      expect(window.__abyE2E).toBeUndefined();
    });

    it("installs nothing for a value other than 1", () => {
      window.history.replaceState({}, "", "/?e2e=true");

      initE2EBridge(createGame([sceneWith("Hub")]).game);

      expect(window.__abyE2E).toBeUndefined();
    });

    it("leaves an installed bridge untouched when the parameter is gone", () => {
      install([sceneWith("Hub")]);
      const installed = window.__abyE2E;

      window.history.replaceState({}, "", "/");
      initE2EBridge(createGame([sceneWith("Other")]).game);

      expect(window.__abyE2E).toBe(installed);
      expect(window.__abyE2E?.activeSceneKey()).toBe("Hub");
    });

    it("installs a frozen object for ?e2e=1", () => {
      install([sceneWith("Hub")]);

      const bridge = window.__abyE2E;

      expect(bridge).toBeDefined();
      expect(Object.isFrozen(bridge)).toBe(true);
      expect(Object.keys(bridge ?? {}).sort()).toEqual([
        "activeSceneKey",
        "coPlayPrompt",
        "fixItMachine",
        "hubGroups",
        "hubPlayTime",
        "hubReady",
        "hubRibbonTiles",
        "hubTiles",
        "hubToast",
        "parentGuide",
        "profileCount",
        "recover",
        "repeatMachine",
        "robotPath",
        "roundGeometry",
        "roundIndex",
        "settings",
        "stickerCount",
        "watchMeDemoPlaying",
      ]);
    });
  });

  describe("robotPath", () => {
    /** A whole-board state; every field is one the scene would really publish. */
    function robotPathState(commands: E2ERobotPathState["commands"]): E2ERobotPathState {
      return {
        round: 0,
        solution: ["up", "right"],
        commands,
        palette: [
          { dir: "up", x: 332, y: 560 },
          { dir: "right", x: 452, y: 560 },
          { dir: "down", x: 572, y: 560 },
          { dir: "left", x: 692, y: 560 },
        ],
        slots: [0, 1, 2, 3, 4, 5].map((index) => ({
          index,
          x: 252 + index * 104,
          y: 676,
          filled: index < commands.length,
        })),
        go: { x: 920, y: 676 },
        robot: { x: 512, y: 438 },
        star: { x: 636, y: 190 },
        runs: 0,
        solved: false,
      };
    }

    it("returns null when the active scene publishes no robot-path hook", () => {
      install([sceneWith("Hub")]);

      expect(window.__abyE2E?.robotPath()).toBeNull();
    });

    it("returns null when no scene is active", () => {
      install([]);

      expect(window.__abyE2E?.robotPath()).toBeNull();
    });

    it("reflects a placement immediately, without caching the board", () => {
      let commands: E2ERobotPathState["commands"] = [];
      const scene = sceneWith("RobotPath");
      scene.e2eRobotPath = () => robotPathState(commands);
      install([scene]);

      const empty = window.__abyE2E?.robotPath();
      expect(empty?.commands).toEqual([]);
      expect(empty?.slots.every((slot) => !slot.filled)).toBe(true);

      commands = ["up"];
      const placed = window.__abyE2E?.robotPath();
      expect(placed?.commands).toEqual(["up"]);
      expect(placed?.slots[0]?.filled).toBe(true);
      expect(placed?.slots[1]?.filled).toBe(false);
      expect(placed?.solution).toEqual(["up", "right"]);
      expect(placed?.palette.map((arrow) => arrow.dir)).toEqual(["up", "right", "down", "left"]);
    });
  });

  describe("fixItMachine", () => {
    /** A whole-workshop state; every field is one the scene would really publish. */
    function fixItMachineState(tape: E2EFixItMachineState["tape"]): E2EFixItMachineState {
      return {
        round: 0,
        solution: ["lift", "spray", "stack"],
        tape,
        bugIndex: 1,
        solved: false,
        wrongTaps: 0,
        hintLevel: 0,
        failedRuns: 0,
        trayOpen: false,
        cards: tape.map((_, index) => ({ index, x: 296 + index * 108, y: 552 })),
        tray: [],
        go: { x: 896, y: 664 },
        machine: { x: 664, y: 320 },
        goal: { x: 236, y: 232 },
      };
    }

    it("returns null when the active scene publishes no machine hook", () => {
      install([sceneWith("Hub")]);

      expect(window.__abyE2E?.fixItMachine()).toBeNull();
    });

    it("returns null when no scene is active", () => {
      install([]);

      expect(window.__abyE2E?.fixItMachine()).toBeNull();
    });

    it("reflects a repair immediately, without caching the tape", () => {
      let tape: E2EFixItMachineState["tape"] = ["lift", "paint", "stack"];
      const scene = sceneWith("FixItMachine");
      scene.e2eFixItMachine = () => fixItMachineState(tape);
      install([scene]);

      const wrong = window.__abyE2E?.fixItMachine();
      expect(wrong?.tape).toEqual(["lift", "paint", "stack"]);
      expect(wrong?.bugIndex).toBe(1);
      expect(wrong?.solved).toBe(false);

      tape = ["lift", "spray", "stack"];
      const repaired = window.__abyE2E?.fixItMachine();
      expect(repaired?.tape).toEqual(["lift", "spray", "stack"]);
      expect(repaired?.solution).toEqual(["lift", "spray", "stack"]);
      expect(repaired?.cards.map((card) => card.index)).toEqual([0, 1, 2]);
    });
  });

  describe("activeSceneKey", () => {
    it("follows the scene manager between calls", () => {
      const { scenes } = install();

      expect(window.__abyE2E?.activeSceneKey()).toBeNull();

      scenes.push(sceneWith("Hub"));
      expect(window.__abyE2E?.activeSceneKey()).toBe("Hub");

      scenes.splice(0, 1, sceneWith("ShapeSorter"));
      expect(window.__abyE2E?.activeSceneKey()).toBe("ShapeSorter");
    });
  });

  describe("profileCount", () => {
    it("reads the stored profile list at call time", () => {
      install();
      expect(window.__abyE2E?.profileCount()).toBe(1);

      addProfile("dog");
      expect(window.__abyE2E?.profileCount()).toBe(2);

      addProfile("pig");
      expect(window.__abyE2E?.profileCount()).toBe(3);
    });
  });

  describe("stickerCount", () => {
    it("counts the active profile's earned stickers at call time", () => {
      install();
      expect(window.__abyE2E?.stickerCount()).toBe(0);

      earnSticker("shape-sorter");
      expect(window.__abyE2E?.stickerCount()).toBe(1);

      earnSticker("memory-match");
      expect(window.__abyE2E?.stickerCount()).toBe(2);
    });
  });

  describe("roundIndex", () => {
    it("reports the scene's completed-round counter", () => {
      const scene = sceneWith("ShapeSorter");
      scene.completedRounds = 0;
      install([scene]);

      expect(window.__abyE2E?.roundIndex()).toBe(0);

      scene.completedRounds = 1;
      expect(window.__abyE2E?.roundIndex()).toBe(1);

      scene.completedRounds = 2;
      expect(window.__abyE2E?.roundIndex()).toBe(2);
    });

    it("reports -1 for a scene with no counter", () => {
      install([sceneWith("Hub")]);

      // -1 rather than 0: a journey asserting "on round 0" must fail if a game
      // scene stops publishing a counter, not pass on a coincidental zero.
      expect(window.__abyE2E?.roundIndex()).toBe(-1);
    });
  });

  describe("roundGeometry", () => {
    it("returns null when the active scene publishes no hook", () => {
      install([sceneWith("Hub")]);

      expect(window.__abyE2E?.roundGeometry()).toBeNull();
    });

    it("returns null when no scene is active", () => {
      install();

      expect(window.__abyE2E?.roundGeometry()).toBeNull();
    });

    it("returns the hook's live value", () => {
      const scene = sceneWith("MemoryMatch");
      const first: E2ERoundGeometry = {
        round: 0,
        targets: [{ id: "animal_cat", x: 320, y: 384 }],
      };
      scene.e2eRoundGeometry = () => first;
      install([scene]);

      expect(window.__abyE2E?.roundGeometry()).toBe(first);

      const second: E2ERoundGeometry = {
        round: 1,
        targets: [{ id: "animal_dog", x: 512, y: 384 }],
        slots: [{ id: "animal_dog", x: 512, y: 600 }],
      };
      scene.e2eRoundGeometry = () => second;
      expect(window.__abyE2E?.roundGeometry()).toBe(second);
    });
  });

  describe("hubTiles", () => {
    it("reports no tiles when the active scene publishes no hub hook", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.hubTiles()).toEqual([]);
    });

    it("reports no tiles when no scene is active", () => {
      install();

      expect(window.__abyE2E?.hubTiles()).toEqual([]);
    });

    it("returns the hook's live value", () => {
      const scene = sceneWith("Hub");
      const first: E2ERoundTarget[] = [
        { id: "0", x: 100, y: 200 },
        { id: "1", x: 260, y: 200 },
      ];
      scene.e2eHubTiles = () => first;
      install([scene]);

      expect(window.__abyE2E?.hubTiles()).toBe(first);

      const second: E2ERoundTarget[] = [{ id: "21", x: 512, y: 640 }];
      scene.e2eHubTiles = () => second;
      expect(window.__abyE2E?.hubTiles()).toBe(second);
    });
  });

  describe("hubRibbonTiles", () => {
    it("reports no tiles when the active scene publishes no hub hook", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.hubRibbonTiles()).toEqual([]);
    });

    it("reports no tiles when no scene is active", () => {
      install();

      expect(window.__abyE2E?.hubRibbonTiles()).toEqual([]);
    });

    it("returns the hook's live value", () => {
      const scene = sceneWith("Hub");
      const picks: E2ERoundTarget[] = [
        { id: "shape-sorter", x: 300, y: 166 },
        { id: "animal-trace", x: 500, y: 166 },
      ];
      scene.e2eHubRibbonTiles = () => picks;
      install([scene]);

      expect(window.__abyE2E?.hubRibbonTiles()).toBe(picks);
    });
  });

  describe("hubToast", () => {
    it("reports null when the active scene publishes no toast hook", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.hubToast()).toBeNull();
    });

    it("reports null when no scene is active", () => {
      install();

      expect(window.__abyE2E?.hubToast()).toBeNull();
    });

    it("follows the hook from showing to dismissed", () => {
      const scene = sceneWith("Hub");
      const showing: E2EHubToast = { button: { x: 512, y: 140 } };
      let toast: E2EHubToast | null = showing;
      scene.e2eHubToast = () => toast;
      install([scene]);

      expect(window.__abyE2E?.hubToast()).toEqual(showing);

      toast = null;
      expect(window.__abyE2E?.hubToast()).toBeNull();
    });
  });

  describe("parentGuide", () => {
    it("reports null when the active scene publishes no guide hook", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.parentGuide()).toBeNull();
    });

    it("reports null when no scene is active", () => {
      install();

      expect(window.__abyE2E?.parentGuide()).toBeNull();
    });

    it("follows the hook from showing to gone", () => {
      const scene = sceneWith("Hub");
      const showing = {
        gesture: "Hold Settings for three seconds to open parent settings.",
        voiceLine: "Checking for a voice…",
        guideButton: { x: 428, y: 150 },
        dismissButton: { x: 644, y: 150 },
      };
      let guide: typeof showing | null = showing;
      scene.e2eParentGuide = () => guide;
      install([scene]);

      expect(window.__abyE2E?.parentGuide()).toEqual(showing);

      guide = null;
      expect(window.__abyE2E?.parentGuide()).toBeNull();
    });
  });

  describe("hubReady", () => {
    it("is false when the active scene publishes no readiness hook", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.hubReady()).toBe(false);
    });

    it("is false when no scene is active", () => {
      install();

      expect(window.__abyE2E?.hubReady()).toBe(false);
    });

    it("follows the hub from entering to settled", () => {
      const scene = sceneWith("Hub");
      let ready = false;
      scene.e2eHubReady = () => ready;
      install([scene]);

      expect(window.__abyE2E?.hubReady()).toBe(false);

      ready = true;
      expect(window.__abyE2E?.hubReady()).toBe(true);
    });
  });

  describe("settings", () => {
    it("reports no gate and no panel when the active scene publishes no hook", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.settings()).toEqual(noPanelSettings());
    });

    it("reports no gate and no panel when no scene is active", () => {
      install();

      expect(window.__abyE2E?.settings()).toEqual(noPanelSettings());
    });

    it("follows the gate point, the panel and a toggle's own state", () => {
      const scene = sceneWith("Hub");
      let on = true;
      let state: E2ESettingsState = {
        ...noPanelSettings(),
        gate: { x: 1016, y: 32 },
        open: true,
        toggles: [{ id: "adaptive", x: 512, y: 449, on }],
        progressRow: { x: 512, y: 505 },
        degraded: true,
      };
      scene.e2eSettings = () => state;
      install([scene]);

      expect(window.__abyE2E?.settings().toggles[0]?.on).toBe(true);
      expect(window.__abyE2E?.settings().degraded).toBe(true);

      on = false;
      state = { ...state, toggles: [{ id: "adaptive", x: 512, y: 449, on }] };
      expect(window.__abyE2E?.settings().toggles[0]?.on).toBe(false);

      state = {
        ...noPanelSettings(),
        gate: { x: 1016, y: 32 },
      };
      expect(window.__abyE2E?.settings()).toEqual({
        ...noPanelSettings(),
        gate: { x: 1016, y: 32 },
      });
    });

    it("reports the Progress row's point and the overlay's live page", () => {
      const scene = sceneWith("Hub");
      const page0: E2EProgressState = {
        page: 0,
        pageCount: 5,
        lines: ["a", "b", "c"],
        prev: { x: 402, y: 559 },
        next: { x: 622, y: 559 },
      };
      const page1: E2EProgressState = {
        page: 1,
        pageCount: 5,
        lines: [],
        prev: { x: 402, y: 559 },
        next: { x: 622, y: 559 },
      };
      let progress: E2EProgressState | null = null;
      scene.e2eSettings = () => ({
        ...noPanelSettings(),
        gate: { x: 1016, y: 32 },
        open: true,
        progressRow: { x: 512, y: 505 },
        progress,
      });
      install([scene]);

      expect(window.__abyE2E?.settings().progressRow).toEqual({ x: 512, y: 505 });
      expect(window.__abyE2E?.settings().progress).toBeNull();

      progress = page0;
      expect(window.__abyE2E?.settings().progress).toBe(page0);

      progress = page1;
      const moved = window.__abyE2E?.settings().progress;
      expect(moved?.page).toBe(1);
      expect(moved?.lines).toEqual([]);
    });

    it("publishes the second page, its switch point and its three action rows", () => {
      const scene = sceneWith("Hub");
      let state: E2ESettingsState = {
        ...noPanelSettings(),
        gate: { x: 1016, y: 32 },
        open: true,
        page: 0,
        switchPage: { x: 512, y: 134 },
        backupRows: [],
        backupResult: "",
      };
      scene.e2eSettings = () => state;
      install([scene]);

      // Page one first: the switch is there, the backup rows are not.
      expect(window.__abyE2E?.settings().page).toBe(0);
      expect(window.__abyE2E?.settings().switchPage).toEqual({ x: 512, y: 134 });
      expect(window.__abyE2E?.settings().backupRows).toEqual([]);
      expect(window.__abyE2E?.settings().backupResult).toBe("");
      expect(window.__abyE2E?.settings().choices, "no card is open yet").toEqual([]);

      // A parent taps the switch: the same point now means "back to settings",
      // and the two rows it led to are live.
      state = {
        ...state,
        page: 1,
        backupRows: [
          { id: "export", point: { x: 512, y: 337 } },
          { id: "restore", point: { x: 512, y: 393 } },
          { id: "diagnostics", point: { x: 512, y: 449 } },
        ],
      };
      expect(window.__abyE2E?.settings().page).toBe(1);
      expect(window.__abyE2E?.settings().switchPage).toEqual({ x: 512, y: 134 });
      expect(window.__abyE2E?.settings().backupRows.map((row) => row.id)).toEqual([
        "export",
        "restore",
        "diagnostics",
      ]);
      expect(window.__abyE2E?.settings().backupRows[1]?.point).toEqual({ x: 512, y: 393 });

      // And the line the parent reads afterwards.
      state = { ...state, backupResult: "Saved aby-little-lab-backup-2026-11-08.json" };
      expect(window.__abyE2E?.settings().backupResult).toBe(
        "Saved aby-little-lab-backup-2026-11-08.json",
      );

      // And, once a picked file is accepted, the two buttons its card offers:
      // a journey taps these rather than copying the card's own geometry.
      state = {
        ...state,
        choices: [
          { id: "merge", point: { x: 512, y: 424 } },
          { id: "replace", point: { x: 512, y: 504 } },
        ],
      };
      expect(window.__abyE2E?.settings().choices.map((choice) => choice.id)).toEqual([
        "merge",
        "replace",
      ]);
      expect(window.__abyE2E?.settings().choices[1]?.point).toEqual({ x: 512, y: 504 });
    });

    it("reports the empty page again once the panel closes", () => {
      const scene = sceneWith("Hub");
      let state: E2ESettingsState = {
        ...noPanelSettings(),
        gate: { x: 1016, y: 32 },
        open: true,
        page: 1,
        switchPage: { x: 512, y: 134 },
        backupRows: [{ id: "restore", point: { x: 512, y: 393 } }],
        backupResult: "Nothing was restored.",
      };
      scene.e2eSettings = () => state;
      install([scene]);

      state = { ...noPanelSettings(), gate: { x: 1016, y: 32 } };
      expect(window.__abyE2E?.settings()).toEqual({
        ...noPanelSettings(),
        gate: { x: 1016, y: 32 },
      });
    });
  });

  describe("hubPlayTime", () => {
    it("reports spent budget and no nudge when the scene publishes no hook", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.hubPlayTime()).toEqual({ timeUp: false, nudging: false });
    });

    it("reports nothing when no scene is active", () => {
      install();

      expect(window.__abyE2E?.hubPlayTime()).toEqual({ timeUp: false, nudging: false });
    });

    it("follows the hub from locked to nudging", () => {
      const scene = sceneWith("Hub");
      let state: E2EHubPlayTime = { timeUp: true, nudging: false };
      scene.e2eHubPlayTime = () => state;
      install([scene]);

      expect(window.__abyE2E?.hubPlayTime()).toEqual({ timeUp: true, nudging: false });

      state = { timeUp: false, nudging: true };
      expect(window.__abyE2E?.hubPlayTime()).toEqual({ timeUp: false, nudging: true });
    });
  });

  describe("hubGroups", () => {
    it("reports All and no chips when the scene publishes no row", () => {
      install([sceneWith("ShapeSorter")]);

      expect(window.__abyE2E?.hubGroups()).toEqual({ selected: "all", chips: [] });
    });

    it("reports All and no chips when no scene is active", () => {
      install();

      expect(window.__abyE2E?.hubGroups()).toEqual({ selected: "all", chips: [] });
    });

    it("returns the hub's live selection and chip centres", () => {
      const scene = sceneWith("Hub");
      let state: E2EHubGroups = {
        selected: "all",
        chips: [{ id: "all", x: 247, y: 66 }],
      };
      scene.e2eHubGroups = () => state;
      install([scene]);

      expect(window.__abyE2E?.hubGroups()).toEqual(state);

      state = { selected: "numbers", chips: [{ id: "numbers", x: 459, y: 66 }] };
      expect(window.__abyE2E?.hubGroups()).toEqual(state);
    });
  });

  describe("recover", () => {
    it("reports null when no scene is active", () => {
      install();

      expect(window.__abyE2E?.recover()).toBeNull();
    });

    it("reports null while the recovery card is not the active scene", () => {
      const scene = sceneWith("Hub");
      // A hook on the wrong scene must not be enough: the card is only readable
      // while it is what Phaser is showing, so a journey cannot tap it early.
      scene.e2eRecoverButton = () => ({ button: { x: 1, y: 2 } });
      install([scene]);

      expect(window.__abyE2E?.recover()).toBeNull();
    });

    it("reports null when the card publishes no hook", () => {
      install([sceneWith("Recover")]);

      expect(window.__abyE2E?.recover()).toBeNull();
    });

    it("returns the hook's live value while the card is up", () => {
      const scene = sceneWith("Recover");
      const first: E2ERecoverState = { button: { x: 512, y: 560 } };
      let state: E2ERecoverState | null = first;
      scene.e2eRecoverButton = () => state;
      install([scene]);

      expect(window.__abyE2E?.recover()).toBe(first);

      state = null;
      expect(window.__abyE2E?.recover()).toBeNull();
    });
  });
});
