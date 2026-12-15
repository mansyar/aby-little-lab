import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  hubGroups,
  hubPlayTime,
  hubReady,
  hubRibbonTiles,
  hubTiles,
  hubToast,
  parentGuide,
  settings,
} from "../../game/hub/hubE2E";
import { registerHubPublishers } from "../../game/hub/hubE2ERegistry";
import { type MatchMediaStub, stubMatchMedia } from "../helpers/matchMediaStub";
import { type MockFn, type MockObject, MockScene, mockRegistry } from "../helpers/phaserMock";
import { settleLoad } from "../helpers/sceneFlowHarness";

// HubScene's e2e delegates dispatch through the publisher registry the lazy
// bridge chunk fills in the shipped app; register the real publishers here.
registerHubPublishers({
  hubTiles,
  hubRibbonTiles,
  hubGroups,
  hubToast,
  parentGuide,
  hubReady,
  settings,
  hubPlayTime,
});

const { mockAudio, mockRecordGamePlay, idleScheduler, artScheduler, chunkLoaders } = vi.hoisted(
  () => {
    const mockAudio = {
      init: vi.fn(),
      resume: vi.fn(),
      playBGM: vi.fn(),
      playCorrect: vi.fn(),
      playIncorrect: vi.fn(),
      playWin: vi.fn(),
      playSticker: vi.fn(),
      playPop: vi.fn(),
      playWake: vi.fn(),
      playFrogNote: vi.fn(),
      playIdleCall: vi.fn(),
    };
    const mockRecordGamePlay = vi.fn();
    /**
     * Manual idle scheduler: records every request so a test decides when an
     * idle slot fires. The prewarm engine keeps its real pacing (one import in
     * flight, cancelled slots dropped); only the platform clock is stood in for.
     */
    function createManualScheduler(): {
      request: (callback: () => void) => number;
      cancel: (handle: number) => void;
      /** Runs the oldest queued idle callback; false when none is pending. */
      fire: () => boolean;
      /** Number of idle callbacks still queued. */
      size: () => number;
      clear: () => void;
    } {
      const slots = new Map<number, () => void>();
      let nextHandle = 0;
      return {
        request(callback: () => void): number {
          nextHandle += 1;
          slots.set(nextHandle, callback);
          return nextHandle;
        },
        cancel(handle: number): void {
          slots.delete(handle);
        },
        fire(): boolean {
          const oldest = slots.entries().next();
          if (oldest.done) return false;
          slots.delete(oldest.value[0]);
          oldest.value[1]();
          return true;
        },
        size(): number {
          return slots.size;
        },
        clear(): void {
          slots.clear();
        },
      };
    }
    /** Drives the chunk pass; the art pass gets its own scheduler below. */
    const idleScheduler = createManualScheduler();
    /** Drives the art pass so chunk and art pacing stay independently observable. */
    const artScheduler = createManualScheduler();
    /** Three of the 22 lazy chunks, enough to observe order and pacing. */
    const chunkLoaders = {
      ShapeSorter: vi.fn(() => Promise.resolve("ShapeSorter")),
      AnimalTrace: vi.fn(() => Promise.resolve("AnimalTrace")),
      PopFreeze: vi.fn(() => Promise.resolve("PopFreeze")),
    };
    return { mockAudio, mockRecordGamePlay, idleScheduler, artScheduler, chunkLoaders };
  },
);

/**
 * Mock Phaser module. HubScene extends Phaser.Scene, which at runtime resolves
 * to MockScene. Every created game object records its event handlers in
 * mockRegistry so tests can drive interactions (e.g. tile taps) directly.
 */
vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

/** Mock AudioManager so create() can start/resume audio without real AudioContext. */
vi.mock("../../audio/AudioManager", () => ({
  AudioManager: {
    getInstance: () => mockAudio,
  },
}));

/** Mock scene components; their internals are covered by their own tests. */
vi.mock("../../components/Mascot", () => ({
  createCornerMascot: vi.fn(() => ({
    cheer: vi.fn(),
    wave: vi.fn(),
    flapGreeting: vi.fn(),
    nod: vi.fn(),
    idleLoop: vi.fn(),
    destroy: vi.fn(),
  })),
}));

vi.mock("../../components/ParentLock", () => ({
  ParentLock: class {
    destroy = vi.fn();
  },
}));

vi.mock("../../components/PwaToast", () => ({
  PwaToast: class {
    destroy = vi.fn();
    show = vi.fn();
  },
}));

vi.mock("../../components/SettingsPanel", () => ({
  SettingsPanel: class {
    private open = true;
    destroy(): void {
      this.open = false;
    }
    /** Matches production: liveness, not holder presence. */
    e2eOpen(): boolean {
      return this.open;
    }
  },
}));

/**
 * The game-entry art cue: idle prewarm must never create or show it (FR-2), so
 * the mock records construction and the art tests assert it stays untouched
 * while the Hub rasterizes keys.
 */
vi.mock("../../components/ArtLoadingCue", () => ({
  createArtLoadingCue: vi.fn(() => ({
    show: vi.fn(),
    clear: vi.fn(),
    destroy: vi.fn(),
  })),
}));

/** Hub-only browser bridges: keep them inert in tests. */
vi.mock("../../utils/pwaBridge", () => ({
  getPwaBridge: vi.fn(() => null),
}));

/** Speech is not available in the harness; the chip row's announcement is spied on. */
const { mockSpeech } = vi.hoisted(() => ({
  mockSpeech: {
    unlockSpeechForUserGesture: vi.fn(),
    speakSentence: vi.fn(() => true),
    setNarrationPace: vi.fn(),
  },
}));

vi.mock("../../utils/speech", () => mockSpeech);

/**
 * Lazy chunk loading is not exercised here; the retrying wrapper reports
 * success. The prewarm sees real loaders so its pacing and ordering can be
 * driven through the manual idle scheduler.
 */
vi.mock("../../scenes/sceneRegistry", () => ({
  ensureSceneLoaded: vi.fn(() => Promise.resolve()),
  loadSceneWithRetry: vi.fn(() => Promise.resolve(true)),
  sceneLoaders: chunkLoaders,
}));

/**
 * Partial prewarm mock: the real engines run (pacing, cancellation and the
 * shared queued sets are their contract), with a manual scheduler injected per
 * pass and the returned controller wrapped so a test can assert cancellation.
 * Chunk and art slots live on separate schedulers so each pass's pacing stays
 * independently observable.
 */
vi.mock("../../game/hub/prewarm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../game/hub/prewarm")>();
  return {
    ...actual,
    startPrewarm: vi.fn((options: StartPrewarmOptions) => {
      const controller = actual.startPrewarm({ ...options, scheduler: idleScheduler });
      return { cancel: vi.fn(() => controller.cancel()) };
    }),
    startArtPrewarm: vi.fn((options: StartArtPrewarmOptions) => {
      const controller = actual.startArtPrewarm({ ...options, scheduler: artScheduler });
      return { cancel: vi.fn(() => controller.cancel()) };
    }),
  };
});

/**
 * Partial storage mock: keep the real implementation (persistence assertions
 * stay meaningful) but spy on recordGamePlay to assert wiring. The spy calls
 * through to the real function so recorded plays actually persist.
 */
vi.mock("../../utils/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/storage")>();
  mockRecordGamePlay.mockImplementation((gameId: GameId) => {
    actual.recordGamePlay(gameId);
  });
  return { ...actual, recordGamePlay: mockRecordGamePlay };
});

import { createArtLoadingCue } from "../../components/ArtLoadingCue";
import { CHILD_ALBUM_SILHOUETTE_ALPHA } from "../../components/ChildStickerAlbum";
import { SettingsPanel } from "../../components/SettingsPanel";
import { music } from "../../game/art/music";
import { preloadArtGroups } from "../../game/art/registry";
import { shapes } from "../../game/art/shapes";
import { deriveAlbumSlots } from "../../game/childStickerAlbum";
import artGroupsSource from "../../game/hub/artGroups.ts?raw";
import { wideGridOrigin, wideTileCenter } from "../../game/hub/gridLayout";
import {
  RIBBON_ICON_DISPLAY,
  RIBBON_LABEL_FONT_SIZE,
  RIBBON_LABEL_Y_OFFSET,
  RIBBON_TILE_HEIGHT,
  RIBBON_TOP,
} from "../../game/hub/hubGridConstants";
import {
  ART_KEYS_BY_GAME,
  type ArtKeyEntry,
  type StartArtPrewarmOptions,
  type StartPrewarmOptions,
  startArtPrewarm,
  startPrewarm,
} from "../../game/hub/prewarm";
import { buildRibbonRow } from "../../game/hub/ribbonRow";
import { TIME_UP_TILE_ALPHA, TIME_UP_TILE_SCALE } from "../../game/hub/timeUpDim";
import { todaysPicks } from "../../game/hub/todaysPicks";
import { pagedTilePosition } from "../../game/hubPaging";
import { GAME_TILES } from "../../game/hubTiles";
import { HubScene } from "../../scenes/HubScene";
import hubSceneSource from "../../scenes/HubScene.ts?raw";
import { loadSceneWithRetry } from "../../scenes/sceneRegistry";
import type { GameId } from "../../types";
import {
  earnSticker,
  getActiveProfile,
  getProgress,
  recordGameResult,
  recordPlayTime,
  setPlayTimeLimit,
  updateSettings,
} from "../../utils/storage";

/** Read-only probe for the Hub's in-memory visit state (Phase 2). */
interface ReplayProbe {
  replayCue: {
    visit: { played: ReadonlySet<GameId>; lastPlayed: GameId | null };
    suggestion: GameId | null;
    ring: MockObject | undefined;
    recordPlay: (gameId: GameId) => void;
    prepareVisit: (profileId?: string) => void;
  };
  grid: {
    visibleGameEntries(): Array<{ gameId: GameId; target: { x: number; y: number } }>;
    spotlightGameId: GameId | null | undefined;
    spotlightGraphics: MockObject[];
  };
}

function replayProbe(scene: HubScene): ReplayProbe {
  return scene as unknown as ReplayProbe;
}

/** Returns the first object of the given kind registered for an event. */
function getHandler(kind: string, event: string): ((...args: unknown[]) => unknown) | undefined {
  return mockRegistry.find((obj) => obj.kind === kind && obj.handlers[event])?.handlers[event];
}

/** Scene-level input handlers captured by the mock Phaser input plugin. */
function sceneInputHandlers(scene: HubScene): Record<string, MockFn[]> {
  return (scene as unknown as { sceneInputHandlers: Record<string, MockFn[]> }).sceneInputHandlers;
}

/** Scale-manager handlers captured by the mock Phaser scale plugin. */
function scaleHandlers(scene: HubScene): Record<string, MockFn[]> {
  return (scene as unknown as { scaleHandlers: Record<string, MockFn[]> }).scaleHandlers;
}

describe("HubScene paged grid (narrow viewports)", () => {
  /** Builds a Hub on a small-phone landscape viewport (844x390 CSS px). */
  function createNarrowHub(): HubScene {
    const scene = new HubScene();
    (scene.scale as unknown as { displaySize: { width: number; height: number } }).displaySize = {
      width: 844,
      height: 390,
    };
    scene.create();
    return scene;
  }

  /** All paged-size tile rectangles (176x176) in creation order. */
  function pagedRects(): MockObject[] {
    return mockRegistry.filter((obj) => {
      const [, , w, h] = (obj.args ?? []) as unknown[];
      return obj.kind === "rectangle" && w === 176 && h === 176;
    });
  }

  /** The page-dot circles in creation order. */
  function pageDots(): MockObject[] {
    return mockRegistry.filter((obj) => {
      const [, y, r] = (obj.args ?? []) as unknown[];
      return obj.kind === "circle" && y === 640 && r === 8;
    });
  }

  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
    mockRecordGamePlay.mockClear();
    for (const fn of Object.values(mockAudio)) {
      fn.mockClear();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("renders exactly one page of 10 larger tiles and no wide tiles", () => {
    earnSticker(GAME_TILES[0].gameId);
    earnSticker(GAME_TILES[1].gameId);
    const scene = createNarrowHub();

    // AC-6: one earned sticker per visit, advancing with wrap-around.
    const probe = replayProbe(scene);
    expect([GAME_TILES[0].gameId, GAME_TILES[1].gameId]).toContain(probe.grid.spotlightGameId);
    const profileId = getActiveProfile().id;
    probe.replayCue.prepareVisit(profileId);
    const next = probe.grid.spotlightGameId;
    expect(next).not.toBeNull();
    probe.replayCue.prepareVisit(profileId);
    expect(probe.grid.spotlightGameId).not.toBe(next);
    probe.replayCue.prepareVisit(profileId);
    expect(probe.grid.spotlightGameId).toBe(next);
    // A different profile keeps its own cursor; switching back resumes this one.
    probe.replayCue.prepareVisit("spotlight-other-profile");
    const other = probe.grid.spotlightGameId;
    expect(other).not.toBe(next);
    probe.replayCue.prepareVisit(profileId);
    expect(probe.grid.spotlightGameId).toBe(other);

    expect(pagedRects().length).toBe(10);
    const wideTiles = mockRegistry.filter((obj) => {
      const [, , w, h] = (obj.args ?? []) as unknown[];
      return obj.kind === "rectangle" && w === 120 && h === 116;
    });
    expect(wideTiles.length).toBe(0);
  });

  it("maps page-1 tiles to games 11-20 (How Many? first)", async () => {
    const scene = createNarrowHub();

    // FR-4/AC-4: the entry cue is up before navigation repoints the tiles.
    expect(replayProbe(scene).replayCue.ring).toBeDefined();
    // Flip to page 2 via the second dot.
    pageDots()[1].handlers.pointerup?.();
    // The outgoing tiles die with the flip; a stale ring must not survive them.
    expect(replayProbe(scene).replayCue.ring).toBeUndefined();

    const afterFlip = pagedRects().length;
    expect(afterFlip).toBe(20); // outgoing page lingers (slide timer mocked)
    const pageOneFirst = pagedRects()[10];
    pageOneFirst.handlers.pointerdown?.();
    pageOneFirst.handlers.pointerup?.();
    // The play is charged only once the load resolved.
    await settleLoad(loadSceneWithRetry);

    expect(mockRecordGamePlay).toHaveBeenCalledWith("how-many");
    // AC-4: the same launch hook records the play in the in-memory visit state.
    const visit = replayProbe(scene).replayCue.visit;
    expect(visit.lastPlayed).toBe("how-many");
    expect(visit.played.has("how-many")).toBe(true);
  });

  it("builds the last page as five centred tiles", () => {
    const scene = createNarrowHub();
    // AC-6: no earned sticker spots one dashed empty slot instead.
    const grid = replayProbe(scene).grid;
    expect(grid.spotlightGameId).toBeNull();
    expect(grid.spotlightGraphics).toHaveLength(1);
    expect(grid.spotlightGraphics[0].strokeCircle).toHaveBeenCalled();

    pageDots()[2].handlers.pointerup?.();

    // The outgoing page lingers under the mock slide timer: 10 + 5 rects.
    const rects = pagedRects();
    expect(rects.length).toBe(15);
    const incoming = rects.slice(10);
    expect(incoming).toHaveLength(5);

    // Five 176px columns centred on the 1024px canvas: 120, 316, 512, 708, 904.
    // The incoming page is created a canvas-width to the right and slides in.
    const shifted = incoming.map((tile) => (tile.args?.[0] as number) - 1024);
    const xs = shifted.sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(120, 5);
    expect(xs[1]).toBeCloseTo(316, 5);
    expect(xs[2]).toBeCloseTo(512, 5);
    expect(xs[3]).toBeCloseTo(708, 5);
    expect(xs[4]).toBeCloseTo(904, 5);
    expect((xs[0] + xs[4]) / 2).toBeCloseTo(512, 5);
  });

  it("keeps all 25 paged tiles and their shelf plaques inside the 1024×768 canvas", () => {
    createNarrowHub();

    // Incoming pages spawn one canvas-width to the right and slide in; the
    // mocked slide timer leaves them at their spawn x, so subtract that offset
    // to assert the settled geometry the child actually sees.
    const slideOffset = 1024;
    pageDots()[1].handlers.pointerup?.();
    pageDots()[2].handlers.pointerup?.();

    const tiles = pagedRects();
    expect(tiles).toHaveLength(25);
    tiles.forEach((tile, index) => {
      const [x, y, width, height] = tile.args as number[];
      const settledX = x - (index < 10 ? 0 : slideOffset);
      expect(y - height / 2).toBeGreaterThanOrEqual(0);
      expect(y + height / 2).toBeLessThanOrEqual(768);
      expect(settledX - width / 2).toBeGreaterThanOrEqual(0);
      expect(settledX + width / 2).toBeLessThanOrEqual(1024);
    });

    // An empty store draws one dashed empty-slot ring (radius 15) per tile;
    // a plaque pushed off-canvas fails this as surely as a tile would.
    const plaques = mockRegistry.filter(
      (obj) => obj.kind === "graphics" && obj.arc.mock.calls.some((call) => call[2] === 15),
    );
    expect(plaques).toHaveLength(25);
    plaques.forEach((plaque, index) => {
      const [x, y] = plaque.setPosition.mock.calls[0] as [number, number];
      const settledX = x - (index < 10 ? 0 : slideOffset);
      expect(y - 15).toBeGreaterThanOrEqual(0);
      expect(y + 15).toBeLessThanOrEqual(768);
      expect(settledX - 15).toBeGreaterThanOrEqual(0);
      expect(settledX + 15).toBeLessThanOrEqual(1024);
    });
  });

  it("launches Story Order from the 22nd tile on the last page", async () => {
    createNarrowHub();

    pageDots()[2].handlers.pointerup?.();
    const incoming = pagedRects().slice(10);
    expect(incoming).toHaveLength(5);
    incoming[1].handlers.pointerdown?.();
    incoming[1].handlers.pointerup?.();
    await settleLoad(loadSceneWithRetry);

    expect(mockRecordGamePlay).toHaveBeenCalledWith("story-order");
  });

  it("launches Robot Path from the 23rd tile on the last page", async () => {
    createNarrowHub();

    pageDots()[2].handlers.pointerup?.();
    const incoming = pagedRects().slice(10);
    expect(incoming).toHaveLength(5);
    incoming[2].handlers.pointerdown?.();
    incoming[2].handlers.pointerup?.();
    await settleLoad(loadSceneWithRetry);

    expect(mockRecordGamePlay).toHaveBeenCalledWith("robot-path");
  });

  it("shows one textless page dot per page, active page highlighted", () => {
    createNarrowHub();

    const dots = pageDots();
    expect(dots.length).toBe(3);
    // Active dot bright, inactive dots dim.
    expect(dots[0].setAlpha).toHaveBeenCalledWith(expect.closeTo(0.9, 5));
    expect(dots[1].setAlpha).toHaveBeenCalledWith(expect.closeTo(0.25, 5));
    expect(dots[2].setAlpha).toHaveBeenCalledWith(expect.closeTo(0.25, 5));
  });

  it("flips pages on a horizontal swipe inside the grid region", () => {
    const scene = createNarrowHub();

    scene_input_down(scene, 512, 300);
    scene_input_move(scene, 400, 300);
    scene_input_up(scene, 400, 300);

    // Page 2 was built (outgoing page lingers under the mock timers).
    expect(pagedRects().length).toBe(20);
    // Dots flipped: second dot is now the active one.
    const dots = pageDots();
    const lastAlphaSecond = (dots[1].setAlpha as MockFn).mock.calls.at(-1)?.[0];
    expect(lastAlphaSecond).toBeCloseTo(0.9, 5);
  });

  it("ignores vertical drags", () => {
    const scene = createNarrowHub();

    scene_input_down(scene, 512, 200);
    scene_input_move(scene, 512, 330);
    scene_input_up(scene, 512, 330);

    expect(pagedRects().length).toBe(10);
  });

  it("ignores swipes that start outside the grid region", () => {
    const scene = createNarrowHub();

    // Avatar-chip band (top-left), well outside the paged grid bounds.
    scene_input_down(scene, 60, 60);
    scene_input_move(scene, 200, 60);
    scene_input_up(scene, 300, 60);

    expect(pagedRects().length).toBe(10);
  });

  it("swallows tile taps once a swipe is in flight", () => {
    const scene = createNarrowHub();

    scene_input_down(scene, 512, 300);
    scene_input_move(scene, 400, 300); // past the 60px threshold -> swiping
    const tile = pagedRects()[0];
    tile.handlers.pointerup?.();

    expect(mockRecordGamePlay).not.toHaveBeenCalled();
  });

  it("builds the same single page without slide tweens under reduced motion", () => {
    stubMatchMedia(true);
    createNarrowHub();

    expect(pagedRects().length).toBe(10);
    const dots = pageDots();
    expect(dots.length).toBe(3);
  });

  /** Fires a scene-level pointer event through the captured input handlers. */
  function scene_input_down(scene: HubScene, x: number, y: number): void {
    for (const handler of sceneInputHandlers(scene).pointerdown ?? []) handler({ x, y });
  }
  function scene_input_move(scene: HubScene, x: number, y: number): void {
    for (const handler of sceneInputHandlers(scene).pointermove ?? []) handler({ x, y });
  }
  function scene_input_up(scene: HubScene, x: number, y: number): void {
    for (const handler of sceneInputHandlers(scene).pointerup ?? []) handler({ x, y });
  }

  /** All wide-grid tile rectangles (120x116) in creation order. */
  function wideRects(): MockObject[] {
    return mockRegistry.filter((obj) => {
      const [, , w, h] = (obj.args ?? []) as unknown[];
      return obj.kind === "rectangle" && w === 120 && h === 116;
    });
  }

  /** Fires the Phaser scale-manager resize event with a new display size. */
  function fireResize(scene: HubScene, width: number, height: number): void {
    (scene.scale as unknown as { displaySize: { width: number; height: number } }).displaySize = {
      width,
      height,
    };
    // The resize handler is registered with the grid as its `this` context
    // (Phaser calls fn.call(context)), so dispatch it the same way.
    const grid = (scene as unknown as { grid: unknown }).grid;
    for (const handler of scaleHandlers(scene).resize ?? []) handler.call(grid);
  }

  it("registers a resize listener on the scale manager", () => {
    const scene = createNarrowHub();
    expect(scaleHandlers(scene).resize?.length).toBe(1);
  });

  it("rebuilds as a paged grid when a resize crosses below the touch floor", () => {
    const scene = new HubScene();
    scene.create();
    expect(wideRects().length).toBe(25);
    expect(pageDots().length).toBe(0);
    const wideBefore = wideRects().length;

    fireResize(scene, 844, 390);

    // The registry accumulates destroyed objects, so "rebuild" is asserted as
    // newly-created paged tiles and zero additional wide tiles.
    expect(pagedRects().length).toBe(10);
    expect(wideRects().length).toBe(wideBefore);
    expect(pageDots().length).toBe(3);
  });

  it("rebuilds the wide grid when a resize crosses back above the threshold", () => {
    const scene = createNarrowHub();
    expect(pagedRects().length).toBe(10);
    const pagedBefore = pagedRects().length;
    const dotsBefore = pageDots().length;

    fireResize(scene, 1024, 768);

    expect(wideRects().length).toBe(25);
    expect(pagedRects().length).toBe(pagedBefore);
    expect(pageDots().length).toBe(dotsBefore);
  });

  it("drops the retry cue when a resize rebuilds the grid under it", async () => {
    const scene = createNarrowHub();
    vi.mocked(loadSceneWithRetry).mockResolvedValueOnce(false);

    // The cue's hit floor is the only 96x96 rectangle the Hub adds.
    const cueFloors = () =>
      mockRegistry.filter(
        (obj) => obj.kind === "rectangle" && obj.args?.[2] === 96 && obj.args?.[3] === 96,
      );
    pagedRects()[0].handlers.pointerdown?.();
    pagedRects()[0].handlers.pointerup?.();
    await settleLoad(loadSceneWithRetry);
    const cueFloor = cueFloors().at(-1);
    if (!cueFloor) throw new Error("retry cue not on screen");

    // Crossing back above the touch floor rebuilds every tile the cue could be
    // anchored to, so the cue goes with them rather than sitting over a slot
    // that now belongs to another game.
    fireResize(scene, 1024, 768);

    expect(cueFloor.destroy).toHaveBeenCalled();
  });

  it("leaves the grid untouched when a resize stays in the same classification", () => {
    const scene = new HubScene();
    scene.create();

    fireResize(scene, 1600, 900);

    expect(wideRects().length).toBe(25);
    expect(pagedRects().length).toBe(0);
    expect(pageDots().length).toBe(0);
  });

  it("resets to page 1 tiles when re-classifying after paging", () => {
    const scene = createNarrowHub();
    // Flip to page 2 via the second page dot, then cross back to wide.
    const secondDot = pageDots()[1];
    secondDot.handlers.pointerup?.[0]?.();
    expect(pagedRects().length).toBe(10);
    fireResize(scene, 1024, 768);
    // The rebuilt wide grid must contain all 24 games.
    expect(wideRects().length).toBe(25);
  });

  it("unregisters the resize listener on shutdown", () => {
    const scene = createNarrowHub();
    const shutdown = (scene as unknown as { eventsHandlers: Record<string, MockFn[]> })
      .eventsHandlers.shutdown?.[0];
    expect(shutdown).toBeDefined();
    shutdown?.();
    expect(scene.scale.off).toHaveBeenCalledWith(
      "resize",
      expect.any(Function),
      (scene as unknown as { grid: unknown }).grid,
    );
  });

  it("ignores swipes while the sticker album overlay is open", () => {
    const scene = createNarrowHub();
    // Open the album by tapping the album tile (image at 68, 68).
    const chip = mockRegistry.find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 68 && obj.args?.[1] === 68,
    );
    if (!chip) throw new Error("album tile image not found");
    // Fire a full press (pointerdown + pointerup) in dispatch order, exactly as
    // the engine reports a tap: the tile only opens on a release it took.
    for (const { name, cb } of chip.allHandlers) {
      if (name === "pointerdown") cb();
    }
    for (const { name, cb } of chip.allHandlers) {
      if (name === "pointerup") cb();
    }

    const dotsBefore = pageDots().reduce((sum, dot) => sum + dot.setAlpha.mock.calls.length, 0);
    const rectsBefore = pagedRects().length;

    // A full swipe inside the grid region while the picker is open must not
    // flip the page behind the overlay.
    scene_input_down(scene, 422, 193);
    scene_input_move(scene, 362, 193);
    scene_input_up(scene, 302, 193);

    expect(pagedRects().length).toBe(rectsBefore);
    expect(pageDots().reduce((sum, dot) => sum + dot.setAlpha.mock.calls.length, 0)).toBe(
      dotsBefore,
    );
  });

  it("lets Settings own grid gestures only while its panel reports open", () => {
    const scene = createNarrowHub();
    const probe = scene as unknown as {
      settingsPanel?: { destroy: () => void; e2eOpen: () => boolean };
      grid: { deps: { gestureBlocked: () => boolean } };
    };

    // The album stays closed, so no overlay owns the gesture yet.
    expect(probe.grid.deps.gestureBlocked()).toBe(false);

    const Panel = SettingsPanel as unknown as new () => {
      destroy: () => void;
      e2eOpen: () => boolean;
    };
    const panel = new Panel();
    probe.settingsPanel = panel;
    expect(probe.grid.deps.gestureBlocked()).toBe(true);

    // Ordinary Settings destruction leaves the Hub's field in place; gesture
    // ownership must follow the panel's liveness, not its object presence.
    panel.destroy();
    expect(panel.e2eOpen()).toBe(false);
    expect(probe.grid.deps.gestureBlocked()).toBe(false);
  });
});

describe("HubScene session-start recording", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
    mockRecordGamePlay.mockClear();
    for (const fn of Object.values(mockAudio)) {
      fn.mockClear();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("records a play for the tapped tile's game on the active profile", async () => {
    const scene = new HubScene();
    scene.create();

    const pressTile = getHandler("rectangle", "pointerdown");
    const tapTile = getHandler("rectangle", "pointerup");
    expect(pressTile).toBeDefined();
    expect(tapTile).toBeDefined();
    pressTile?.();
    tapTile?.();
    await settleLoad(loadSceneWithRetry);

    expect(mockRecordGamePlay).toHaveBeenCalledTimes(1);
    expect(mockRecordGamePlay).toHaveBeenCalledWith("shape-sorter");
    // Persisted through the real storage implementation.
    expect(getProgress()["shape-sorter"].plays).toBe(1);
    expect(getProgress()["color-match"].plays).toBe(0);
  });

  it("ignores taps on other tiles once navigation has started", async () => {
    const scene = new HubScene();
    scene.create();

    const tapTiles = mockRegistry.filter(
      (obj) => obj.kind === "rectangle" && obj.handlers.pointerup,
    );
    expect(tapTiles.length).toBeGreaterThanOrEqual(2);
    tapTiles[0].handlers.pointerdown?.();
    tapTiles[0].handlers.pointerup?.();
    tapTiles[1].handlers.pointerdown?.();
    tapTiles[1].handlers.pointerup?.();
    await settleLoad(loadSceneWithRetry);

    expect(mockRecordGamePlay).toHaveBeenCalledTimes(1);
    expect(mockRecordGamePlay).toHaveBeenCalledWith("shape-sorter");
  });

  it("does not double-record when a tile is tapped repeatedly", async () => {
    const scene = new HubScene();
    scene.create();

    const pressTile = getHandler("rectangle", "pointerdown");
    const tapTile = getHandler("rectangle", "pointerup");
    expect(pressTile).toBeDefined();
    expect(tapTile).toBeDefined();
    pressTile?.();
    tapTile?.();
    pressTile?.();
    tapTile?.();
    await settleLoad(loadSceneWithRetry);

    expect(mockRecordGamePlay).toHaveBeenCalledTimes(1);
    expect(getProgress()["shape-sorter"].plays).toBe(1);
  });

  it("keeps all 25 tiles and their shelf plaques inside the 1024×768 canvas", () => {
    const scene = new HubScene();
    scene.create();

    // Wide-grid tiles only (120x116): the ribbon row (176x116) is not board.
    const tiles = mockRegistry.filter((obj) => {
      const [, , w, h] = (obj.args ?? []) as unknown[];
      return obj.kind === "rectangle" && w === 120 && h === 116 && obj.handlers.pointerup;
    });
    expect(tiles).toHaveLength(25);

    for (const tile of tiles) {
      const [x, y, width, height] = tile.args as number[];
      expect(y - height / 2).toBeGreaterThanOrEqual(0);
      expect(y + height / 2).toBeLessThanOrEqual(768);
      expect(x - width / 2).toBeGreaterThanOrEqual(0);
      expect(x + width / 2).toBeLessThanOrEqual(1024);
    }

    // An empty store draws all 25 plaques as dashed empty-slot rings. They are
    // anchored at the same centre the tiles use, so a board that pushes either
    // a tile or its plaque off-canvas fails this assertion.
    const plaques = mockRegistry.filter(
      (obj) => obj.kind === "graphics" && obj.arc.mock.calls.some((call) => call[2] === 11),
    );
    expect(plaques).toHaveLength(25);
    for (const plaque of plaques) {
      const [x, y] = plaque.setPosition.mock.calls[0] as [number, number];
      expect(y - 11).toBeGreaterThanOrEqual(0);
      expect(y + 11).toBeLessThanOrEqual(768);
      expect(x - 11).toBeGreaterThanOrEqual(0);
      expect(x + 11).toBeLessThanOrEqual(1024);
    }

    // The Thinking chip still filters to nine on-canvas tiles (FR-4).
    mockRegistry.length = 0;
    (scene as unknown as { grid: { setGroup: (group: string) => void } }).grid.setGroup("thinking");
    const thinkingTiles = mockRegistry.filter((obj) => {
      const [, , w, h] = (obj.args ?? []) as unknown[];
      return obj.kind === "rectangle" && w === 176 && h === 196 && obj.handlers.pointerup;
    });
    expect(thinkingTiles).toHaveLength(9);
    for (const tile of thinkingTiles) {
      const [, y, , height] = tile.args as number[];
      expect(y + height / 2).toBeLessThanOrEqual(768);
    }
  });
});

describe("HubScene profile and hierarchy cohesion", () => {
  let matchMediaMock: MatchMediaStub;

  beforeEach(() => {
    matchMediaMock = stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
    mockRecordGamePlay.mockClear();
    for (const fn of Object.values(mockAudio)) {
      fn.mockClear();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  /** Toggles the `prefers-reduced-motion` media query result. */
  function setReducedMotion(reduced: boolean): void {
    matchMediaMock.setReducedMotion(reduced);
  }

  function getNavTiles(): MockObject[] {
    // Wide-grid tiles only (120x116): ribbon tiles (176x116) are excluded so
    // board-geometry and lock assertions keep measuring the grid.
    return mockRegistry.filter((obj) => {
      const [, , w, h] = (obj.args ?? []) as unknown[];
      return obj.kind === "rectangle" && w === 120 && h === 116 && Boolean(obj.handlers.pointerup);
    });
  }

  /** Today's-picks ribbon tiles (176x116) in creation order. */
  function ribbonRects(): MockObject[] {
    return mockRegistry.filter((obj) => {
      const [, , w, h] = (obj.args ?? []) as unknown[];
      return obj.kind === "rectangle" && w === 176 && h === 116 && Boolean(obj.handlers.pointerup);
    });
  }

  function getAlbumTileImage(): MockObject {
    const tile = mockRegistry.find(
      (obj) => obj.kind === "image" && obj.args?.[0] === 68 && obj.args?.[1] === 68,
    );
    if (!tile) throw new Error("album tile image not found");
    return tile;
  }

  /** The album's live back control, or undefined while the album is closed. */
  function getAlbumBack(): MockObject | undefined {
    return mockRegistry.find(
      (obj) =>
        obj.kind === "text" &&
        typeof obj.args?.[2] === "string" &&
        (obj.args[2] as string).includes("Back") &&
        obj.destroy.mock.calls.length === 0,
    );
  }

  /** Opens the album by a full tile press, exactly as the engine reports a tap. */
  function openAlbum(): void {
    fireAll(getAlbumTileImage(), "pointerdown");
    fireAll(getAlbumTileImage(), "pointerup");
  }

  /**
   * Live album sticker image for a texture key among objects created since
   * `mark` (the shelf shows the same textures, so board objects are excluded).
   */
  function albumStickerImage(mark: number, textureKey: string): MockObject | undefined {
    return mockRegistry
      .slice(mark)
      .find(
        (obj) =>
          obj.kind === "image" &&
          obj.args?.[2] === textureKey &&
          obj.destroy.mock.calls.length === 0,
      );
  }

  /** Fires every handler for an event, matching real Phaser dispatch order. */
  function fireAll(obj: MockObject, event: string): void {
    for (const { name, cb } of obj.allHandlers) {
      if (name === event) cb();
    }
  }

  it("places the album tile at the top-left corner with the emblem sticker", () => {
    const scene = new HubScene();
    scene.create();

    const tile = getAlbumTileImage();
    expect(tile).toBeDefined();

    // No earned sticker yet: the emblem is the first slot's sticker texture.
    const firstSlot = deriveAlbumSlots(getActiveProfile())[0];
    if (!firstSlot) throw new Error("album has no first slot");
    expect(tile.args?.[2]).toBe(firstSlot.stickerKey);

    // A lone release (begun in the previous scene) must not open the album.
    fireAll(tile, "pointerup");
    expect(getAlbumBack()).toBeUndefined();
  });

  it("opens the album from the tile, re-derives on every open, and closes with back", () => {
    setReducedMotion(false);
    const scene = new HubScene();
    scene.create();

    const gameId: GameId = "animal-trace";
    const slot = deriveAlbumSlots(getActiveProfile()).find((entry) => entry.gameId === gameId);
    if (!slot) throw new Error("album slot not found");

    const firstMark = mockRegistry.length;
    openAlbum();
    expect(getAlbumBack()).toBeDefined();

    // Unearned: the slot renders as a silhouette.
    const silhouette = albumStickerImage(firstMark, slot.stickerKey);
    if (!silhouette) throw new Error("silhouette sticker image not found");
    expect(silhouette.setAlpha).toHaveBeenCalledWith(CHILD_ALBUM_SILHOUETTE_ALPHA);

    // Back closes the album and tears its objects down. The press must
    // start on the control (a lone release over the corner opens nothing
    // and closes nothing), so drive pointerdown first.
    const back = getAlbumBack();
    if (!back) throw new Error("album back control not found");
    fireAll(back, "pointerdown");
    fireAll(back, "pointerup");
    expect(getAlbumBack()).toBeUndefined();
    expect(albumStickerImage(firstMark, slot.stickerKey)).toBeUndefined();

    // Earning while closed shows up on the next open: contents re-derive.
    earnSticker(gameId);
    const secondMark = mockRegistry.length;
    openAlbum();
    const earned = albumStickerImage(secondMark, slot.stickerKey);
    if (!earned) throw new Error("earned sticker image not found");
    expect(earned.setAlpha).not.toHaveBeenCalledWith(CHILD_ALBUM_SILHOUETTE_ALPHA);
  });

  it("launches the earned game from the album exactly once", async () => {
    // Reduced motion completes the pop immediately, so the launch hook fires.
    setReducedMotion(true);
    const scene = new HubScene();
    scene.create();

    const gameId: GameId = "animal-trace";
    earnSticker(gameId);
    mockRecordGamePlay.mockClear();
    const slot = deriveAlbumSlots(getActiveProfile()).find((entry) => entry.gameId === gameId);
    if (!slot) throw new Error("album slot not found");

    const mark = mockRegistry.length;
    openAlbum();
    const sticker = albumStickerImage(mark, slot.stickerKey);
    if (!sticker) throw new Error("earned sticker image not found");
    fireAll(sticker, "pointerdown");
    fireAll(sticker, "pointerup");
    await settleLoad(loadSceneWithRetry);

    expect(mockRecordGamePlay).toHaveBeenCalledWith(gameId);
    // The album closed for the launch, so no album chrome survives the trip.
    expect(getAlbumBack()).toBeUndefined();
  });

  it("wiggles a silhouette in place without launching", () => {
    setReducedMotion(false);
    const scene = new HubScene();
    scene.create();
    mockRecordGamePlay.mockClear();

    const gameId: GameId = "animal-trace";
    const slot = deriveAlbumSlots(getActiveProfile()).find((entry) => entry.gameId === gameId);
    if (!slot) throw new Error("album slot not found");

    const mark = mockRegistry.length;
    openAlbum();
    const sticker = albumStickerImage(mark, slot.stickerKey);
    if (!sticker) throw new Error("silhouette sticker image not found");

    const tweensBefore = (scene.tweens.add as MockFn).mock.calls.length;
    fireAll(sticker, "pointerdown");
    fireAll(sticker, "pointerup");

    // The wiggle tween ran, nothing launched, and the album stayed open.
    expect((scene.tweens.add as MockFn).mock.calls.length).toBeGreaterThan(tweensBefore);
    expect(mockRecordGamePlay).not.toHaveBeenCalledWith(gameId);
    expect(getAlbumBack()).toBeDefined();
  });

  it("keeps pressed-tile feedback without breaking navigation semantics", () => {
    setReducedMotion(false);
    const scene = new HubScene();
    scene.create();

    const tile = getNavTiles()[0];
    // Press feedback attaches when the entrance tween completes; simulate it.
    const entrance = (scene.tweens.add as MockFn).mock.calls
      .map((call) => call[0] as { targets?: unknown[]; onComplete?: () => void })
      .find(
        (config) =>
          Array.isArray(config.targets) &&
          config.targets.includes(tile) &&
          typeof config.onComplete === "function",
      );
    expect(entrance).toBeDefined();
    if (!entrance || typeof entrance.onComplete !== "function") {
      throw new Error("tile entrance tween with onComplete callback not found");
    }
    entrance.onComplete();

    expect(tile.handlers.pointerdown).toBeDefined();
    tile.handlers.pointerdown?.();
    expect(tile.setScale).toHaveBeenCalledWith(0.95);
    expect(tile.handlers.pointercancel).toBeDefined();
  });

  it("preserves the 7-column/4-row geometry at 1024×768 with the 25th tile on-canvas", () => {
    setReducedMotion(false);
    const scene = new HubScene();
    scene.create();

    const tiles = getNavTiles();
    expect(tiles).toHaveLength(25);

    const rows = new Map<number, MockObject[]>();
    for (const tile of tiles) {
      const y = tile.args?.[1] as number;
      const row = rows.get(y);
      if (row) row.push(tile);
      else rows.set(y, [tile]);
    }
    const rowSizes = [...rows.keys()].sort((a, b) => a - b).map((y) => rows.get(y)?.length ?? 0);
    expect(rowSizes).toEqual([7, 7, 7, 4]);

    for (const [, row] of rows) {
      const xs = row.map((t) => t.args?.[0] as number).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) {
        expect(xs[i] - xs[i - 1]).toBeCloseTo(142, 0); // TILE_WIDTH(120)+TILE_SPACING(22)
      }
    }
  });

  /**
   * Seeds distinct pick signals on fixed local dates: shape-sorter played
   * once long ago (longest-not-played), color-match two wins on a later date
   * (so shape-sorter stays the oldest tried stamp). All other games stay
   * untried. Distinct
   * signals make the derived picks day-independent.
   */
  function seedPicksProgress(): void {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 0, 1, 9));
      mockRecordGamePlay("shape-sorter");
      vi.setSystemTime(new Date(2026, 0, 10, 9));
      recordGameResult("color-match", 1, 0);
      recordGameResult("color-match", 1, 0);
    } finally {
      vi.useRealTimers();
    }
    mockRecordGamePlay.mockClear();
  }

  it("derives the ribbon from stored progress: labelled ribbon tiles for the three picks", () => {
    setReducedMotion(false);
    seedPicksProgress();
    const scene = new HubScene();
    scene.create();

    const ids = GAME_TILES.map((tile) => tile.gameId);
    const expected = todaysPicks(getProgress(), ids);
    expect(expected).toHaveLength(3);
    // One untried, then the longest-not-played tried game (shape-sorter), then
    // the nearest-threshold bucket (untried games sit one win from tier 1).
    expect(getProgress()[expected[0] as keyof ReturnType<typeof getProgress>].plays).toBe(0);
    expect(expected[1]).toBe("shape-sorter");
    expect(expected[2]).not.toBe("shape-sorter");

    expect(ribbonRects()).toHaveLength(3);
    // Ribbon icons are the only images inside the ribbon band (y 108..224).
    const iconKeys = mockRegistry
      .filter((obj) => {
        const y = obj.args?.[1];
        return obj.kind === "image" && typeof y === "number" && y >= 108 && y <= 224;
      })
      .map((obj) => obj.args?.[2]);
    expect(iconKeys).toEqual(
      expected.map((id) => GAME_TILES.find((tile) => tile.gameId === id)?.tileKey),
    );
    // FR-3: exactly one label per pick, named with the board label, beneath
    // the icon and inside the 176x116 tile. Both tap-target dimensions clear
    // the 44px floor.
    const centerY = RIBBON_TOP + RIBBON_TILE_HEIGHT / 2;
    const expectedLabels = expected.map(
      (id) => GAME_TILES.find((tile) => tile.gameId === id)?.label,
    );
    const ribbonLabels = mockRegistry.filter(
      (obj) => obj.kind === "text" && obj.args?.[1] === centerY + RIBBON_LABEL_Y_OFFSET,
    );
    expect(ribbonLabels).toHaveLength(3);
    expect(ribbonLabels.map((obj) => obj.args?.[2])).toEqual(expectedLabels);
    for (const label of ribbonLabels) {
      const style = label.args?.[3] as { fontSize?: string } | undefined;
      expect(style?.fontSize).toBe(`${RIBBON_LABEL_FONT_SIZE}px`);
      expect(Number.parseInt(`${style?.fontSize}`, 10)).toBeGreaterThanOrEqual(15);
      expect(label.setOrigin).toHaveBeenCalledWith(0.5);
    }
    for (const rect of ribbonRects()) {
      expect(rect.args?.[2]).toBeGreaterThanOrEqual(44);
      expect(rect.args?.[3]).toBeGreaterThanOrEqual(44);
    }
    // F1: an overridden game's ribbon icon stays inside the ribbon band
    // instead of landing on the chip labels above RIBBON_TOP. Build a ribbon
    // with a known overridden game so the check does not depend on which
    // games the daily derivation happens to pick.
    mockRegistry.length = 0;
    buildRibbonRow(scene, ["alphabet-match"], () => {});
    const overridden = GAME_TILES.find((tile) => tile.gameId === "alphabet-match");
    const overriddenIcon = mockRegistry.find(
      (obj) => obj.kind === "image" && obj.args?.[2] === overridden?.tileKey,
    );
    expect(overriddenIcon).toBeDefined();
    const iconY = overriddenIcon?.args?.[1] as number;
    const iconDisplay = overridden?.iconDisplay ?? RIBBON_ICON_DISPLAY;
    expect(iconY - iconDisplay / 2).toBeGreaterThanOrEqual(RIBBON_TOP);
  });

  it("launches the picked game when a ribbon tile is tapped, via the tile path", async () => {
    setReducedMotion(false);
    seedPicksProgress();
    const scene = new HubScene();
    scene.create();

    const ids = GAME_TILES.map((tile) => tile.gameId);
    const expected = todaysPicks(getProgress(), ids);
    const tile = ribbonRects()[1];
    expect(tile).toBeDefined();
    tile?.handlers.pointerdown?.();
    tile?.handlers.pointerup?.();
    await settleLoad(loadSceneWithRetry);

    expect(expected[1]).toBe("shape-sorter");
    expect(mockRecordGamePlay).toHaveBeenCalledTimes(1);
    expect(mockRecordGamePlay).toHaveBeenCalledWith(expected[1]);
    expect(getProgress()["shape-sorter"].plays).toBe(2);
  });

  it("hides the ribbon under a group filter and restores it when cleared", () => {
    setReducedMotion(false);
    const scene = new HubScene();
    scene.create();
    expect(ribbonRects()).toHaveLength(3);

    const grid = (scene as unknown as { grid: { setGroup: (group: string) => void } }).grid;
    const rowLabels = mockRegistry.filter(
      (obj) =>
        obj.kind === "text" &&
        obj.args?.[1] === RIBBON_TOP + RIBBON_TILE_HEIGHT / 2 + RIBBON_LABEL_Y_OFFSET,
    );
    expect(rowLabels).toHaveLength(3);

    grid.setGroup("thinking");
    for (const tile of ribbonRects()) {
      expect(tile.destroy).toHaveBeenCalled();
    }
    for (const label of rowLabels) {
      expect(label.destroy).toHaveBeenCalled();
    }

    grid.setGroup("all");
    const restored = ribbonRects().filter((obj) => !(obj.destroy as MockFn).mock.calls.length);
    expect(restored).toHaveLength(3);
    const liveLabels = mockRegistry.filter(
      (obj) =>
        obj.kind === "text" &&
        obj.args?.[1] === RIBBON_TOP + RIBBON_TILE_HEIGHT / 2 + RIBBON_LABEL_Y_OFFSET &&
        !(obj.destroy as MockFn).mock.calls.length,
    );
    expect(liveLabels).toHaveLength(3);
  });

  it("shows earned stickers on the shelf and dashed slots for unearned ones", () => {
    setReducedMotion(false);
    earnSticker("shape-sorter");
    earnSticker("color-match");
    const scene = new HubScene();
    scene.create();

    const earned = mockRegistry.filter(
      (obj) =>
        obj.kind === "image" &&
        typeof obj.args?.[2] === "string" &&
        (obj.args[2] as string).startsWith("sticker_") &&
        // The album tile at top-left also uses a sticker texture; it is not shelf.
        !(obj.args[0] === 68 && obj.args[1] === 68),
    );
    expect(earned).toHaveLength(2);

    // Dashed empty slots draw arcs at the sticker radius (11px).
    const emptySlots = mockRegistry.filter(
      (obj) => obj.kind === "graphics" && obj.arc.mock.calls.some((call) => call[2] === 11),
    );
    expect(emptySlots).toHaveLength(23);
  });

  it("locks tiles with a moon badge once the daily limit is reached", () => {
    setReducedMotion(false);
    const profileId = getActiveProfile().id;
    setPlayTimeLimit(profileId, 30);
    recordPlayTime(profileId, 30);
    const scene = new HubScene();
    scene.create();

    for (const tile of getNavTiles()) {
      expect(tile.setAlpha).toHaveBeenCalledWith(TIME_UP_TILE_ALPHA);
      expect(tile.disableInteractive).toHaveBeenCalled();
    }

    const moons = mockRegistry.filter(
      (obj) => obj.kind === "graphics" && obj.fillCircle.mock.calls.length >= 2,
    );
    expect(moons.length).toBeGreaterThan(0);

    // F3: ribbon icons and labels dim with the tiles but by alpha only —
    // applying the tile lock's scale change would destroy the icon's display
    // size. Read the live decorations so a rebuilt/stale row cannot skew this.
    const ribbonDecorations = (scene as unknown as { ribbonDecorations: MockObject[] })
      .ribbonDecorations;
    expect(ribbonDecorations.some((obj) => obj.kind === "image")).toBe(true);
    expect(ribbonDecorations.some((obj) => obj.kind === "text")).toBe(true);
    for (const decoration of ribbonDecorations) {
      expect(decoration.setAlpha).toHaveBeenLastCalledWith(TIME_UP_TILE_ALPHA);
      expect(decoration.setScale).not.toHaveBeenCalledWith(TIME_UP_TILE_SCALE);
    }

    // The parent raises the cap; the next refresh restores ribbon art to full
    // alpha without re-scaling it.
    setPlayTimeLimit(profileId, null);
    (
      scene as unknown as { playTime: { refreshPlayTimeState: () => void } }
    ).playTime.refreshPlayTimeState();
    for (const decoration of ribbonDecorations) {
      expect(decoration.setAlpha).toHaveBeenLastCalledWith(1);
      expect(decoration.setScale).not.toHaveBeenCalledWith(TIME_UP_TILE_SCALE);
    }
  });

  it("keeps tiles interactive with a hint arc when time remains", () => {
    setReducedMotion(false);
    const profileId = getActiveProfile().id;
    setPlayTimeLimit(profileId, 30);
    recordPlayTime(profileId, 26);
    const scene = new HubScene();
    scene.create();

    for (const tile of getNavTiles()) {
      expect(tile.disableInteractive).not.toHaveBeenCalled();
    }
    const arcs = mockRegistry.filter(
      (obj) =>
        obj.kind === "graphics" &&
        obj.slice.mock.calls.some((call) => call[2] === 12) && // HINT_ARC_RADIUS
        obj.fillStyle.mock.calls.some((call) => call[0] === 0xed8936), // HINT_WARM_COLOR
    );
    expect(arcs.length).toBeGreaterThan(0);
  });

  it("adds no idle motion tweens under reduced motion while tiles stay tappable", () => {
    setReducedMotion(true);
    const scene = new HubScene();
    scene.create();

    const navTiles = getNavTiles();
    expect(navTiles).toHaveLength(25);
    const motionTargets = (scene.tweens.add as MockFn).mock.calls.filter((call) => {
      const config = call[0] as { targets?: unknown };
      return navTiles.includes(config.targets as MockObject);
    });
    expect(motionTargets).toHaveLength(0);
    // NFR-2: the spotlight is static under reduced motion, not a tween target.
    const spotlight = replayProbe(scene).grid.spotlightGraphics[0];
    expect(
      (scene.tweens.add as MockFn).mock.calls.some(
        (call) => (call[0] as { targets?: unknown }).targets === spotlight,
      ),
    ).toBe(false);
  });
});

describe("HubScene idle prewarm", () => {
  let visibility: DocumentVisibilityState;

  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
    mockRecordGamePlay.mockClear();
    idleScheduler.clear();
    artScheduler.clear();
    for (const loader of Object.values(chunkLoaders)) {
      loader.mockClear();
    }
    vi.mocked(startPrewarm).mockClear();
    vi.mocked(startArtPrewarm).mockClear();
    visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(document, "visibilityState");
    idleScheduler.clear();
    artScheduler.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  /** Reports the document as the given state and dispatches the browser event. */
  function setVisibility(next: DocumentVisibilityState): void {
    visibility = next;
    document.dispatchEvent(new Event("visibilitychange"));
  }

  /** True when the Hub armed its post-entrance prewarm start (1200 ms). */
  function hasPrewarmStart(scene: HubScene): boolean {
    return (scene.time.delayedCall as MockFn).mock.calls.some((call) => call[0] === 1200);
  }

  /** Fires the Hub's post-entrance prewarm start. */
  function firePrewarmStart(scene: HubScene): void {
    const calls = (scene.time.delayedCall as MockFn).mock.calls;
    const index = calls.findIndex((call) => call[0] === 1200);
    if (index < 0) throw new Error("the Hub armed no prewarm start");
    (calls[index][1] as () => void)();
  }

  /** The controller the most recent prewarm pass returned. */
  function lastController(): { cancel: MockFn } {
    const value = vi.mocked(startPrewarm).mock.results.at(-1)?.value as
      | { cancel: MockFn }
      | undefined;
    if (!value) throw new Error("no prewarm pass was started");
    return value;
  }

  /** The 24 nav tiles in Hub order. */
  function navTiles(): MockObject[] {
    return mockRegistry.filter((obj) => obj.kind === "rectangle" && obj.handlers.pointerup);
  }

  /** Lets a resolved chunk import settle its promise chain. */
  async function flushImports(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it("starts no prewarm while the Hub opens locked, and starts one when the lock clears", () => {
    const profileId = getActiveProfile().id;
    setPlayTimeLimit(profileId, 15);
    recordPlayTime(profileId, 15);

    const scene = new HubScene();
    scene.create();

    expect(hasPrewarmStart(scene)).toBe(false);
    expect(startPrewarm).not.toHaveBeenCalled();
    expect(idleScheduler.size()).toBe(0);

    // The parent raises the cap; the next foreground return re-reads it.
    setPlayTimeLimit(profileId, null);
    setVisibility("visible");

    expect(hasPrewarmStart(scene)).toBe(true);
    firePrewarmStart(scene);
    expect(startPrewarm).toHaveBeenCalledTimes(1);
  });

  it("stops the pass when the lock arrives mid-cycle and starts a fresh one when it clears", () => {
    const profileId = getActiveProfile().id;
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);
    const first = lastController();
    expect(idleScheduler.size()).toBe(1);

    // The cap is reached while the pass is still waiting for an idle slot.
    setPlayTimeLimit(profileId, 15);
    recordPlayTime(profileId, 15);
    setVisibility("visible");

    expect(first.cancel).toHaveBeenCalled();
    expect(idleScheduler.size()).toBe(0);

    setPlayTimeLimit(profileId, null);
    setVisibility("visible");
    firePrewarmStart(scene);

    expect(startPrewarm).toHaveBeenCalledTimes(2);
    expect(lastController()).not.toBe(first);
  });

  it("pauses while the document is hidden and resumes on the way back", () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);
    const controller = lastController();
    expect(idleScheduler.size()).toBe(1);

    setVisibility("hidden");

    expect(controller.cancel).toHaveBeenCalled();
    expect(idleScheduler.size()).toBe(0);

    setVisibility("visible");
    firePrewarmStart(scene);

    expect(startPrewarm).toHaveBeenCalledTimes(2);
    expect(idleScheduler.size()).toBe(1);
  });

  it("cancels the pass before the tap's load is awaited", () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);
    const controller = lastController();

    const tile = navTiles()[0];
    if (!tile) throw new Error("no nav tile found");
    tile.handlers.pointerdown?.();
    tile.handlers.pointerup?.();

    expect(controller.cancel).toHaveBeenCalled();
    // Ordering, not just both happening: the tap's fetch must never queue
    // behind prewarm work.
    const cancelOrder = controller.cancel.mock.invocationCallOrder[0];
    const loadOrder = vi.mocked(loadSceneWithRetry).mock.invocationCallOrder[0];
    expect(cancelOrder).toBeLessThan(loadOrder);
  });

  it("cancels on shutdown and warms the next visit from where the last one stopped", async () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);
    const first = lastController();

    idleScheduler.fire();
    await flushImports();
    expect(chunkLoaders.ShapeSorter).toHaveBeenCalledTimes(1);

    const shutdown = (scene as unknown as { eventsHandlers: Record<string, MockFn[]> })
      .eventsHandlers.shutdown?.[0];
    if (!shutdown) throw new Error("the Hub registered no shutdown handler");
    shutdown();

    expect(first.cancel).toHaveBeenCalled();
    expect(idleScheduler.size()).toBe(0);

    // A new visit on the same (Phaser-reused) instance: a fresh pass that skips
    // the chunk the previous visit already imported.
    scene.create();
    firePrewarmStart(scene);
    expect(lastController()).not.toBe(first);
    idleScheduler.fire();
    await flushImports();

    expect(chunkLoaders.ShapeSorter).toHaveBeenCalledTimes(1);
    expect(chunkLoaders.AnimalTrace).toHaveBeenCalledTimes(1);
  });

  it("orders the pass recency-first for the active profile", () => {
    // The storage spy calls through, so this really records the play.
    mockRecordGamePlay("pop-freeze");

    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);

    const options = vi.mocked(startPrewarm).mock.calls[0]?.[0];
    if (!options) throw new Error("no prewarm pass was started");
    expect(options.entries.map((entry) => entry.key)).toEqual([
      "PopFreeze",
      "ShapeSorter",
      "AnimalTrace",
    ]);
  });
});

describe("HubScene idle art prewarm", () => {
  let visibility: DocumentVisibilityState;

  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
    mockRecordGamePlay.mockClear();
    idleScheduler.clear();
    artScheduler.clear();
    vi.mocked(startPrewarm).mockClear();
    vi.mocked(startArtPrewarm).mockClear();
    vi.mocked(createArtLoadingCue).mockClear();
    visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
  });

  afterEach(() => {
    const scenes = new Set(mockRegistry.map((object) => object.scene));
    for (const scene of scenes) {
      (scene as { events?: { emit: (event: string) => void } } | null)?.events?.emit("shutdown");
    }
    Reflect.deleteProperty(document, "visibilityState");
    idleScheduler.clear();
    artScheduler.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  /** Reports the document as the given state and dispatches the browser event. */
  function setVisibility(next: DocumentVisibilityState): void {
    visibility = next;
    document.dispatchEvent(new Event("visibilitychange"));
  }

  /** Fires the Hub's post-entrance start; arms the chunk and art passes together. */
  function firePrewarmStart(scene: HubScene): void {
    const calls = (scene.time.delayedCall as MockFn).mock.calls;
    const index = calls.findIndex((call) => call[0] === 1200);
    if (index < 0) throw new Error("the Hub armed no prewarm start");
    (calls[index][1] as () => void)();
  }

  /** The controller the most recent art pass returned. */
  function lastArtController(): { cancel: MockFn } {
    const value = vi.mocked(startArtPrewarm).mock.results.at(-1)?.value as
      | { cancel: MockFn }
      | undefined;
    if (!value) throw new Error("no art pass was started");
    return value;
  }

  /** The 24 nav tiles in Hub order. */
  function navTiles(): MockObject[] {
    return mockRegistry.filter((obj) => obj.kind === "rectangle" && obj.handlers.pointerup);
  }

  /** Lets a lazy art-group import and the engine's promise chain settle. */
  async function flushArt(): Promise<void> {
    for (let round = 0; round < 10; round += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  /**
   * Waits until the Hub queued `count` svg loads. The first key pays the lazy
   * chunk transform (tens of milliseconds of wall clock), which empty
   * microtask rounds cannot cover — so poll on time, not on rounds.
   */
  async function waitForSvg(scene: HubScene, count: number): Promise<void> {
    const deadline = Date.now() + 10000;
    while (svgQueue(scene).length < count) {
      if (Date.now() > deadline) {
        throw new Error(`timed out waiting for ${count} queued art keys`);
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  /** Art keys queued on the Hub loader so far, in queue order. */
  function svgQueue(scene: HubScene): Array<{ key: string; url: string; size: number }> {
    return ((scene.load.svg as MockFn).mock.calls as unknown[][]).map((call) => ({
      key: call[0] as string,
      url: call[1] as string,
      size: (call[2] as { width: number }).width,
    }));
  }

  /** Fires the registered loader handlers for the given event, like Phaser does. */
  function fireLoadEvent(scene: HubScene, event: "complete" | "loaderror"): void {
    const key = svgQueue(scene).at(-1)?.key;
    if (!key) throw new Error("the Hub queued no art key");
    const handlers = ((scene.load.on as MockFn).mock.calls as unknown[][]).filter(
      (call) => call[0] === event,
    );
    if (handlers.length === 0) throw new Error(`the Hub registered no load ${event} handler`);
    if (event === "complete") {
      scene.textures.createCanvas(key);
      const completeHandlers = ((scene.load.on as MockFn).mock.calls as unknown[][]).filter(
        (call) => call[0] === "filecomplete",
      );
      for (const [, handler] of completeHandlers) (handler as (fileKey: string) => void)(key);
    }
    for (const [, handler] of handlers) {
      (handler as (file?: { key: string }) => void)(event === "loaderror" ? { key } : undefined);
    }
  }

  it("keeps game SVG markup out of the shell: art tables load through dynamic imports only", () => {
    // A static import would inline every game's artwork into the shell entry and
    // break the 200 kB validate-bundle budget; the lazy loaders are the only
    // sanctioned path from the Hub to the art tables. The shared registry owns
    // loader bookkeeping without inlining markup; the game-entry cue is pinned
    // too: idle prewarm must never reach the module that creates it.
    const staticArtImports =
      hubSceneSource.match(/from\s+["']\.\.\/game\/(?:art|storyOrderArt)[^"']*["']/g) ?? [];
    expect(staticArtImports).toEqual(['from "../game/art/registry"']);
    expect(hubSceneSource).not.toMatch(/from\s+["']\.\.\/components\/ArtLoadingCue["']/);
    const lazyGroupImports = artGroupsSource.match(/import\("\.\.\/art\/[a-z]+"\)/g) ?? [];
    expect(lazyGroupImports).toHaveLength(12);
    expect(artGroupsSource).toContain('import("../storyOrderArt")');
  });

  it("starts the art pass alongside the chunk pass once the entrance settles", () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);

    expect(startPrewarm).toHaveBeenCalledTimes(1);
    expect(startArtPrewarm).toHaveBeenCalledTimes(1);
    const options = vi.mocked(startArtPrewarm).mock.calls[0]?.[0];
    if (!options) throw new Error("no art pass was started");
    expect(options.keysByGame).toBe(ART_KEYS_BY_GAME);
    expect(options.gridOrder).toHaveLength(25);
    expect(options.queued).toBeInstanceOf(Set);
    expect(artScheduler.size()).toBe(1);

    // The presence probe reads the live TextureManager: nothing is warm on a
    // fresh boot, and a key the manager holds is reported present.
    expect(options.isPresent("cutout_circle")).toBe(false);
    scene.textures.createCanvas("cutout_circle");
    expect(options.isPresent("cutout_circle")).toBe(true);
  });

  it("rasterizes one key per idle tick through the Hub loader at the key's tier", async () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);

    artScheduler.fire();
    await waitForSvg(scene, 1);

    const first = svgQueue(scene);
    expect(first).toHaveLength(1);
    expect(first[0]?.key).toBe("cutout_circle");
    expect(first[0]?.url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(first[0]?.size).toBe(256);
    expect((scene.load.start as MockFn).mock.calls).toHaveLength(1);

    // The engine holds the next tick until the loader reports the file done.
    expect(artScheduler.fire()).toBe(false);
    expect(svgQueue(scene)).toHaveLength(1);

    fireLoadEvent(scene, "complete");
    await flushArt();
    expect(artScheduler.size()).toBe(1);

    artScheduler.fire();
    await waitForSvg(scene, 2);

    const second = svgQueue(scene);
    expect(second).toHaveLength(2);
    expect(second[1]?.key).toBe("cutout_square");
    expect((scene.load.start as MockFn).mock.calls).toHaveLength(2);
  });

  it("skips keys the TextureManager already holds", async () => {
    const scene = new HubScene();
    scene.create();
    scene.textures.createCanvas("cutout_circle");
    firePrewarmStart(scene);

    artScheduler.fire();
    await waitForSvg(scene, 1);

    const queued = svgQueue(scene);
    expect(queued).toHaveLength(1);
    expect(queued[0]?.key).toBe("cutout_square");
  });

  it("never creates the art cue while the idle pass rasterizes", async () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);

    artScheduler.fire();
    await waitForSvg(scene, 1);
    fireLoadEvent(scene, "complete");
    await flushArt();
    artScheduler.fire();
    await waitForSvg(scene, 2);

    expect(vi.mocked(createArtLoadingCue)).not.toHaveBeenCalled();
  });

  it("starts no art pass while the Hub opens locked, and starts one when the lock clears", () => {
    const profileId = getActiveProfile().id;
    setPlayTimeLimit(profileId, 15);
    recordPlayTime(profileId, 15);

    const scene = new HubScene();
    scene.create();

    expect(startArtPrewarm).not.toHaveBeenCalled();
    expect(artScheduler.size()).toBe(0);

    // The parent raises the cap; the next foreground return re-reads it.
    setPlayTimeLimit(profileId, null);
    setVisibility("visible");

    firePrewarmStart(scene);
    expect(startArtPrewarm).toHaveBeenCalledTimes(1);
    expect(artScheduler.size()).toBe(1);
  });

  it("pauses the art pass while the document is hidden and resumes on the way back", () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);
    const controller = lastArtController();
    expect(artScheduler.size()).toBe(1);

    setVisibility("hidden");

    expect(controller.cancel).toHaveBeenCalled();
    expect(artScheduler.size()).toBe(0);

    setVisibility("visible");
    firePrewarmStart(scene);

    expect(startArtPrewarm).toHaveBeenCalledTimes(2);
    expect(artScheduler.size()).toBe(1);
  });

  it("cancels the art pass before the tap's load is awaited", () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);
    const controller = lastArtController();

    const tile = navTiles()[0];
    if (!tile) throw new Error("no nav tile found");
    tile.handlers.pointerdown?.();
    tile.handlers.pointerup?.();

    expect(controller.cancel).toHaveBeenCalled();
    // Ordering, not just both happening: the tap's fetch must never queue
    // behind art raster work.
    const cancelOrder = controller.cancel.mock.invocationCallOrder[0];
    const loadOrder = vi.mocked(loadSceneWithRetry).mock.invocationCallOrder[0];
    expect(cancelOrder).toBeLessThan(loadOrder);
  });

  it("cancels the art pass on shutdown and resumes the next visit where it stopped", async () => {
    const scene = new HubScene();
    scene.create();
    firePrewarmStart(scene);
    const first = lastArtController();

    artScheduler.fire();
    await waitForSvg(scene, 1);
    expect(svgQueue(scene).map((entry) => entry.key)).toEqual(["cutout_circle"]);
    fireLoadEvent(scene, "complete");
    await flushArt();

    const shutdown = (scene as unknown as { eventsHandlers: Record<string, MockFn[]> })
      .eventsHandlers.shutdown?.[0];
    if (!shutdown) throw new Error("the Hub registered no shutdown handler");
    shutdown();

    expect(first.cancel).toHaveBeenCalled();
    expect(artScheduler.size()).toBe(0);

    (scene.load.svg as MockFn).mockClear();
    (scene.load.start as MockFn).mockClear();

    // A new visit on the same (Phaser-reused) instance: a fresh pass that skips
    // the key the previous visit already rasterized.
    scene.create();
    firePrewarmStart(scene);
    expect(lastArtController()).not.toBe(first);

    artScheduler.fire();
    await waitForSvg(scene, 1);

    expect(svgQueue(scene).map((entry) => entry.key)).toEqual(["cutout_square"]);
  });

  it("resolves every art key of every game to its group's markup", async () => {
    const scene = new HubScene();
    scene.create();
    const hub = scene as unknown as {
      resolveArtSvg: (entry: ArtKeyEntry) => Promise<string | undefined>;
    };

    // A key from a game's second group exercises the fallback across tables.
    const circle = await hub.resolveArtSvg({
      gameId: "shape-sorter",
      key: "shape_circle",
      size: 192,
    });
    expect(circle).toBe(shapes.assets.find((asset) => asset.key === "shape_circle")?.svg);

    for (const keys of Object.values(ART_KEYS_BY_GAME)) {
      for (const entry of keys) {
        const svg = await hub.resolveArtSvg(entry);
        if (!svg) throw new Error(`no markup resolved for ${entry.gameId}/${entry.key}`);
        expect(svg).toContain("<svg");
      }
    }

    await expect(
      hub.resolveArtSvg({ gameId: "shape-sorter", key: "not-a-real-key", size: 256 }),
    ).resolves.toBeUndefined();
  });

  it("queues zero art keys when the TextureManager already holds the game (AC-5)", () => {
    const warmed = new MockScene([]);
    for (const asset of music.assets) {
      warmed.textures.createCanvas(asset.key);
    }

    preloadArtGroups(warmed as unknown as Phaser.Scene, [music]);

    expect((warmed.load.svg as MockFn).mock.calls).toHaveLength(0);
    // Nothing queued means nothing to listen for either.
    expect((warmed.load.on as MockFn).mock.calls).toHaveLength(0);
  });
});

describe("HubScene e2e hub tiles", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
    mockRecordGamePlay.mockClear();
    for (const fn of Object.values(mockAudio)) {
      fn.mockClear();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  /** The page-dot circles in creation order. */
  function pageDots(): MockObject[] {
    return mockRegistry.filter((obj) => {
      const [, y, r] = (obj.args ?? []) as unknown[];
      return obj.kind === "circle" && y === 640 && r === 8;
    });
  }

  /** Builds a Hub on a small-phone landscape viewport, which pages the grid. */
  function createNarrowHub(): HubScene {
    const scene = new HubScene();
    (scene.scale as unknown as { displaySize: { width: number; height: number } }).displaySize = {
      width: 844,
      height: 390,
    };
    scene.create();
    return scene;
  }

  it("publishes all 25 wide-grid tiles in registry order at their drawn centres", () => {
    // Pins the registry contract the launch journey loops: a new game changes
    // this count and fails here before the journey mis-maps a tile.
    const scene = new HubScene();
    scene.create();

    const tiles = scene.e2eHubTiles();
    expect(tiles.map((tile) => tile.id)).toEqual(
      Array.from({ length: 25 }, (_, index) => String(index)),
    );

    // Coordinates come from the same layout module the grid draws with, so a
    // drifted tile position fails here rather than as a dead tap in the suite.
    const origin = wideGridOrigin(1024, 768);
    expect(tiles).toEqual(
      GAME_TILES.map((_, index) => ({ id: String(index), ...wideTileCenter(index, origin) })),
    );
  });

  /** The six chip hit zones, in draw order (All first). */
  function chipZones(): MockObject[] {
    return mockRegistry.filter((obj) => {
      const [, , width, height] = (obj.args ?? []) as unknown[];
      return obj.kind === "zone" && width === 96 && height === 84;
    });
  }

  /** Fires a full press on a chip zone: `pointerdown`, then `pointerup`. */
  function tapChip(zone: MockObject | undefined): void {
    zone?.handlers.pointerdown?.();
    zone?.handlers.pointerup?.();
  }

  it("speaks the selected group's name with the live SFX flag", () => {
    const scene = new HubScene();
    scene.create();
    mockSpeech.speakSentence.mockClear();

    tapChip(chipZones()[2]);

    expect(mockSpeech.speakSentence).toHaveBeenCalledWith("Numbers and counting", true);

    // The parent can flip the toggle between chips; the flag is read per tap.
    updateSettings({ sfxEnabled: false });
    mockSpeech.speakSentence.mockClear();
    tapChip(chipZones()[0]);

    // FR-8 passes the flag rather than skipping the call: the wrapper is what
    // stays silent, so the same path serves a voiceless device.
    expect(mockSpeech.speakSentence).toHaveBeenCalledWith("All games", false);
  });

  it("re-speaks the group when its own chip is tapped again", () => {
    const scene = new HubScene();
    scene.create();

    tapChip(chipZones()[2]);
    mockSpeech.speakSentence.mockClear();

    // The board is already this group's; the child wanting the name again is
    // the reason the announcement is per tap, not per change.
    tapChip(chipZones()[2]);

    expect(mockSpeech.speakSentence).toHaveBeenCalledTimes(1);
    expect(mockSpeech.speakSentence).toHaveBeenCalledWith("Numbers and counting", true);
  });

  it("publishes the chip row's live centres and the selection", () => {
    const scene = new HubScene();
    scene.create();

    const groups = scene.e2eHubGroups();
    expect(groups.selected).toBe("all");
    expect(groups.chips).toEqual([
      { id: "all", x: 247, y: 66 },
      { id: "letters", x: 353, y: 66 },
      { id: "numbers", x: 459, y: 66 },
      { id: "thinking", x: 565, y: 66 },
      { id: "play", x: 671, y: 66 },
      { id: "stories", x: 777, y: 66 },
    ]);

    tapChip(chipZones()[3]);

    expect(scene.e2eHubGroups().selected).toBe("thinking");
  });

  it("keeps registry indexes as tile ids on a filtered board", () => {
    const scene = new HubScene();
    scene.create();

    tapChip(chipZones()[2]);

    // The five Numbers games, in registry order — the identity a journey loops.
    expect(scene.e2eHubTiles().map((tile) => tile.id)).toEqual(["10", "12", "15", "16", "19"]);
  });

  it("keeps registry indexes as tile ids on a filtered paged board", () => {
    const scene = createNarrowHub();

    tapChip(chipZones()[5]);

    // A filtered paged board draws its group on one page, so the page count no
    // longer decides which ids are published. Stories still holds two games.
    expect(scene.e2eHubTiles().map((tile) => tile.id)).toEqual(["20", "21"]);
  });

  it("publishes only the visible page, keeping registry indexes as ids", () => {
    const scene = createNarrowHub();

    const pageTiles = (page: number, count: number) =>
      GAME_TILES.slice(page * 10, page * 10 + count).map((_, slot) => {
        const { x, y } = pagedTilePosition(slot, count);
        return { id: String(page * 10 + slot), x, y };
      });

    expect(scene.e2eHubTiles().map((tile) => tile.id)).toEqual(
      Array.from({ length: 10 }, (_, index) => String(index)),
    );
    expect(scene.e2eHubTiles()).toEqual(pageTiles(0, 10));

    pageDots()[1]?.handlers.pointerup?.();

    // The new page starts one canvas width to the right and slides in; the mock
    // records the live start position, so x carries that offset here.
    expect(scene.e2eHubTiles().map((tile) => tile.id)).toEqual(
      Array.from({ length: 10 }, (_, index) => String(index + 10)),
    );
    expect(scene.e2eHubTiles().map((tile) => tile.y)).toEqual(
      pageTiles(1, 10).map((tile) => tile.y),
    );
    expect(scene.e2eHubTiles().map((tile) => tile.x)).toEqual(
      pageTiles(1, 10).map((tile) => tile.x + 1024),
    );

    // The last page holds four tiles: indexes 20, 21, 22 and 23.
    pageDots()[2]?.handlers.pointerup?.();

    expect(scene.e2eHubTiles().map((tile) => tile.id)).toEqual(["20", "21", "22", "23", "24"]);
  });

  it("reports the grid's readiness through the probe", () => {
    const scene = new HubScene();
    scene.create();

    // The mock tween manager records entrances but never completes them, so the
    // board is honestly still entering.
    expect(scene.e2eHubReady()).toBe(false);

    for (const [config] of (scene.tweens.add as MockFn).mock.calls) {
      (config as { onComplete?: () => void }).onComplete?.();
    }

    expect(scene.e2eHubReady()).toBe(true);
  });

  it("reports no toast while none is showing", () => {
    const scene = new HubScene();
    scene.create();

    // No PWA bridge in the harness, so the hub never raises a toast; the
    // published state still has to say so rather than leaving the journey to
    // guess whether a panel is covering the tiles.
    expect(scene.e2eHubToast()).toBeNull();
  });

  it("publishes the parental gate while no panel is open", () => {
    const scene = new HubScene();
    scene.create();

    const settings = scene.e2eSettings();
    expect(settings.gate, "the hub should publish the control the hold is armed on").not.toBeNull();
    expect(settings.open).toBe(false);
    expect(settings.toggles, "a closed panel publishes no rows to tap").toEqual([]);
  });

  it("publishes no gate once the hub has shut down", () => {
    const scene = new HubScene();
    scene.create();

    // A backdrop tap destroys the panel without the scene clearing its field,
    // which is why the published state comes from the panel itself; shutdown
    // takes the same path and must also drop the gate.
    scene.events.emit("shutdown");

    expect(scene.e2eSettings()).toEqual({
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
    });
  });

  it("reports no spent budget on an unlimited profile", () => {
    const scene = new HubScene();
    scene.create();

    expect(scene.e2eHubPlayTime()).toEqual({ timeUp: false, nudging: false });
  });
});
