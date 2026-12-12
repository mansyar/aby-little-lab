import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShapeType } from "../../game/shapeSorterLogic";
import type { ShapeVariant } from "../../game/shapeVariants";
import { ShapeSorterScene } from "../../scenes/ShapeSorterScene";
import { hasSticker } from "../../utils/storage";
import { mulberry32 } from "../helpers/randomHelper";

type MockFn = ReturnType<typeof vi.fn>;
type MockGameObject = Record<string, MockFn>;

/** Signature slides and the mulberry32 seeds whose first draw selects each. */
const SLIDE_CASES: ReadonlyArray<{
  slide: ShapeVariant["id"];
  other: ShapeVariant["id"];
  seed: number;
}> = [
  { slide: "curvy", other: "angular", seed: 7 },
  { slide: "angular", other: "curvy", seed: 1 },
];

/** Mirrors the scene's NEXT_ROUND_DELAY so tests can fire round advancement. */
const NEXT_ROUND_DELAY = 1200;

/** Mirrors the scene's AUTO_RETURN_DELAY for the final Hub transition. */
const AUTO_RETURN_DELAY = 3000;

/** Mirrors the scene's unfilled progress dot alpha. */
const PROGRESS_DOT_ALPHA = 0.3;

/** Mirrors the scene's progress dot pop scale. */
const DOT_POP_SCALE = 1.4;

/**
 * Mock Phaser module (same pattern as wordMatchScene.test.ts). Scene files
 * extend Phaser.Scene, which at runtime resolves to MockScene; every instance
 * gets fresh mock methods, enabling per-test isolation.
 */
vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

const { mockAudio } = vi.hoisted(() => ({
  mockAudio: {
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
  },
}));

vi.mock("../../audio/AudioManager", () => ({
  AudioManager: { getInstance: () => mockAudio },
}));

const { mockMascot } = vi.hoisted(() => ({
  mockMascot: { cheer: vi.fn(), curious: vi.fn(), nod: vi.fn(), destroy: vi.fn() },
}));

vi.mock("../../components/Mascot", () => ({
  createCornerMascot: () => mockMascot,
}));

const { mockParentLockInstances } = vi.hoisted(() => ({
  mockParentLockInstances: [] as unknown[],
}));

vi.mock("../../components/ParentLock", () => ({
  ParentLock: class {
    constructor(opts: unknown) {
      mockParentLockInstances.push(opts);
    }
    destroy(): void {}
  },
}));

const { getAdaptiveBandShiftMock, generatePlaythroughMock } = vi.hoisted(() => ({
  getAdaptiveBandShiftMock: vi.fn((_gameId: string): -1 | 0 | 1 => 0),
  generatePlaythroughMock: vi.fn(),
}));

vi.mock("../../utils/storage", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getAdaptiveBandShift: (gameId: string) => getAdaptiveBandShiftMock(gameId),
}));

vi.mock("../../game/shapeSorterLogic", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../game/shapeSorterLogic")>();
  return {
    ...actual,
    generatePlaythrough: (...args: Parameters<typeof actual.generatePlaythrough>) => {
      generatePlaythroughMock(...args);
      return actual.generatePlaythrough(...args);
    },
  };
});

/** Internals of the scene accessed via cast (same pattern as wordMatch tests). */
interface SceneInternals {
  playthrough: ShapeType[][];
  roundIndex: number;
  shapes: Array<{ container: MockGameObject; type: ShapeType }>;
  slots: Array<{ zone: MockGameObject; type: ShapeType }>;
  progressDots: MockGameObject[];
}

function getInternals(scene: ShapeSorterScene): SceneInternals {
  return scene as unknown as SceneInternals;
}

function getMockFn(fn: unknown): MockFn {
  return fn as MockFn;
}

/** Simulates dropping one shape on the given zone via its registered handler. */
function dropShapeOn(shape: MockGameObject, zone: MockGameObject): void {
  const dropCall = getMockFn(shape.on).mock.calls.find((call) => call[0] === "drop");
  if (!dropCall) throw new Error("drop handler not registered");
  const dropCallback = dropCall[1] as (pointer: unknown, target: unknown) => void;
  dropCallback(null, zone);
}

/** Places all shapes of the current round onto their matching slots. */
function placeAllShapes(scene: ShapeSorterScene): void {
  const internals = getInternals(scene);
  for (const shape of internals.shapes) {
    const slot = internals.slots.find((s) => s.type === shape.type);
    if (!slot) throw new Error("No matching slot found");
    dropShapeOn(shape.container, slot.zone);
  }
}

/** Fires the newest round-advance delayed call (NEXT_ROUND_DELAY). */
function advanceRound(scene: ShapeSorterScene): void {
  const advanceCalls = getMockFn(scene.time.delayedCall).mock.calls.filter(
    (call) => call[0] === NEXT_ROUND_DELAY,
  );
  const advanceCall = advanceCalls[advanceCalls.length - 1];
  if (!advanceCall) throw new Error("round advance not scheduled");
  const advanceCallback = advanceCall[1] as () => void;
  advanceCallback();
}

/** Completes all three rounds: place shapes, then advance between rounds. */
function completeSession(scene: ShapeSorterScene): void {
  for (let round = 0; round < 3; round++) {
    placeAllShapes(scene);
    if (round < 2) advanceRound(scene);
  }
}

function createScene(): ShapeSorterScene {
  const scene = new ShapeSorterScene(mulberry32(1234));
  scene.create();
  return scene;
}

describe("ShapeSorterScene multi-round sessions", () => {
  beforeEach(() => {
    // Watch Me (RM-24): a settled voice keeps these flows voiced, so no
    // silent autoplay locks the board ahead of the drops under test.
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ voiceURI: "test-voice", lang: "en-US", name: "Test" }],
    });
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders three dimmed progress dots on create", () => {
    const scene = createScene();

    const dots = getMockFn(scene.add.circle).mock.results.map((r) => r.value as MockGameObject);
    expect(dots).toHaveLength(3);
    // Dots are dimmed via the shared scaffold's alpha argument on add.circle.
    for (const call of getMockFn(scene.add.circle).mock.calls) {
      expect(call[4]).toBe(PROGRESS_DOT_ALPHA);
    }
  });

  it("builds a three-round playthrough and renders round one's three shapes", () => {
    const scene = createScene();
    const internals = getInternals(scene);

    expect(internals.playthrough).toHaveLength(3);
    expect(internals.roundIndex).toBe(0);
    expect(internals.shapes).toHaveLength(3);
    for (const shape of internals.shapes) {
      expect(internals.playthrough[0]).toContain(shape.type);
    }
  });

  it("builds an identical playthrough from two mulberry32(1234) constructions (AC-1)", () => {
    const first = createScene();
    const second = createScene();

    expect(getInternals(second).playthrough).toEqual(getInternals(first).playthrough);
  });

  it("advances to round two with fresh shapes after all three shapes are placed", () => {
    const scene = createScene();
    const internals = getInternals(scene);

    placeAllShapes(scene);
    expect(getMockFn(mockAudio.playWin)).not.toHaveBeenCalled();

    advanceRound(scene);

    expect(internals.roundIndex).toBe(1);
    expect(internals.shapes).toHaveLength(3);
    for (const shape of internals.shapes) {
      expect(internals.playthrough[1]).toContain(shape.type);
    }
  });

  it("uses unique shapes across the session rounds", () => {
    const scene = createScene();
    const internals = getInternals(scene);

    const roundZero = [...internals.playthrough[0]];
    placeAllShapes(scene);
    advanceRound(scene);

    const roundOne = [...internals.playthrough[1]];
    expect(new Set([...roundZero, ...roundOne]).size).toBe(6);
  });

  it("fills and pops the progress dot when a round completes", () => {
    const scene = createScene();
    const dots = getMockFn(scene.add.circle).mock.results.map((r) => r.value as MockGameObject);

    placeAllShapes(scene);

    expect(getMockFn(dots[0].setAlpha)).toHaveBeenCalledWith(1);
    const popTween = getMockFn(scene.tweens.add).mock.calls.find(
      (call) => call[0]?.targets === dots[0],
    );
    expect(popTween).toBeDefined();
    if (!popTween) return;
    expect(popTween[0].scaleX).toBe(DOT_POP_SCALE);
    expect(popTween[0].scaleY).toBe(DOT_POP_SCALE);
    expect(popTween[0].ease).toBe("Back.out");
    expect(popTween[0].yoyo).toBe(true);
  });

  it("does not win before the final round", () => {
    const scene = createScene();

    placeAllShapes(scene);
    advanceRound(scene);
    placeAllShapes(scene);
    advanceRound(scene);
    placeAllShapes(scene);

    expect(getMockFn(mockAudio.playWin)).toHaveBeenCalledTimes(1);
  });

  it("plays win, awards sticker, and schedules Hub return on either slide (AC-6)", () => {
    for (const { slide, seed } of SLIDE_CASES) {
      localStorage.clear();
      vi.clearAllMocks();
      getAdaptiveBandShiftMock.mockReturnValue(0);
      const scene = new ShapeSorterScene(mulberry32(seed));
      scene.create();

      expect(generatePlaythroughMock).toHaveBeenCalledTimes(1);
      expect(generatePlaythroughMock.mock.calls[0][3]).toBe(slide);
      const internals = getInternals(scene);
      expect(internals.playthrough).toHaveLength(3);
      for (const round of internals.playthrough) {
        expect(round).toHaveLength(3);
      }
      expect(internals.shapes).toHaveLength(3);
      expect(new Set(internals.playthrough.flat()).size).toBe(9);

      completeSession(scene);

      expect(getMockFn(mockAudio.playWin)).toHaveBeenCalledTimes(1);
      expect(getMockFn(mockAudio.playSticker)).toHaveBeenCalled();
      expect(hasSticker("shape-sorter")).toBe(true);

      const autoReturnCall = getMockFn(scene.time.delayedCall).mock.calls.find(
        (call) => call[0] === AUTO_RETURN_DELAY,
      );
      expect(autoReturnCall).toBeDefined();
    }
  });

  it("destroys the previous round's objects when advancing", () => {
    const scene = createScene();
    const internals = getInternals(scene);
    const roundZeroShapes = internals.shapes.map((s) => s.container);
    const roundZeroZones = internals.slots.map((s) => s.zone);

    placeAllShapes(scene);
    advanceRound(scene);

    for (const obj of roundZeroShapes) {
      expect(getMockFn(obj.destroy)).toHaveBeenCalled();
    }
    for (const zone of roundZeroZones) {
      expect(getMockFn(zone.destroy)).toHaveBeenCalled();
    }
  });

  it("fills fresh progress dots on relaunch (no stale destroyed dots)", () => {
    const scene = createScene();
    completeSession(scene);

    // Relaunch: the progress-dot array must be reset, not accumulated.
    scene.create();
    const internals = getInternals(scene);
    expect(internals.progressDots).toHaveLength(3);

    // Two sessions drew 3 dots each; the fresh session owns the last three.
    const circleResults = getMockFn(scene.add.circle).mock.results.map(
      (r) => r.value as MockGameObject,
    );
    const freshDots = circleResults.slice(3);
    expect(freshDots).toHaveLength(3);
    expect(internals.progressDots[0]).toBe(freshDots[0]);

    // Completing round 1 must fill a fresh dot, never a destroyed one.
    placeAllShapes(scene);
    const popTween = getMockFn(scene.tweens.add).mock.calls.find(
      (call) => call[0]?.targets === internals.progressDots[0],
    );
    expect(popTween).toBeDefined();
    expect(popTween?.[0]?.targets).toBe(freshDots[0]);
  });

  describe("adaptive band wiring", () => {
    beforeEach(() => {
      getAdaptiveBandShiftMock.mockReturnValue(0);
    });

    it("samples the band shift once in create() and passes it to generatePlaythrough", () => {
      getAdaptiveBandShiftMock.mockReturnValue(1);
      createScene();
      expect(getAdaptiveBandShiftMock).toHaveBeenCalledTimes(1);
      expect(getAdaptiveBandShiftMock).toHaveBeenCalledWith("shape-sorter");
      expect(generatePlaythroughMock).toHaveBeenCalledTimes(1);
      expect(generatePlaythroughMock).toHaveBeenCalledWith(
        3,
        1,
        expect.any(Function),
        expect.any(String),
      );
    });

    it("requests the classic pool when the facade returns 0", () => {
      createScene();
      expect(generatePlaythroughMock).toHaveBeenCalledWith(
        3,
        0,
        expect.any(Function),
        expect.any(String),
      );
    });

    it("keeps three progress dots on every band", () => {
      getAdaptiveBandShiftMock.mockReturnValue(1);
      const scene = createScene();
      const dots = getMockFn(scene.add.circle).mock.results.map((r) => r.value as MockGameObject);
      expect(dots).toHaveLength(3);
    });
  });
});
