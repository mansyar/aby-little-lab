import { SettingsPanel } from "../../components/SettingsPanel";
import { HELP_TOPICS } from "../../components/settings/helpContent";
import {
  OVERLAY_ALPHA,
  PANEL_WIDTH,
  ROW_HIT_WIDTH,
  ROW_PITCH,
} from "../../components/settings/primitives";
import { createInstallTracker } from "../../utils/pwaInstall";
import type { InstallListenerMap, MockGameObject, MockScene } from "./SettingsPanel.support";
import {
  createFakeInstallTracker,
  createScene,
  createTrackerDeps,
  emitBeforeInstallPrompt,
  findLastTextByLabel,
  findTextByLabel,
  getRectangles,
  hitRectFor,
  listenerCount,
  triggerPointerdown,
} from "./SettingsPanel.support";

const { mockAudio } = vi.hoisted(() => ({
  mockAudio: {
    pauseBGM: vi.fn(),
    playBGM: vi.fn(),
    playCorrect: vi.fn(),
    setBGMEnabled: vi.fn(),
    setSFXEnabled: vi.fn(),
  },
}));

vi.mock("../../audio/AudioManager", () => ({
  AudioManager: {
    getInstance: () => mockAudio,
  },
}));

/**
 * The seam's browser effects are replaced with spies: this file may not open a
 * real picker, write a real download or reload a real page. `backupFilename`
 * stays real — it is pure, and the result line has to name the file the same
 * way the app does. The pure format module is untouched.
 */
vi.mock("../../utils/backupFile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/backupFile")>();
  return {
    ...actual,
    downloadBackup: vi.fn(),
    downloadText: vi.fn(),
    pickBackupFile: vi.fn(),
    reloadApp: vi.fn(),
    saveDiagnostics: vi.fn(),
  };
});

/**
 * `applyImport` writes the whole save, so each case decides its own verdict:
 * a real merge, or a refusal it wants to see on the result line.
 */
vi.mock("../../utils/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/storage")>();
  return { ...actual, applyImport: vi.fn() };
});

vi.mock("phaser", () => {
  class Rectangle {
    static Contains = vi.fn();

    constructor(
      readonly x: number,
      readonly y: number,
      readonly width: number,
      readonly height: number,
    ) {}
  }

  return {
    default: { Geom: { Rectangle } },
    Geom: { Rectangle },
  };
});

describe("SettingsPanel Parent Help integration", () => {
  /** Phaser texts carry x/y; this double only records them in the call args. */
  function positionTexts(scene: MockScene): void {
    scene.add.text.mock.results.forEach((result, index) => {
      const [x, y] = scene.add.text.mock.calls[index] as unknown as [number, number];
      const object = result.value as MockGameObject & { x: number; y: number };
      object.x = x;
      object.y = y;
    });
  }

  /** Opens Help through its real header control. */
  function openHelp(scene: MockScene): void {
    positionTexts(scene);
    triggerPointerdown(findTextByLabel(scene, "Help") as MockGameObject);
    positionTexts(scene);
  }

  /** Closes the last drawn ✕ — the overlay's, never the panel's. */
  function closeHelp(scene: MockScene): void {
    triggerPointerdown(findLastTextByLabel(scene, "✕") as MockGameObject);
  }

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("keeps one 96px header Help control in the same place on both pages", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openHelp(scene);
    closeHelp(scene);

    const point = panel.e2eHelpButton();
    const help = findTextByLabel(scene, "Help") as MockGameObject;
    expect(scene.children.bringToTop).toHaveBeenCalledWith(help);
    expect(point).toEqual({ x: 512 - PANEL_WIDTH / 2 + 36, y: 384 - 161 });
    const band = hitRectFor(scene, "Help");
    expect(band.right - band.left).toBe(96);
    expect(band.bottom - band.top).toBe(96);
    expect(listenerCount(findTextByLabel(scene, "Help") as MockGameObject, "pointerdown")).toBe(2);

    triggerPointerdown(findTextByLabel(scene, "Backup & restore ›") as MockGameObject);
    expect(panel.backupState().page).toBe(1);
    expect(panel.e2eHelpButton()).toEqual(point);
    expect(hitRectFor(scene, "Help")).toEqual(band);
    expect(scene.children.bringToTop).toHaveBeenCalledTimes(4);
    expect(scene.children.bringToTop).toHaveBeenLastCalledWith(help);
  });

  it("opens Help above either page and reveals the same page on close", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openHelp(scene);

    expect(panel.e2eHelp()).toMatchObject({
      screen: "topics",
      topicId: null,
      topicIndex: -1,
      topicCount: 8,
      title: "Parent Help",
    });
    expect(panel.backupState().page).toBe(0);

    const topic = HELP_TOPICS[2];
    if (!topic) throw new Error("expected a third help topic");
    triggerPointerdown(findTextByLabel(scene, topic.title) as MockGameObject);
    positionTexts(scene);
    expect(panel.e2eHelp()).toMatchObject({
      screen: "topic",
      topicId: topic.id,
      topicIndex: 2,
      title: topic.title,
    });
    closeHelp(scene);
    expect(panel.e2eHelp()).toBeNull();
    expect(panel.backupState().page).toBe(0);

    triggerPointerdown(findTextByLabel(scene, "Backup & restore ›") as MockGameObject);
    openHelp(scene);
    expect(panel.e2eHelp()?.screen).toBe("topics");
    expect(panel.backupState().page).toBe(1);
    closeHelp(scene);
    expect(panel.backupState().page).toBe(1);
  });

  it("closes on the backdrop without changing the page underneath", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    const rowCards = (): unknown[] =>
      getRectangles(scene)
        .filter(({ args }) => args?.[2] === ROW_HIT_WIDTH && args?.[3] === 68)
        .map(({ args }) => args);
    const rowsBefore = rowCards();
    openHelp(scene);

    const backdrop = getRectangles(scene).find(({ args }) => args?.[5] === OVERLAY_ALPHA);
    expect(backdrop).toBeDefined();
    if (!backdrop) throw new Error("expected the Help backdrop");
    expect(panel.e2eHelp()?.topics).toHaveLength(8);
    triggerPointerdown(backdrop.object as MockGameObject);

    expect(panel.e2eHelp()).toBeNull();
    expect(rowCards()).toEqual(rowsBefore);
    expect(panel.e2eToggles().map((toggle) => toggle.id)).toEqual(["bgm", "sfx", "adaptive"]);
  });

  it("survives repeated cycles without duplicating the menu or its listeners", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    for (let cycle = 0; cycle < 3; cycle += 1) {
      openHelp(scene);
      expect(panel.e2eHelp()?.topics.map((topic) => topic.id)).toEqual(
        HELP_TOPICS.map((topic) => topic.id),
      );
      closeHelp(scene);
      expect(panel.e2eHelp()).toBeNull();
    }

    expect(listenerCount(findTextByLabel(scene, "Help") as MockGameObject, "pointerdown")).toBe(2);
    expect(scene.add.text.mock.calls.filter((call) => call[2] === "Parent Help")).toHaveLength(3);
  });

  it("destroys Help along with Settings and then publishes no Help state", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    openHelp(scene);
    const backdrop = getRectangles(scene).find(({ args }) => args?.[5] === OVERLAY_ALPHA);
    if (!backdrop) throw new Error("expected the Help backdrop");

    panel.destroy();

    expect(panel.e2eOpen()).toBe(false);
    expect(panel.e2eHelpButton()).toBeNull();
    expect(panel.e2eHelp()).toBeNull();
    expect((backdrop.object as MockGameObject).destroy).toHaveBeenCalledTimes(1);
  });

  it("leaves settings and the saved data untouched across all eight topics", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    const togglesBefore = panel.e2eToggles();
    const saveBefore = localStorage.getItem("abby-little-lab:v2");
    openHelp(scene);

    for (const topic of HELP_TOPICS) {
      triggerPointerdown(findTextByLabel(scene, topic.title) as MockGameObject);
      positionTexts(scene);
      expect(panel.e2eHelp()?.topicId).toBe(topic.id);
      triggerPointerdown(findLastTextByLabel(scene, "Back to topics") as MockGameObject);
      positionTexts(scene);
    }
    closeHelp(scene);

    expect(panel.e2eToggles()).toEqual(togglesBefore);
    expect(localStorage.getItem("abby-little-lab:v2")).toBe(saveBefore);
  });
});

describe("SettingsPanel install control", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows an Install App button when the tracker is installable", () => {
    const scene = createScene();
    const tracker = createFakeInstallTracker("installable");

    new SettingsPanel(scene as never, tracker);

    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      "Install App",
      expect.objectContaining({ color: "#2b6cb0" }),
    );
  });

  it("calls tracker.prompt() when Install App is tapped", async () => {
    const scene = createScene();
    const tracker = createFakeInstallTracker("installable");
    new SettingsPanel(scene as never, tracker);

    const installButton = findTextByLabel(scene, "Install App");
    expect(installButton).toBeDefined();
    triggerPointerdown(installButton as MockGameObject);

    expect(tracker.prompt).toHaveBeenCalledTimes(1);

    // The row is a snapshot read once per open, so spending the prompt does not
    // rewrite the row already on screen - the next open is what drops it.
    expect(tracker.getState).toHaveBeenCalledTimes(1);
    expect(findTextByLabel(scene, "Install App")).toBeDefined();
  });

  it("gives the install button the row pitch band", () => {
    const scene = createScene();
    const tracker = createFakeInstallTracker("installable");
    new SettingsPanel(scene as never, tracker);

    const installButton = findTextByLabel(scene, "Install App") as MockGameObject;
    const config = installButton.setInteractive.mock.calls[0]?.[0] as {
      hitArea: { height: number; width: number };
    };
    expect(config.hitArea.width).toBe(ROW_HIT_WIDTH);
    expect(config.hitArea.height).toBe(ROW_PITCH);
  });

  it("shows a How to Install button on iOS and opens the instructions overlay on tap", () => {
    const scene = createScene();
    const tracker = createFakeInstallTracker("ios-howto");
    new SettingsPanel(scene as never, tracker);

    const howToButton = findTextByLabel(scene, "How to Install");
    expect(howToButton).toBeDefined();
    triggerPointerdown(howToButton as MockGameObject);

    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      expect.stringContaining("Add to Home Screen"),
      expect.anything(),
    );
  });

  it("shows no install control when the tracker reports hidden", () => {
    const scene = createScene();
    const tracker = createFakeInstallTracker("hidden");

    new SettingsPanel(scene as never, tracker);

    const texts = scene.add.text.mock.calls.map((call) => call[2] as string);
    expect(texts).not.toContain("Install App");
    expect(texts).not.toContain("How to Install");
  });

  it("shows no install row once the captured prompt has been spent", async () => {
    const { deps, listeners, promptEvent } = createTrackerDeps();
    const tracker = createInstallTracker(deps);
    emitBeforeInstallPrompt(listeners, promptEvent);
    // The parent tapped Install App and dismissed the browser dialog.
    await expect(tracker.prompt()).resolves.toBe(true);

    const scene = createScene();
    new SettingsPanel(scene as never, tracker);

    expect(findTextByLabel(scene, "Install App")).toBeUndefined();
  });

  it("shows Install App for a prompt captured before the panel was constructed", () => {
    const { deps, listeners, promptEvent } = createTrackerDeps();
    const tracker = createInstallTracker(deps);
    // The browser fires this once per page load, long before Settings opens.
    emitBeforeInstallPrompt(listeners, promptEvent);

    const scene = createScene();
    new SettingsPanel(scene as never, tracker);

    expect(findTextByLabel(scene, "Install App")).toBeDefined();
  });

  it("keeps capturing after the panel closes and offers the later prompt next time", () => {
    const { deps, listeners, promptEvent } = createTrackerDeps();
    const tracker = createInstallTracker(deps);

    const firstScene = createScene();
    new SettingsPanel(firstScene as never, tracker).destroy();
    // Fires while no panel exists at all.
    emitBeforeInstallPrompt(listeners, promptEvent);

    const secondScene = createScene();
    new SettingsPanel(secondScene as never, tracker);

    expect(findTextByLabel(secondScene, "Install App")).toBeDefined();
    expect(deps.removeEventListener).not.toHaveBeenCalled();
  });

  it("shows Install App for a prompt captured at boot, with no tracker injected", async () => {
    const listeners: InstallListenerMap = new Map();
    const promptEvent = { preventDefault: vi.fn(), prompt: vi.fn(() => Promise.resolve()) };
    vi.stubGlobal("window", {
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        listeners.set(type, listener);
      },
      removeEventListener: vi.fn(),
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal("navigator", { userAgent: "Android Chrome" });

    vi.resetModules();
    const pwa = await import("../../utils/pwaInstall");
    const { SettingsPanel: PanelAfterBoot } = await import("../../components/SettingsPanel");

    // What main.ts does before Phaser boots, then the event the page receives.
    pwa.initInstallPrompt();
    emitBeforeInstallPrompt(listeners, promptEvent);

    const scene = createScene();
    new PanelAfterBoot(scene as never);

    expect(findTextByLabel(scene, "Install App")).toBeDefined();
  });
});

describe("SettingsPanel version footer", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("renders the app version in a muted footer row", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      `v${__APP_VERSION__}`,
      expect.objectContaining({ color: "#a0aec0" }),
    );
  });

  it("centers the version footer under the title, clear of the install row", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    const call = scene.add.text.mock.calls.find((item) => item[2] === `v${__APP_VERSION__}`);
    expect(call).toBeDefined();
    const [x, y] = call as unknown as [number, number];
    expect(x).toBe(512);
    // Between the title (-161) and the BGM toggle (-103), inside the panel.
    expect(y).toBeGreaterThan(384 - 161);
    expect(y).toBeLessThan(384 - 103);
  });

  it("keeps the version footer non-interactive", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    const callIndex = scene.add.text.mock.calls.findIndex(
      (item) => item[2] === `v${__APP_VERSION__}`,
    );
    const footer = scene.add.text.mock.results[callIndex]?.value as MockGameObject;
    expect(footer.setInteractive).not.toHaveBeenCalled();
  });
});
