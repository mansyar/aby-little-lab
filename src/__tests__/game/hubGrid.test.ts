import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "../helpers/matchMediaStub";
import { type MockFn, type MockObject, MockScene, mockRegistry } from "../helpers/phaserMock";

vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

import { MASTERY_TIER_TINTS } from "../../game/hub/stickerShelf";
import { HubGrid, type HubGridDeps } from "../../game/hubGrid";
import { earnSticker, recordGameResult } from "../../utils/storage";
import { textureSizeFor } from "../../utils/textureTiers";

/** Count rectangles of a given size in the mock registry. */
function rects(w: number, h: number): MockObject[] {
  return mockRegistry.filter((obj) => {
    const [, , rw, rh] = (obj.args ?? []) as unknown[];
    return obj.kind === "rectangle" && rw === w && rh === h;
  });
}

/**
 * Phaser lays a Text object out in a line box of roughly 1.2em, centred on its
 * origin, so this is the label's bottom edge in logical px.
 */
const LABEL_LINE_HEIGHT_RATIO = 1.2;

/** Bottom edge of the label drawn at `tileX` (tiles and labels share an x). */
function labelBottom(tileX: number): number {
  const label = mockRegistry.find((obj) => obj.kind === "text" && obj.args?.[0] === tileX);
  if (!label) throw new Error("tile label not created");
  const style = label.args?.[3] as { fontSize?: string } | undefined;
  const fontSize = Number.parseFloat(style?.fontSize ?? "");
  return (label.args?.[1] as number) + (fontSize * LABEL_LINE_HEIGHT_RATIO) / 2;
}

/** Dispatch a scene-level input event on the mock scene. */
function fireSceneInput(scene: MockScene, event: string, pointer: { x: number; y: number }): void {
  for (const fn of scene.sceneInputHandlers[event] ?? []) {
    (fn as unknown as (p: { x: number; y: number }) => void)(pointer);
  }
}

/** Seeds `wins` completed sessions for a game through the real storage path. */
function seedWins(gameId: Parameters<typeof recordGameResult>[0], wins: number): void {
  for (let i = 0; i < wins; i += 1) recordGameResult(gameId, 1, 0);
}

/** Graphics objects that drew a tier frame (a stroked circle, not a dashed slot). */
function tierFrameGraphics(): MockObject[] {
  return mockRegistry.filter(
    (obj) => obj.kind === "graphics" && (obj.strokeCircle as MockFn).mock.calls.length > 0,
  );
}

function makeDeps(overrides: Partial<HubGridDeps> = {}): {
  deps: HubGridDeps;
  scene: MockScene;
  activate: MockFn;
} {
  const scene = new MockScene();
  const activate = vi.fn();
  const deps: HubGridDeps = {
    scene: scene as unknown as HubGridDeps["scene"],
    isTimeUp: () => false,
    activateTile: activate,
    onUserGesture: vi.fn(),
    gestureBlocked: () => false,
    ...overrides,
  };
  return { deps, scene, activate };
}

describe("HubGrid — classic wide 6-column/5-row board", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("builds 25 tiles of 144x116 with icons and labels", () => {
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);

    grid.buildWideGrid();

    expect(rects(144, 116).length).toBe(25);
    const images = mockRegistry.filter((obj) => obj.kind === "image");
    const texts = mockRegistry.filter((obj) => obj.kind === "text");
    // 25 icons + 25 sticker slots would be more; the wide grid adds 25 icons.
    expect(images.length).toBe(25);
    // 25 game labels (17px) plus the six chip words (14px).
    const tileLabels = texts.filter(
      (obj) => (obj.args?.[3] as { fontSize?: string })?.fontSize === "17px",
    );
    expect(tileLabels.length).toBe(25);
    expect(texts.length).toBe(31);
  });

  it("activates a tile on tap exactly once (navLocked blocks double-taps)", () => {
    const { deps, activate } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();

    const tile = grid.attractTargets[0] as unknown as MockObject;
    tile.handlers.pointerdown?.();
    tile.handlers.pointerup?.();
    tile.handlers.pointerup?.();

    expect(activate).toHaveBeenCalledTimes(1);
    // The tile's own rectangle rides along so a failed load can anchor its cue.
    expect(activate).toHaveBeenCalledWith(0, grid.attractTargets[0]);
  });

  it("swallows taps entirely while time is up", () => {
    const { deps, activate } = makeDeps({ isTimeUp: () => true });
    const grid = new HubGrid(deps);
    grid.buildWideGrid();
    grid.applyTimeUpLock();

    const tile = grid.attractTargets[0] as unknown as MockObject;
    tile.handlers.pointerdown?.();
    tile.handlers.pointerup?.();

    expect(activate).not.toHaveBeenCalled();
  });

  it("applyTimeUpLock dims, shrinks and disables tiles; restoreTiles undoes it", () => {
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();
    grid.applyTimeUpLock();

    const tile = grid.attractTargets[0] as unknown as MockObject;
    expect(tile.setAlpha).toHaveBeenCalledWith(0.45);
    expect(tile.setScale).toHaveBeenCalledWith(0.97);
    expect(tile.disableInteractive).toHaveBeenCalled();

    grid.restoreTiles();
    expect(tile.setAlpha).toHaveBeenCalledWith(1);
    expect(tile.setScale).toHaveBeenCalledWith(1);
    expect(tile.setInteractive).toHaveBeenCalled();
  });

  it("shows earned stickers on the shelf and dashed slots for unearned ones", () => {
    earnSticker("shape-sorter");
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    // AC-6: the spotlight is a static outline on the one earned sticker.
    grid.spotlightGameId = "shape-sorter";
    grid.buildWideGrid();

    // One earned sticker thumbnail for shape-sorter.
    const stickers = mockRegistry.filter(
      (obj) => obj.kind === "image" && ((obj.args?.[2] as string) ?? "").startsWith("sticker_"),
    );
    expect(stickers.length).toBe(1);
    // 24 unearned slots: each dashed ring has 10 arc segments.
    const slotGraphics = mockRegistry.filter(
      (obj) => obj.kind === "graphics" && (obj.arc as MockFn).mock.calls.length === 10,
    );
    for (const g of slotGraphics) {
      expect(g.arc).toHaveBeenCalledTimes(10);
    }
    expect(slotGraphics.length).toBe(24);
    // No new art or texture key: one graphics outline, no tween.
    expect(grid.spotlightGraphics).toHaveLength(1);
    expect(grid.spotlightGraphics[0].strokeCircle).toHaveBeenCalledWith(0, 0, 16);
    expect(grid.spotlightGraphics[0].strokeCircle).toHaveBeenCalledTimes(1);
  });

  it("renders the four mastery tiers textlessly: dashed slot, plain sticker, tinted ring, tinted ring with dots", () => {
    seedWins("shape-sorter", 15);
    seedWins("color-match", 5);
    earnSticker("how-many");
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();

    const stickerFor = (key: string): MockObject => {
      const sticker = mockRegistry.find(
        (obj) => obj.kind === "image" && obj.args?.[2] === key,
      );
      if (!sticker) throw new Error(`${key} thumbnail not created`);
      return sticker;
    };
    const tier3 = stickerFor("sticker_shape_sorter");
    const tier2 = stickerFor("sticker_color_match");
    const tier1 = stickerFor("sticker_how_many");
    expect(tier3.setTint).toHaveBeenCalledWith(MASTERY_TIER_TINTS[3]);
    expect(tier2.setTint).toHaveBeenCalledWith(MASTERY_TIER_TINTS[2]);
    expect(tier1.setTint).not.toHaveBeenCalled();

    // Two tier frames (tiers 2 and 3) around the 22px plaque: radius 11 + 2px padding.
    const frames = tierFrameGraphics();
    expect(frames).toHaveLength(2);
    for (const frame of frames) {
      expect(frame.strokeCircle).toHaveBeenCalledWith(0, 0, 13);
    }
    // Only the tier-3 frame carries the four corner dots.
    const withDots = frames.filter((f) => (f.fillCircle as MockFn).mock.calls.length === 4);
    const withoutDots = frames.filter((f) => (f.fillCircle as MockFn).mock.calls.length === 0);
    expect(withDots).toHaveLength(1);
    expect(withoutDots).toHaveLength(1);

    // Tier 0 stays a dashed slot: 22 unearned games remain dashed.
    const slotGraphics = mockRegistry.filter(
      (obj) => obj.kind === "graphics" && (obj.arc as MockFn).mock.calls.length === 10,
    );
    expect(slotGraphics).toHaveLength(22);

    // Textless: no shelf text names a tier or a win count.
    for (const obj of mockRegistry.filter((o) => o.kind === "text")) {
      const text = obj.args?.[2];
      if (typeof text === "string") expect(text).not.toMatch(/tier|wins/i);
    }
  });

  it("derives a tier-3 shelf sticker from wins alone, without a stored sticker", () => {
    seedWins("shape-sorter", 15);
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();

    const sticker = mockRegistry.find(
      (obj) => obj.kind === "image" && obj.args?.[2] === "sticker_shape_sorter",
    );
    expect(sticker).toBeDefined();
    expect(sticker?.setTint).toHaveBeenCalledWith(MASTERY_TIER_TINTS[3]);
    expect(tierFrameGraphics()).toHaveLength(1);
  });

  it("destroys tier frames with the shelf on rerender", () => {
    seedWins("shape-sorter", 15);
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();
    const frames = tierFrameGraphics();
    expect(frames).toHaveLength(1);

    grid.rerenderStickerShelf();

    expect(frames[0].destroy).toHaveBeenCalled();
  });

  it("keeps the earned sticker below the tile label and above the tile's bottom edge", () => {
    earnSticker("shape-sorter");
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();

    const tile = rects(144, 116)[0];
    const tileX = tile.args?.[0] as number;
    const tileY = tile.args?.[1] as number;
    const tileBottom = tileY + (tile.args?.[3] as number) / 2;

    const sticker = mockRegistry.find(
      (obj) => obj.kind === "image" && ((obj.args?.[2] as string) ?? "").startsWith("sticker_"),
    );
    if (!sticker) throw new Error("earned sticker thumbnail not created");
    const scale = (sticker.setScale as MockFn).mock.calls[0]?.[0] as number;
    const size = textureSizeFor("sticker_shape_sorter") * scale;
    const centreY = sticker.args?.[1] as number;

    // Regression guard: a 56px plaque on this 144x116 tile spanned +17..+73,
    // covering the game name and spilling past the tile's bottom edge.
    expect(centreY - size / 2).toBeGreaterThanOrEqual(labelBottom(tileX));
    expect(centreY + size / 2).toBeLessThanOrEqual(tileBottom);
  });

  it("keeps the dashed empty-slot ring below the tile label too", () => {
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();

    const ring = mockRegistry.find((obj) => obj.kind === "graphics");
    if (!ring) throw new Error("empty-slot ring not created");
    const [centreX, centreY] = (ring.setPosition as MockFn).mock.calls[0] as [number, number];
    const radius = (ring.arc as MockFn).mock.calls[0]?.[2] as number;
    const tile = rects(144, 116).find((obj) => obj.args?.[0] === centreX);
    if (!tile) throw new Error("tile for the empty-slot ring not found");
    const tileBottom = (tile.args?.[1] as number) + (tile.args?.[3] as number) / 2;

    expect(centreY - radius).toBeGreaterThanOrEqual(labelBottom(centreX));
    expect(centreY + radius).toBeLessThanOrEqual(tileBottom);
  });

  it("runs no breathe tweens under reduced motion", () => {
    const { deps, scene } = makeDeps();
    stubMatchMedia(true);
    const grid = new HubGrid(deps);
    grid.buildWideGrid();

    const breathe = (scene.tweens.add as MockFn).mock.calls.filter(
      (call) => (call[0] as { duration?: number }).duration === 2500,
    );
    expect(breathe.length).toBe(0);
  });
});

describe("HubGrid — paged grid (narrow viewports)", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("builds one page of 10 tiles of 176x196; page 1 maps to games 11-20", () => {
    const { deps, activate } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildPageGrid(1);

    expect(rects(176, 196).length).toBe(10);

    const tile = grid.attractTargets[0] as unknown as MockObject;
    tile.handlers.pointerdown?.();
    tile.handlers.pointerup?.();

    // Page 2 starts at game index 10 (How Many?).
    expect(activate).toHaveBeenCalledWith(10, grid.attractTargets[0]);
  });

  it("builds the five remaining tiles on the last page", () => {
    const { deps, activate } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildPageGrid(2);

    expect(rects(176, 196).length).toBe(5);

    const tiles = grid.attractTargets as unknown as MockObject[];
    tiles[0].handlers.pointerdown?.();
    tiles[0].handlers.pointerup?.();
    // Page 3 holds games 21-25 (Feelings Faces, Story Order, Robot Path, Fix-It Machine, Repeat Machine).
    expect(activate).toHaveBeenCalledWith(20, tiles[0]);

    grid.navLocked = false;
    tiles[1].handlers.pointerdown?.();
    tiles[1].handlers.pointerup?.();
    expect(activate).toHaveBeenLastCalledWith(21, tiles[1]);
  });

  it("keeps a paged sticker shelf below the tile label as well", () => {
    earnSticker("shape-sorter");
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildPageGrid(0);

    const tile = rects(176, 196)[0];
    const tileX = tile.args?.[0] as number;
    const tileY = tile.args?.[1] as number;
    const tileBottom = tileY + (tile.args?.[3] as number) / 2;

    const sticker = mockRegistry.find(
      (obj) => obj.kind === "image" && ((obj.args?.[2] as string) ?? "").startsWith("sticker_"),
    );
    if (!sticker) throw new Error("earned sticker thumbnail not created");
    const scale = (sticker.setScale as MockFn).mock.calls[0]?.[0] as number;
    const size = textureSizeFor("sticker_shape_sorter") * scale;
    const centreY = sticker.args?.[1] as number;

    // The paged label sits lower (+48, 20px) but its tile is taller (+98).
    expect(centreY - size / 2).toBeGreaterThanOrEqual(labelBottom(tileX));
    expect(centreY + size / 2).toBeLessThanOrEqual(tileBottom);
  });

  it("shows one page dot per page with the active page highlighted", () => {
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.hubPage = 0;
    grid.createPageDots();

    const dots = mockRegistry.filter((obj) => {
      const [, y, r] = (obj.args ?? []) as unknown[];
      return obj.kind === "circle" && y === 640 && r === 8;
    });
    expect(dots.length).toBe(3);
    expect(dots[0].setAlpha).toHaveBeenCalledWith(expect.closeTo(0.9, 5));
    expect(dots[1].setAlpha).toHaveBeenCalledWith(expect.closeTo(0.25, 5));
  });

  /** Builds deps on a small-phone landscape viewport (844x390 CSS px). */
  function narrowViewport(scene: MockScene): void {
    scene.scale.displaySize = { width: 844, height: 390 };
  }

  it("flips pages on a horizontal swipe inside the grid region", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    narrowViewport(scene);
    grid.classifyViewport();
    grid.createPageDots();
    grid.wireSwipeGestures();
    grid.buildPageGrid(0);

    fireSceneInput(scene, "pointerdown", { x: 512, y: 300 });
    fireSceneInput(scene, "pointermove", { x: 400, y: 300 });
    fireSceneInput(scene, "pointerup", { x: 400, y: 300 });

    // Outgoing page lingers (slide timer is mocked), so 20 rects total.
    expect(rects(176, 196).length).toBe(20);
    const dots = mockRegistry.filter((obj) => {
      const [, y, r] = (obj.args ?? []) as unknown[];
      return obj.kind === "circle" && y === 640 && r === 8;
    });
    const lastAlpha = (dots[1].setAlpha as MockFn).mock.calls.at(-1)?.[0];
    expect(lastAlpha).toBeCloseTo(0.9, 5);
  });

  it("ignores swipes that start outside the grid region", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    narrowViewport(scene);
    grid.classifyViewport();
    grid.createPageDots();
    grid.wireSwipeGestures();
    grid.buildPageGrid(0);

    // Avatar-chip band (top-left), well outside the paged grid bounds.
    fireSceneInput(scene, "pointerdown", { x: 60, y: 60 });
    fireSceneInput(scene, "pointermove", { x: 200, y: 60 });
    fireSceneInput(scene, "pointerup", { x: 300, y: 60 });

    expect(rects(176, 196).length).toBe(10);
  });

  it("swaps pages instantly under reduced motion (no slide tweens)", () => {
    const { deps, scene } = makeDeps();
    stubMatchMedia(true);
    const grid = new HubGrid(deps);
    narrowViewport(scene);
    grid.classifyViewport();
    grid.createPageDots();
    grid.wireSwipeGestures();
    grid.buildPageGrid(0);

    const firstPageTiles = rects(176, 196);

    fireSceneInput(scene, "pointerdown", { x: 512, y: 300 });
    fireSceneInput(scene, "pointerup", { x: 400, y: 300 });

    // Reduced motion skips the slide-out: the outgoing page is destroyed
    // before the incoming one builds, so every page-0 tile has its destroy()
    // called and exactly one page's worth (10) of new tiles is created. The
    // mock registry is append-only (destroy is a recording stub), so
    // destruction is asserted per object rather than by registry count.
    for (const tile of firstPageTiles) {
      expect(tile.destroy).toHaveBeenCalled();
    }
    expect(rects(176, 196).length).toBe(firstPageTiles.length + 10);
    const slides = (scene.tweens.add as MockFn).mock.calls.filter(
      (call) =>
        (call[0] as { ease?: string }).ease === "Cubic.in" ||
        (call[0] as { ease?: string }).ease === "Cubic.out",
    );
    expect(slides.length).toBe(0);
  });

  it("re-arms swipe wiring after a scene shutdown (revisit)", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    narrowViewport(scene);
    grid.classifyViewport();
    grid.createPageDots();
    grid.wireSwipeGestures();

    // Phaser's InputPlugin.shutdown() drops every scene input listener while
    // the Hub scene instance survives, so simulate that on the mock scene.
    scene.sceneInputHandlers = {};
    grid.resetForVisit();
    grid.wireSwipeGestures();

    expect(scene.sceneInputHandlers.pointerdown?.length).toBe(1);
  });

  it("derives each shelf sticker's scale from its own texture tier", () => {
    earnSticker("shape-sorter");
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();

    const sticker = mockRegistry.find(
      (obj) => obj.kind === "image" && ((obj.args?.[2] as string) ?? "").startsWith("sticker_"),
    );
    if (!sticker) throw new Error("earned sticker thumbnail not created");
    // Card tier: 256px raster scaled to the 22px shelf slot.
    expect((sticker.setScale as MockFn).mock.calls[0]?.[0]).toBeCloseTo(22 / 256, 5);
  });

  it("re-applies the time-up lock to each page it flips to", () => {
    const { deps, scene } = makeDeps({ isTimeUp: () => true });
    const grid = new HubGrid(deps);
    narrowViewport(scene);
    grid.classifyViewport();
    grid.createPageDots();
    grid.wireSwipeGestures();
    grid.buildPageGrid(0);

    grid.flipTo(1);

    const tiles = grid.attractTargets as unknown as MockObject[];
    expect(tiles.length).toBe(10);
    for (const tile of tiles) {
      expect(tile.setAlpha).toHaveBeenCalledWith(0.45);
      expect(tile.setScale).toHaveBeenCalledWith(0.97);
      expect(tile.disableInteractive).toHaveBeenCalled();
    }
  });

  it("lets a just-earned award ride a page transition without losing its burst", () => {
    earnSticker("how-many");
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    narrowViewport(scene);
    grid.classifyViewport();
    grid.createPageDots();
    grid.wireSwipeGestures();
    grid.justEarned = "how-many";
    grid.buildPageGrid(0);

    grid.flipTo(1);

    // After flipTo(1), the page-1 shelf contains the just-earned sticker
    // ("how-many" is game index 10 → page 1). Collect it now so the next
    // transition's slide-out timer can be checked against it.
    const shelfStickers = mockRegistry.filter(
      (obj) => obj.kind === "image" && ((obj.args?.[2] as string) ?? "").startsWith("sticker_"),
    );
    expect(shelfStickers.length).toBeGreaterThan(0);

    // The just-earned entrance tween targets the incoming page's shelf.
    const entrances = (scene.tweens.add as MockFn).mock.calls.filter(
      (call) =>
        (call[0] as { ease?: string }).ease === "Back.out" &&
        (call[0] as { scaleX?: number }).scaleX !== undefined,
    );
    expect(entrances.length).toBe(1);

    // The slide-out timer then destroys the outgoing shelf per object.
    fireSceneInput(scene, "pointerdown", { x: 512, y: 300 });
    fireSceneInput(scene, "pointermove", { x: 400, y: 300 });
    fireSceneInput(scene, "pointerup", { x: 400, y: 300 });
    const timer = (scene.time.delayedCall as MockFn).mock.calls.at(-1)?.[1] as () => void;
    timer();
    for (const sticker of shelfStickers) {
      expect(sticker.destroy).toHaveBeenCalled();
    }
  });

  it("releases every grid object on shutdown", () => {
    earnSticker("how-many"); // page 1 game, so the built shelf includes its sticker image
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    narrowViewport(scene);
    grid.classifyViewport();
    grid.spotlightGameId = "how-many";
    grid.buildPageGrid(1);

    expect(grid.spotlightGraphics).toHaveLength(1);
    const built = mockRegistry.slice();
    expect(
      built.some((obj) => obj.kind === "image" && String(obj.args?.[2]).startsWith("sticker_")),
    ).toBe(true);
    grid.destroy();

    for (const obj of built) {
      expect(obj.destroy).toHaveBeenCalled();
    }
  });
});

/**
 * Fires the entrance completions the mock tween manager captured for the
 * builds that started between `from` and `to` (call indexes), in creation order.
 */
function fireEntrances(scene: MockScene, from = 0, to = Number.POSITIVE_INFINITY): void {
  const calls = (scene.tweens.add as MockFn).mock.calls.slice(from, to);
  for (const [config] of calls) {
    (config as { onComplete?: () => void }).onComplete?.();
  }
}

/** Maps the entrance callbacks a build registered, so a test can fire them one by one. */
function entranceCallbacks(scene: MockScene, from = 0): Array<() => void> {
  const calls = (scene.tweens.add as MockFn).mock.calls.slice(from);
  const callbacks: Array<() => void> = [];
  for (const [config] of calls) {
    const complete = (config as { onComplete?: () => void }).onComplete;
    if (complete) callbacks.push(complete);
  }
  return callbacks;
}

describe("HubGrid — entrance readiness", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("is not ready before the grid is built, and ready only when the last tile lands", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);

    expect(grid.entranceSettled, "nothing is tappable before a grid exists").toBe(false);

    grid.buildWideGrid();
    expect(grid.entranceSettled, "tiles at scale 0 cannot be hit").toBe(false);

    const landings = entranceCallbacks(scene);
    expect(landings.length, "one entrance per tile gates input").toBe(25);

    for (const land of landings.slice(0, -1)) land();
    expect(grid.entranceSettled, "one tile still entering is still a dead board").toBe(false);

    landings.at(-1)?.();
    expect(grid.entranceSettled).toBe(true);
  });

  it("is not marked ready by the grid a rebuild replaced", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);

    grid.buildWideGrid();
    const wideBuild = (scene.tweens.add as MockFn).mock.calls.length;

    // A viewport flip rebuilds the grid before the outgoing tiles finished.
    grid.buildPageGrid(0);

    fireEntrances(scene, 0, wideBuild);
    expect(grid.entranceSettled, "a stale entrance must not mark the new page ready").toBe(false);

    fireEntrances(scene, wideBuild);
    expect(grid.entranceSettled).toBe(true);
  });

  it("goes back to not ready for a new visit and on shutdown", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);

    grid.buildPageGrid(2);
    fireEntrances(scene);
    expect(grid.entranceSettled).toBe(true);

    grid.resetForVisit();
    expect(grid.entranceSettled, "a revisit rebuilds its grid from scratch").toBe(false);

    grid.buildWideGrid();
    fireEntrances(scene);
    expect(grid.entranceSettled).toBe(true);

    grid.destroy();
    expect(grid.entranceSettled, "a destroyed grid accepts nothing").toBe(false);
  });
});

describe("HubGrid — group chips and the filtered board", () => {
  beforeEach(() => {
    stubMatchMedia(false);
    localStorage.clear();
    mockRegistry.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  /** The tiles' (x, y) pairs in draw order. */
  function tileCentres(width: number, height: number): Array<[number, number]> {
    return rects(width, height).map((obj) => [obj.args?.[0] as number, obj.args?.[1] as number]);
  }

  it("draws the selected group's own games at 176x196, in registry order", () => {
    const { deps, activate } = makeDeps();
    const grid = new HubGrid(deps);
    grid.classifyViewport();

    grid.setGroup("numbers");

    // Numbers & Counting: How Many? (10), More or Less (12), Add It Up (15),
    // Take Away (16), Number Order (19) — 3 + 2 on the measured centres.
    expect(tileCentres(176, 196)).toEqual([
      [316, 276],
      [512, 276],
      [708, 276],
      [414, 492],
      [610, 492],
    ]);

    const tiles = grid.attractTargets as unknown as MockObject[];
    tiles[4]?.handlers.pointerdown?.();
    tiles[4]?.handlers.pointerup?.();
    expect(activate).toHaveBeenCalledWith(19, grid.attractTargets[4]);
  });

  it("draws a two-game group as one centred pair", () => {
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.classifyViewport();

    grid.setGroup("stories");

    // Feelings Faces (20) and Story Order (21).
    expect(tileCentres(176, 196)).toEqual([
      [414, 384],
      [610, 384],
    ]);
  });

  it("restores the 25-tile All board with the chip-clearing tile positions", () => {
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.classifyViewport();

    grid.setGroup("letters");
    grid.setGroup("all");

    const tiles = rects(144, 116);
    expect(tiles).toHaveLength(25);
    // Chip-clearing five-row origin from wideGridOrigin (see gridLayout.test.ts).
    expect(tiles[0]?.args?.slice(0, 2)).toEqual([97, 166]);
    expect(tiles[21]?.args?.slice(0, 2)).toEqual([595, 568]);
  });

  it("keeps the selected group across a viewport flip, in both directions", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    grid.classifyViewport();
    grid.buildWideGrid();
    grid.setGroup("letters");

    scene.scale.displaySize = { width: 844, height: 390 };
    grid.handleViewportChange();
    expect(grid.paged).toBe(true);
    expect(grid.selection).toBe("letters");
    expect(grid.attractTargets).toHaveLength(5);
    expect(grid.pageDots).toHaveLength(0);

    scene.scale.displaySize = { width: 1024, height: 768 };
    grid.handleViewportChange();
    expect(grid.paged).toBe(false);
    expect(grid.selection).toBe("letters");
    expect(grid.attractTargets).toHaveLength(5);
  });

  it("starts the next visit on All", () => {
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.classifyViewport();
    grid.setGroup("numbers");

    grid.resetForVisit();
    grid.classifyViewport();

    expect(grid.selection).toBe("all");
  });

  it("hides the page dots while a group is filtered, and restores them on All", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    scene.scale.displaySize = { width: 844, height: 390 };
    grid.classifyViewport();
    grid.createPageDots();
    grid.buildPageGrid(0);
    expect(grid.pageDots).toHaveLength(3);

    grid.setGroup("stories");
    expect(grid.pageDots).toHaveLength(0);

    grid.setGroup("all");
    expect(grid.pageDots).toHaveLength(3);
    expect(grid.attractTargets).toHaveLength(10);
  });

  it("locks a filtered board when the daily cap is already reached", () => {
    const { deps } = makeDeps({ isTimeUp: () => true });
    const grid = new HubGrid(deps);
    grid.classifyViewport();

    grid.setGroup("numbers");

    const tiles = grid.attractTargets as unknown as MockObject[];
    expect(tiles).toHaveLength(5);
    for (const tile of tiles) {
      expect(tile.setAlpha).toHaveBeenCalledWith(0.45);
      expect(tile.disableInteractive).toHaveBeenCalled();
    }
  });

  it("tells the owner the board changed, so a stale cue cannot outlive it", () => {
    const onBoardChange = vi.fn();
    const { deps } = makeDeps({ onBoardChange });
    const grid = new HubGrid(deps);
    grid.classifyViewport();

    grid.setGroup("numbers");
    expect(onBoardChange).toHaveBeenCalledTimes(1);

    grid.setGroup("all");
    expect(onBoardChange).toHaveBeenCalledTimes(2);
  });

  it("re-arms the entrance gate on a filtered board", () => {
    const { deps, scene } = makeDeps();
    const grid = new HubGrid(deps);
    grid.buildWideGrid();
    fireEntrances(scene);
    expect(grid.entranceSettled).toBe(true);

    const before = (scene.tweens.add as MockFn).mock.calls.length;
    grid.setGroup("play");
    expect(grid.entranceSettled, "a fresh board is not tappable until it lands").toBe(false);

    fireEntrances(scene, before);
    expect(grid.entranceSettled).toBe(true);
  });

  it("re-renders the shelf for the filtered games only after a reset", () => {
    earnSticker("how-many"); // in Numbers & Counting
    earnSticker("shape-sorter"); // not in it
    const { deps } = makeDeps();
    const grid = new HubGrid(deps);
    grid.classifyViewport();
    grid.setGroup("numbers");
    grid.spotlightGameId = "how-many";

    grid.rerenderStickerShelf();

    expect(grid.stickerImages).toHaveLength(1);
    expect(grid.emptySlotGraphics).toHaveLength(4);
    // The spotlight is re-derived from the grid field, not lost on a re-render.
    expect(grid.spotlightGraphics).toHaveLength(1);
    grid.rerenderStickerShelf();
    expect(grid.spotlightGraphics).toHaveLength(1);
  });

  it("does not navigate on a blocked tile release in wide, paged and filtered grids", () => {
    const releaseWhileBlocked = (build: (grid: HubGrid) => void): void => {
      let blocked = true;
      const { deps, activate } = makeDeps({ gestureBlocked: () => blocked });
      const grid = new HubGrid(deps);
      build(grid);

      const tile = grid.attractTargets[0] as unknown as MockObject;
      tile.handlers.pointerdown?.();
      // The modal can be destroyed between down and up, so only down-time
      // ownership may suppress the release.
      blocked = false;
      tile.handlers.pointerup?.();

      expect(activate).not.toHaveBeenCalled();
    };

    releaseWhileBlocked((grid) => grid.buildWideGrid());
    releaseWhileBlocked((grid) => grid.buildPageGrid(1));
    releaseWhileBlocked((grid) => {
      grid.classifyViewport();
      grid.setGroup("numbers");
    });
  });

  it("ignores a tile release with no matching tile press in wide, paged and filtered grids", () => {
    const releaseWithoutPress = (build: (grid: HubGrid) => void): void => {
      const { deps, activate } = makeDeps();
      const grid = new HubGrid(deps);
      build(grid);

      const tile = grid.attractTargets[0] as unknown as MockObject;
      // Phaser's top-only hit testing can hand pointerup to the tile underneath
      // when a modal consumed pointerdown. That release owns no tile gesture.
      tile.handlers.pointerup?.();
      expect(activate).not.toHaveBeenCalled();

      // An ordinary press and release on the same tile still activates once.
      tile.handlers.pointerdown?.();
      tile.handlers.pointerup?.();
      expect(activate).toHaveBeenCalledTimes(1);
    };

    releaseWithoutPress((grid) => grid.buildWideGrid());
    releaseWithoutPress((grid) => grid.buildPageGrid(1));
    releaseWithoutPress((grid) => {
      grid.classifyViewport();
      grid.setGroup("numbers");
    });
  });

  it("shares one gesture owner that out/cancel releases across wide, paged and filtered grids", () => {
    const releaseAfterCancel = (build: (grid: HubGrid) => void): void => {
      const { deps, activate } = makeDeps();
      const grid = new HubGrid(deps);
      build(grid);

      const tile = grid.attractTargets[0] as unknown as MockObject;
      // One owner per tile proves all three builders use the shared helper.
      for (const event of ["pointerdown", "pointerup", "pointerout", "pointercancel"]) {
        expect(
          tile.allHandlers.filter((handler) => handler.name === event),
          `${event} must be wired exactly once`,
        ).toHaveLength(1);
      }
      for (const cancelEvent of ["pointerout", "pointercancel"]) {
        tile.handlers.pointerdown?.();
        tile.handlers[cancelEvent]?.();
        tile.handlers.pointerup?.();
        expect(activate, `${cancelEvent} cancels`).not.toHaveBeenCalled();
      }

      // The same shared owner still activates once on an ordinary press/release.
      tile.handlers.pointerdown?.();
      tile.handlers.pointerup?.();
      expect(activate).toHaveBeenCalledTimes(1);
    };

    releaseAfterCancel((grid) => grid.buildWideGrid());
    releaseAfterCancel((grid) => grid.buildPageGrid(1));
    releaseAfterCancel((grid) => {
      grid.classifyViewport();
      grid.setGroup("numbers");
    });
  });
});
