import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY } from "../../components/WatchMeDemo";
import { correctAction, isSolved } from "../../game/fixItMachineLogic";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import { MOVE_ACTIONS } from "../../game/repeatMachineLogic";
import { DIRECTIONS } from "../../game/robotPathLogic";
import { tapePoint, trayPoint } from "../../scenes/fixItMachineView";
import { goPoint, palettePoint } from "../../scenes/robotPathView";
import type { GameId } from "../../types";
import { updateSettings } from "../../utils/storage";
import { stubMatchMedia } from "../helpers/matchMediaStub";
import { fireFirstHandler, type MockGameObject } from "../helpers/pressFeedback";
import { mulberry32 } from "../helpers/randomHelper";
import { getMockFn, mockAudio, mockSpeech } from "../helpers/sceneFlowHarness";

/**
 * Watch Me demo wiring for all 25 registry games: the twelve RM-24 scenes
 * plus the thirteen wave-two scenes wired in Phases 2–4 (shape-sorter,
 * animal-trace, story-order, number-order, word-builder, pattern-builder,
 * decode-it, memory-match, musical-memory, robot-path, fix-it-machine,
 * repeat-machine, pop-freeze). The coverage guard flipped to all 25 in
 * Phase 6 (P6.T1).
 *
 * One shared harness drives every scene class: silent mode is the real
 * `sfxEnabled` setting switched off, voiced mode is sound on with a settled
 * voice available, and the motion-allowed glide tween (the hand's move to a
 * target) is the observable that separates "the demo played" from not.
 */

type VoiceStatusForTest = "pending" | "available" | "unavailable";

const hoisted = vi.hoisted(() => {
  const voiceState = {
    status: "available" as VoiceStatusForTest,
    listeners: new Set<(status: VoiceStatusForTest) => void>(),
  };
  return {
    voiceState,
    getVoiceAvailability: vi.fn((): VoiceStatusForTest => voiceState.status),
    subscribeVoiceAvailability: vi.fn((listener: (status: VoiceStatusForTest) => void) => {
      voiceState.listeners.add(listener);
      return () => {
        voiceState.listeners.delete(listener);
      };
    }),
  };
});

/** Flips the mocked voice availability and notifies live subscribers only. */
function flipVoiceAvailability(status: VoiceStatusForTest): void {
  hoisted.voiceState.status = status;
  for (const listener of [...hoisted.voiceState.listeners]) {
    listener(status);
  }
}

vi.mock("../../audio/voiceAvailability", () => ({
  getVoiceAvailability: hoisted.getVoiceAvailability,
  subscribeVoiceAvailability: hoisted.subscribeVoiceAvailability,
}));

vi.mock("../../utils/fonts", async () => {
  const { mockEnsureGlyphFontLoaded } = await import("../helpers/sceneFlowHarness");
  return { ensureGlyphFontLoaded: mockEnsureGlyphFontLoaded };
});

vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

vi.mock("../../audio/AudioManager", async () => {
  const { mockAudio } = await import("../helpers/sceneFlowHarness");
  return { AudioManager: { getInstance: () => mockAudio } };
});

vi.mock("../../utils/speech", async () => {
  const { mockSpeech } = await import("../helpers/sceneFlowHarness");
  return mockSpeech;
});

vi.mock("../../components/SettingsPanel", async () => {
  const { MockSettingsPanel } = await import("../helpers/sceneFlowHarness");
  return { SettingsPanel: MockSettingsPanel };
});

vi.mock("../../components/PwaToast", async () => {
  const { MockPwaToast } = await import("../helpers/sceneFlowHarness");
  return { PwaToast: MockPwaToast };
});

vi.mock("../../utils/pwaBridge", async () => {
  const { mockBridge } = await import("../helpers/sceneFlowHarness");
  return { getPwaBridge: () => mockBridge };
});

vi.mock("../../scenes/sceneRegistry", async () => {
  const { mockEnsureSceneLoaded } = await import("../helpers/sceneFlowHarness");
  return { ensureSceneLoaded: mockEnsureSceneLoaded };
});

import { AddItUpScene } from "../../scenes/AddItUpScene";
import { AlphabetScene } from "../../scenes/AlphabetScene";
import { AnimalTraceScene } from "../../scenes/AnimalTraceScene";
import { BigSmallScene } from "../../scenes/BigSmallScene";
import { WATCH_ME_DEMO_GAME_IDS } from "../../scenes/ChoiceRoundScene";
import { ColorMatchScene } from "../../scenes/ColorMatchScene";
import { DecodeItScene } from "../../scenes/DecodeItScene";
import { FeelingsFacesScene } from "../../scenes/FeelingsFacesScene";
import { FirstSoundsScene } from "../../scenes/FirstSoundsScene";
import { FixItMachineScene } from "../../scenes/FixItMachineScene";
import { HowManyScene } from "../../scenes/HowManyScene";
import { MemoryMatchScene } from "../../scenes/MemoryMatchScene";
import { MoreLessScene } from "../../scenes/MoreLessScene";
import { MusicalMemoryScene } from "../../scenes/MusicalMemoryScene";
import { NumberOrderScene } from "../../scenes/NumberOrderScene";
import { OddOneOutScene } from "../../scenes/OddOneOutScene";
import { PatternBuilderScene } from "../../scenes/PatternBuilderScene";
import { PopFreezeScene } from "../../scenes/PopFreezeScene";
import { RepeatMachineScene } from "../../scenes/RepeatMachineScene";
import { RobotPathScene } from "../../scenes/RobotPathScene";
import { ShadowMatchScene } from "../../scenes/ShadowMatchScene";
import { ShapeSorterScene } from "../../scenes/ShapeSorterScene";
import { StoryOrderScene } from "../../scenes/StoryOrderScene";
import { TakeAwayScene } from "../../scenes/TakeAwayScene";
import { WordBuilderScene } from "../../scenes/WordBuilderScene";
import { WordMatchScene } from "../../scenes/WordMatchScene";

// biome-ignore lint/suspicious/noExplicitAny: test-only scene internals access
type AnyScene = Record<string, any>;

/** Scene classes accept an optional seeded rng (see each scene constructor). */
type SceneCtor = new (rng: () => number) => { create: () => void };

interface ChoiceCase {
  readonly id: GameId;
  readonly ctor: SceneCtor;
  /** FeelingsFaces' correctness check records taps, so its target is derived purely instead. */
  readonly feelings?: boolean;
}

const CHOICE_CASES: readonly ChoiceCase[] = [
  { id: "alphabet-match", ctor: AlphabetScene },
  { id: "word-match", ctor: WordMatchScene },
  { id: "how-many", ctor: HowManyScene },
  { id: "first-sounds", ctor: FirstSoundsScene },
  { id: "more-less", ctor: MoreLessScene },
  { id: "odd-one-out", ctor: OddOneOutScene },
  { id: "color-match", ctor: ColorMatchScene },
  { id: "add-it-up", ctor: AddItUpScene },
  { id: "take-away", ctor: TakeAwayScene },
  { id: "feelings-faces", ctor: FeelingsFacesScene, feelings: true },
  { id: "pattern-builder", ctor: PatternBuilderScene },
  { id: "decode-it", ctor: DecodeItScene },
];

/** The watch-again glyph sits in the top-right corner (1024 wide mock). */
const GLYPH_X = 960;
const GLYPH_Y = 64;

interface StartedScene {
  readonly raw: AnyScene;
  readonly delays: Array<{ ms: number; cb: () => void }>;
}

/** Internal (demo hand) glide tweens: the only tweens targeting the hand with a destination point. */
function handGlides(started: StartedScene): Array<{ x: number; y: number }> {
  const demo = started.raw.watchMeDemo as { hand: unknown } | null;
  if (!demo) return [];
  const calls = getMockFn(started.raw.tweens.add).mock.calls as Array<
    [{ targets?: unknown; x?: unknown; y?: unknown }]
  >;
  return calls
    .map((call) => call[0])
    .filter(
      (cfg) => cfg.targets === demo.hand && typeof cfg.x === "number" && typeof cfg.y === "number",
    )
    .map((cfg) => ({ x: cfg.x as number, y: cfg.y as number }));
}

/** The watch-again glyph image (the last hand-texture image) plus its creation point. */
function watchAgainGlyph(started: StartedScene): { obj: MockGameObject; x: number; y: number } {
  const image = getMockFn(started.raw.add.image);
  const glyphIndex = image.mock.calls
    .map((call, index) => ({ call, index }))
    .filter(({ call }) => call[2] === WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY)
    .at(-1);
  expect(glyphIndex, "expected a watch-again glyph image").toBeDefined();
  const index = glyphIndex?.index ?? -1;
  return {
    obj: image.mock.results[index].value as MockGameObject,
    x: image.mock.calls[index][0] as number,
    y: image.mock.calls[index][1] as number,
  };
}

/** Fires the glyph's own pointerdown (registered before press feedback). */
function tapGlyph(started: StartedScene): void {
  fireFirstHandler(watchAgainGlyph(started).obj, "pointerdown");
}

/** The correct choice index for the current round, derived without side effects. */
function correctChoiceIndex(started: StartedScene, feelings: boolean): number {
  const scene = started.raw;
  if (feelings) {
    return scene.choices.indexOf(scene.rounds[scene.roundIndex].emotion);
  }
  for (let i = 0; i < scene.choiceTargets.length; i++) {
    if (scene.isChoiceCorrect(i)) return i;
  }
  throw new Error("no correct choice found");
}

/** Fires the delay callbacks scheduled since `since` with the given duration. */
function fireDelays(started: StartedScene, since: number, ms: number): void {
  for (const entry of started.delays.slice(since)) {
    if (entry.ms === ms) entry.cb();
  }
}

/**
 * Drives the hand's tween chain (glide → press → travel → …) to completion by
 * firing each hand tween's `onComplete` in creation order. The mock never
 * fires these itself, so without this only the first waypoint is observable.
 */
function driveHandTweenChain(started: StartedScene): void {
  const demo = started.raw.watchMeDemo as { hand: unknown } | null;
  if (!demo) return;
  const fired = new Set<unknown>();
  for (let step = 0; step < 64; step++) {
    const calls = getMockFn(started.raw.tweens.add).mock.calls as Array<
      [{ targets?: unknown; onComplete?: unknown }]
    >;
    const next = calls
      .map((call) => call[0])
      .find(
        (cfg) =>
          cfg.targets === demo.hand && typeof cfg.onComplete === "function" && !fired.has(cfg),
      );
    if (!next) return;
    fired.add(next);
    (next.onComplete as () => void)();
  }
}

/** Fires every scene-level input handler for `event`, in registration order. */
function fireScenePointer(
  started: StartedScene,
  event: "pointerdown" | "pointerup",
  x: number,
  y: number,
): void {
  const handlers = [...(started.raw.sceneInputHandlers[event] ?? [])];
  for (const handler of handlers) {
    handler({ x, y });
  }
}

/** Shape Sorter's expected demo path: first unplaced shape → its matching slot. */
function expectedShapePath(started: StartedScene): Array<{ x: number; y: number }> {
  const shape = started.raw.shapes.find((candidate: { placed: boolean }) => !candidate.placed);
  const slot = started.raw.slots.find(
    (candidate: { type: unknown }) => candidate.type === shape.type,
  );
  return [
    { x: shape.container.x, y: shape.container.y },
    { x: slot.x, y: slot.y },
  ];
}

/** Animal Trace's expected demo path: the current pair's remaining waypoints. */
function remainingTracePoints(started: StartedScene): Array<{ x: number; y: number }> {
  const pair = started.raw.currentPair as {
    pathPoints: Array<{ x: number; y: number }>;
    progress: { currentPoint: number };
  };
  return pair.pathPoints
    .slice(pair.progress.currentPoint + 1)
    .map((point) => ({ x: point.x, y: point.y }));
}

/**
 * Story Order's expected demo path: the first slot not holding its solution
 * panel, from that panel's current position to the slot (row at y 264).
 */
function expectedStoryPath(started: StartedScene): Array<{ x: number; y: number }> {
  const scene = started.raw;
  const round = scene.rounds[scene.roundIndex] as { solution: string[] };
  const placed = scene.board.placedIds() as Array<string | null>;
  const slotIndex = round.solution.findIndex((key, index) => placed[index] !== key);
  const panel = scene.panels.find(
    (candidate: { key: string }) => candidate.key === round.solution[slotIndex],
  ) as { container: { x: number; y: number } };
  const slots = scene.rowPositions(round.solution.length, 200, 40) as number[];
  return [
    { x: panel.container.x, y: panel.container.y },
    { x: slots[slotIndex], y: 264 },
  ];
}

/**
 * Number Order's expected demo path: the first empty/wrong slot, from the
 * card holding that numeral at its current position to the slot (row at y 520).
 */
function expectedNumberPath(started: StartedScene): Array<{ x: number; y: number }> {
  const scene = started.raw;
  const round = scene.rounds[scene.roundIndex] as { solution: number[] };
  const placed = scene.board.placedIds() as Array<string | null>;
  const slotIndex = round.solution.findIndex((numeral, index) => placed[index] !== String(numeral));
  const card = scene.cards.find(
    (candidate: { numeral: number }) => candidate.numeral === round.solution[slotIndex],
  ) as { container: { x: number; y: number } };
  const slots = scene.computePositions(round.solution.length, scene.scale.width) as number[];
  return [
    { x: card.container.x, y: card.container.y },
    { x: slots[slotIndex], y: 520 },
  ];
}

/** Word Builder's expected next-letter tile (index + centre) for the current fill state. */
function expectedWordTile(started: StartedScene): {
  tileIndex: number;
  point: { x: number; y: number };
} {
  const scene = started.raw;
  const word = scene.words[scene.wordIndex] as { word: string };
  const expected = word.word[scene.filledSlots] as string;
  const tileIndex = scene.tileLetterValues.indexOf(expected) as number;
  const tile = scene.tileRects[tileIndex] as { x: number; y: number };
  return { tileIndex, point: { x: tile.x, y: tile.y } };
}

/** Memory Match's expected next card to flip (index + centre) for the live state. */
function expectedMemoryCard(started: StartedScene): {
  index: number;
  point: { x: number; y: number };
} {
  const scene = started.raw;
  const round = scene.rounds[scene.roundIndex] as { layout: string[] };
  let index: number;
  if (scene.firstPick !== null) {
    const face = round.layout[scene.firstPick] as string;
    index = round.layout.findIndex(
      (value, candidate) =>
        candidate !== scene.firstPick && !scene.matched[candidate] && value === face,
    );
  } else {
    index = (scene.matched as boolean[]).findIndex((matched) => !matched);
  }
  const rect = scene.cardRects[index] as { x: number; y: number };
  return { index, point: { x: rect.x, y: rect.y } };
}

/** Fires Musical Memory's captured playback delays so the sequence finishes and input unlocks. */
function finishMusicalPlayback(started: StartedScene): void {
  for (const entry of [...started.delays]) {
    entry.cb();
  }
}

/** Musical Memory's expected next frog (index + centre): the frog for `sequence[inputIndex]`. */
function expectedMusicalFrog(started: StartedScene): {
  frogIndex: number;
  point: { x: number; y: number };
} {
  const scene = started.raw;
  const frogIndex = scene.sequence[scene.inputIndex] as number;
  const frog = scene.frogs[frogIndex] as { x: number; y: number };
  return { frogIndex, point: { x: frog.x, y: frog.y } };
}

/** Robot Path's expected demo point for the live strip: next palette step, Go, or none when diverged. */
function expectedRobotPoint(started: StartedScene): { x: number; y: number } | null {
  const scene = started.raw;
  const round = scene.rounds[scene.roundIndex] as { solution: string[] };
  const commands = scene.commands as string[];
  if (commands.length > round.solution.length) return null;
  if (commands.some((direction, index) => direction !== round.solution[index])) return null;
  if (commands.length === round.solution.length) return { x: goPoint.x, y: goPoint.y };
  return palettePoint(round.solution[commands.length] as never);
}

/** Fix-It Machine's expected demo point: bug card, correct tool, or Go once solved. */
function expectedFixItPoint(started: StartedScene): { x: number; y: number } {
  const scene = started.raw;
  const round = scene.rounds[scene.roundIndex];
  if (isSolved(round, scene.tape)) return { x: 896, y: 664 };
  if (!scene.trayOpen) return tapePoint(round.bugIndex);
  return trayPoint((scene.trayActions as string[]).indexOf(correctAction(round)));
}

/** Repeat Machine's expected demo point: dealt move card, target-count card, or Go. */
function expectedRepeatPoint(started: StartedScene): { x: number; y: number } {
  const scene = started.raw;
  const round = scene.rounds[scene.roundIndex] as { action: string; target: number };
  if (scene.program.action === null) {
    const rect = scene.actionRects[MOVE_ACTIONS.indexOf(round.action as never)] as {
      x: number;
      y: number;
    };
    return { x: rect.x, y: rect.y };
  }
  if (scene.program.count === null) {
    const rect = scene.countRects[round.target - 2] as { x: number; y: number };
    return { x: rect.x, y: rect.y };
  }
  return { x: 912, y: 628 };
}

/** Pop Freeze's first poppable bubble (its data + centre); sleeping bubbles never qualify. */
function firstPoppable(started: StartedScene): {
  data: { obj: MockGameObject; config: { type: string; x: number; y: number } };
  point: { x: number; y: number };
} {
  const found = (
    started.raw.bubbles as Array<{
      obj: MockGameObject & { x: number; y: number };
      config: { type: string; x: number; y: number };
    }>
  ).find((bubble) => bubble.config.type === "poppable");
  expect(found, "expected a poppable bubble").toBeDefined();
  const bubble = found as {
    obj: MockGameObject & { x: number; y: number };
    config: { type: string; x: number; y: number };
  };
  // Mirrors the scene accessor: live physics position, spawn config fallback.
  return {
    data: bubble,
    point: {
      x: Number.isFinite(bubble.obj.x) ? bubble.obj.x : bubble.config.x,
      y: Number.isFinite(bubble.obj.y) ? bubble.obj.y : bubble.config.y,
    },
  };
}

/** Builds a scene, captures its delayed calls, and runs `create()` in the given mode. */
function startScene(ctor: SceneCtor, mode: "silent" | "voiced"): StartedScene {
  localStorage.clear();
  updateSettings({ sfxEnabled: mode === "voiced" });
  hoisted.voiceState.status = "available";
  hoisted.voiceState.listeners.clear();
  const raw = new ctor(mulberry32(20261210)) as unknown as AnyScene;
  const delays: StartedScene["delays"] = [];
  getMockFn(raw.time.delayedCall).mockImplementation((ms: number, cb: () => void) => {
    delays.push({ ms, cb });
    return { remove: vi.fn() };
  });
  raw.create();
  return { raw, delays };
}

beforeEach(() => {
  stubMatchMedia(false);
  vi.stubGlobal("screen", {
    orientation: {
      lock: vi.fn().mockResolvedValue(undefined),
      unlock: vi.fn(),
    },
  });
  mockSpeech.isSpeechSupported.mockImplementation(() => true);
  for (const fn of Object.values(mockAudio)) {
    fn.mockClear();
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("Watch Me demo wiring — choice-round scenes", () => {
  for (const choiceCase of CHOICE_CASES) {
    describe(choiceCase.id, () => {
      it("(a) autoplays the correct tap on the first round in silent mode", () => {
        const started = startScene(choiceCase.ctor, "silent");
        const correct = correctChoiceIndex(started, choiceCase.feelings === true);
        const card = started.raw.choiceTargets[correct] as { x: number; y: number };
        expect(handGlides(started)).toEqual([{ x: card.x, y: card.y }]);
        expect(started.raw.watchMeDemo.isPlaying).toBe(true);
      });

      it("(b)+(c) stays quiet in voiced mode, then the glyph replays the correct tap", () => {
        const started = startScene(choiceCase.ctor, "voiced");
        expect(handGlides(started)).toEqual([]);

        const glyph = watchAgainGlyph(started);
        expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

        tapGlyph(started);
        const correct = correctChoiceIndex(started, choiceCase.feelings === true);
        const card = started.raw.choiceTargets[correct] as { x: number; y: number };
        expect(handGlides(started)).toEqual([{ x: card.x, y: card.y }]);
      });

      it("(d)+(e) consumes a tap during playback without counting it, and never autoplays later rounds", () => {
        const started = startScene(choiceCase.ctor, "silent");
        const correct = correctChoiceIndex(started, choiceCase.feelings === true);
        const card = started.raw.choiceTargets[correct] as MockGameObject;
        const correctSounds = mockAudio.playCorrect.mock.calls.length;
        const incorrectSounds = mockAudio.playIncorrect.mock.calls.length;
        const delaysBefore = started.delays.length;

        // A tap on the correct card while the demo plays is the demo's tap.
        fireFirstHandler(card, "pointerdown");
        expect(started.raw.watchMeDemo.isPlaying).toBe(false);
        expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds);
        expect(mockAudio.playIncorrect.mock.calls.length).toBe(incorrectSounds);
        expect(started.raw.inputLocked).toBe(false);
        expect(started.raw.roundIndex).toBe(0);
        expect(started.delays.slice(delaysBefore).some((entry) => entry.ms === 700)).toBe(false);
        if (choiceCase.feelings) {
          // The consumed tap never reached the tap-counting correctness check.
          expect(started.raw.taps).toBe(0);
        }

        // The real answer counts, advances the round, and closes the gate.
        fireFirstHandler(card, "pointerdown");
        expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds + 1);
        fireDelays(started, delaysBefore, 700);
        expect(started.raw.roundIndex).toBe(1);
        expect(handGlides(started)).toHaveLength(1);
      });
    });
  }
});

describe("Watch Me demo wiring — drag scenes", () => {
  it("shadow-match: (a) autoplays a press on the first unmatched object in silent mode", () => {
    const started = startScene(ShadowMatchScene, "silent");
    const first = started.raw.objectData[0] as { container: { x: number; y: number } };
    expect(handGlides(started)).toEqual([{ x: first.container.x, y: first.container.y }]);
  });

  it("shadow-match: (b)+(c) voiced mode waits for the glyph, which presses the first unmatched object", () => {
    const started = startScene(ShadowMatchScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    tapGlyph(started);
    const first = started.raw.objectData[0] as { container: { x: number; y: number } };
    expect(handGlides(started)).toEqual([{ x: first.container.x, y: first.container.y }]);
  });

  it("shadow-match: (d) a drop during playback is consumed, never counted", () => {
    const started = startScene(ShadowMatchScene, "silent");
    const data = started.raw.objectData[0];
    const slotIndex = started.raw.shadowSlots.findIndex(
      (slot: { type: unknown }) => slot.type === data.type,
    );
    const correctSounds = mockAudio.playCorrect.mock.calls.length;

    started.raw.handleBoardDrop(data, slotIndex);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.matchedCount).toBe(0);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds);
  });

  it("shadow-match: (e) after the first answer the gate stays closed when voice settles unavailable", () => {
    const started = startScene(ShadowMatchScene, "voiced");
    const data = started.raw.objectData[0];
    const slotIndex = started.raw.shadowSlots.findIndex(
      (slot: { type: unknown }) => slot.type === data.type,
    );
    started.raw.handleBoardDrop(data, slotIndex);
    expect(started.raw.matchedCount).toBe(1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    // The complementary glyph still demonstrates the next unmatched object.
    tapGlyph(started);
    const next = started.raw.objectData[1] as { container: { x: number; y: number } };
    expect(handGlides(started)).toEqual([{ x: next.container.x, y: next.container.y }]);
  });

  it("big-small: (a) autoplays a press on the first unsorted toy in silent mode", () => {
    const started = startScene(BigSmallScene, "silent");
    const first = started.raw.toyData[0] as { container: { x: number; y: number } };
    expect(handGlides(started)).toEqual([{ x: first.container.x, y: first.container.y }]);
  });

  it("big-small: (b)+(c) voiced mode waits for the glyph, which presses the first unsorted toy", () => {
    const started = startScene(BigSmallScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    tapGlyph(started);
    const first = started.raw.toyData[0] as { container: { x: number; y: number } };
    expect(handGlides(started)).toEqual([{ x: first.container.x, y: first.container.y }]);
  });

  it("big-small: (d) a drop during playback is consumed, never counted", () => {
    const started = startScene(BigSmallScene, "silent");
    const data = started.raw.toyData[0];
    const slotIndex = started.raw.boxSlots.findIndex(
      (slot: { scaleCategory: unknown }) => slot.scaleCategory === data.scaleCategory,
    );
    const correctSounds = mockAudio.playCorrect.mock.calls.length;

    started.raw.handleBoardDrop(data, slotIndex);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.sortedCount).toBe(0);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds);
  });

  it("big-small: (e) after the first answer the gate stays closed when voice settles unavailable", () => {
    const started = startScene(BigSmallScene, "voiced");
    const data = started.raw.toyData[0];
    const slotIndex = started.raw.boxSlots.findIndex(
      (slot: { scaleCategory: unknown }) => slot.scaleCategory === data.scaleCategory,
    );
    started.raw.handleBoardDrop(data, slotIndex);
    expect(started.raw.sortedCount).toBe(1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    tapGlyph(started);
    const next = started.raw.toyData[1] as { container: { x: number; y: number } };
    expect(handGlides(started)).toEqual([{ x: next.container.x, y: next.container.y }]);
  });

  it("shape-sorter: (a) autoplays the drag path to the matching slot in silent mode", () => {
    const started = startScene(ShapeSorterScene, "silent");
    const expected = expectedShapePath(started);
    expect(started.raw.getWatchMeDemoPath()).toEqual(expected);
    expect(handGlides(started)).toEqual([expected[0]]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
  });

  it("shape-sorter: (b)+(c) voiced mode waits for the glyph, which replays the drag path", () => {
    const started = startScene(ShapeSorterScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    const expected = expectedShapePath(started);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });

  it("shape-sorter: (d) a drop during playback is consumed, never counted", () => {
    const started = startScene(ShapeSorterScene, "silent");
    const data = started.raw.shapes[0];
    const slotIndex = started.raw.slots.findIndex(
      (slot: { type: unknown }) => slot.type === data.type,
    );
    const correctSounds = mockAudio.playCorrect.mock.calls.length;

    started.raw.handleBoardDrop(data, slotIndex);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(data.placed).toBe(false);
    expect(started.raw.shapes.every((shape: { placed: boolean }) => !shape.placed)).toBe(true);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds);
  });

  it("shape-sorter: (e) after the first answer the gate stays closed when voice settles unavailable", () => {
    const started = startScene(ShapeSorterScene, "voiced");
    const data = started.raw.shapes[0];
    const slotIndex = started.raw.slots.findIndex(
      (slot: { type: unknown }) => slot.type === data.type,
    );
    const correctSounds = mockAudio.playCorrect.mock.calls.length;
    started.raw.handleBoardDrop(data, slotIndex);
    expect(data.placed).toBe(true);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds + 1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    // The glyph still demonstrates the drag for the next unplaced shape.
    const expected = expectedShapePath(started);
    expect(started.raw.getWatchMeDemoPath()).toEqual(expected);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);
    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });

  it("shape-sorter: the demo path is null once every shape is placed", () => {
    const started = startScene(ShapeSorterScene, "voiced");
    for (const data of [...started.raw.shapes]) {
      const slotIndex = started.raw.slots.findIndex(
        (slot: { type: unknown }) => slot.type === data.type,
      );
      started.raw.handleBoardDrop(data, slotIndex);
    }
    expect(started.raw.getWatchMeDemoPath()).toBeNull();
  });

  it("animal-trace: (a) autoplays the remaining trace path in silent mode", () => {
    const started = startScene(AnimalTraceScene, "silent");
    const expected = remainingTracePoints(started);
    expect(expected.length).toBeGreaterThan(1);
    expect(started.raw.getWatchMeDemoPath()).toEqual(expected);
    expect(handGlides(started)).toEqual([expected[0]]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
  });

  it("animal-trace: (b)+(c) voiced mode waits for the glyph, which replays the remaining trace", () => {
    const started = startScene(AnimalTraceScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    const expected = remainingTracePoints(started);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });

  it("animal-trace: (d) a tap during playback is consumed with no trace progress", () => {
    const started = startScene(AnimalTraceScene, "silent");
    const points = started.raw.currentPair.pathPoints as Array<{ x: number; y: number }>;
    const next = points[1];
    const correctSounds = mockAudio.playCorrect.mock.calls.length;

    fireScenePointer(started, "pointerdown", next.x, next.y);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.currentPair.progress.currentPoint).toBe(0);
    expect(started.raw.completedPaths).toBe(0);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds);

    // The consumed press must not trace on its release either.
    fireScenePointer(started, "pointerup", next.x, next.y);
    expect(started.raw.currentPair.progress.currentPoint).toBe(0);

    // The next real press traces normally.
    fireScenePointer(started, "pointerdown", next.x, next.y);
    expect(started.raw.currentPair.progress.currentPoint).toBe(1);
  });

  it("animal-trace: (e) only an advancing trace closes the autoplay gate", () => {
    const started = startScene(AnimalTraceScene, "voiced");
    const points = started.raw.currentPair.pathPoints as Array<{ x: number; y: number }>;

    // A press that misses the next ring is not an answer and keeps the gate open.
    fireScenePointer(started, "pointerdown", points[0].x, points[0].y);
    expect(started.raw.currentPair.progress.currentPoint).toBe(0);

    fireScenePointer(started, "pointerdown", points[1].x, points[1].y);
    expect(started.raw.currentPair.progress.currentPoint).toBe(1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    // The glyph demonstrates only the remaining tail, never the full path.
    const expected = remainingTracePoints(started);
    expect(started.raw.getWatchMeDemoPath()).toEqual(expected);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);
    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });

  it("story-order: (a) autoplays the next-step drag path in silent mode", () => {
    const started = startScene(StoryOrderScene, "silent");
    const expected = expectedStoryPath(started);
    expect(started.raw.watchMeDemoPath()).toEqual(expected);
    expect(handGlides(started)).toEqual([expected[0]]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
  });

  it("story-order: (b)+(c) voiced mode waits for the glyph, which replays the drag path", () => {
    const started = startScene(StoryOrderScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    const expected = expectedStoryPath(started);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });

  it("story-order: (d) a validation during playback is consumed, never counted", () => {
    const started = startScene(StoryOrderScene, "silent");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: string[] };
    const correctSounds = mockAudio.playCorrect.mock.calls.length;
    const delaysBefore = started.delays.length;

    started.raw.validateStrip([...round.solution]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.roundIndex).toBe(0);
    expect(started.raw.inputLocked).toBe(false);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds);
    expect(started.delays.slice(delaysBefore).some((entry) => entry.ms === 700)).toBe(false);
  });

  it("story-order: (e) after the first answer the gate stays closed when voice settles unavailable", () => {
    const started = startScene(StoryOrderScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: string[] };
    const correctSounds = mockAudio.playCorrect.mock.calls.length;
    const delaysBefore = started.delays.length;

    started.raw.validateStrip([...round.solution]);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds + 1);
    fireDelays(started, delaysBefore, 700);
    expect(started.raw.roundIndex).toBe(1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    // The glyph still demonstrates the next-step drag for the new round.
    const expected = expectedStoryPath(started);
    expect(started.raw.watchMeDemoPath()).toEqual(expected);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);
    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });

  it("number-order: (a) autoplays the next-step drag path in silent mode", () => {
    const started = startScene(NumberOrderScene, "silent");
    const expected = expectedNumberPath(started);
    expect(started.raw.watchMeDemoPath()).toEqual(expected);
    expect(handGlides(started)).toEqual([expected[0]]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
  });

  it("number-order: (b)+(c) voiced mode waits for the glyph, which replays the drag path", () => {
    const started = startScene(NumberOrderScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    const expected = expectedNumberPath(started);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);

    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });

  it("number-order: (d) a validation during playback is consumed, never counted", () => {
    const started = startScene(NumberOrderScene, "silent");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: number[] };
    const correctSounds = mockAudio.playCorrect.mock.calls.length;
    const delaysBefore = started.delays.length;

    started.raw.validateBoard(round.solution.map((numeral) => String(numeral)));
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.roundIndex).toBe(0);
    expect(started.raw.inputLocked).toBe(false);
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds);
    expect(started.delays.slice(delaysBefore).some((entry) => entry.ms === 700)).toBe(false);
  });

  it("number-order: (e) after the first answer the gate stays closed when voice settles unavailable", () => {
    const started = startScene(NumberOrderScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: number[] };
    const correctSounds = mockAudio.playCorrect.mock.calls.length;
    const delaysBefore = started.delays.length;

    started.raw.validateBoard(round.solution.map((numeral) => String(numeral)));
    expect(mockAudio.playCorrect.mock.calls.length).toBe(correctSounds + 1);
    fireDelays(started, delaysBefore, 700);
    expect(started.raw.roundIndex).toBe(1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    // The glyph still demonstrates the next-step drag for the new round.
    const expected = expectedNumberPath(started);
    expect(started.raw.watchMeDemoPath()).toEqual(expected);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected[0]]);
    driveHandTweenChain(started);
    expect(handGlides(started)).toEqual(expected);
  });
});

describe("Watch Me demo wiring — standalone scene (Word Builder)", () => {
  it("word-builder: (a) autoplays a tap on the next-letter tile in silent mode", () => {
    const started = startScene(WordBuilderScene, "silent");
    const expected = expectedWordTile(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected.point);
    expect(handGlides(started)).toEqual([expected.point]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);
  });

  it("word-builder: (b)+(c) voiced mode waits for the glyph, which presses the next-letter tile", () => {
    const started = startScene(WordBuilderScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    const expected = expectedWordTile(started);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected.point]);
  });

  it("word-builder: (d) a tile tap during playback is consumed, never counted", () => {
    const started = startScene(WordBuilderScene, "silent");
    const expected = expectedWordTile(started);
    const tile = started.raw.tileRects[expected.tileIndex] as MockGameObject;
    const popSounds = mockAudio.playPop.mock.calls.length;
    const delaysBefore = started.delays.length;

    fireFirstHandler(tile, "pointerdown");
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.filledSlots).toBe(0);
    expect(mockAudio.playPop.mock.calls.length).toBe(popSounds);
    expect(started.raw.inputLocked).toBe(false);
    expect(started.delays.slice(delaysBefore).some((entry) => entry.ms === 1200)).toBe(false);
  });

  it("word-builder: (e) after the first answer the gate stays closed when voice settles unavailable", () => {
    const started = startScene(WordBuilderScene, "voiced");
    const first = expectedWordTile(started);
    const tile = started.raw.tileRects[first.tileIndex] as MockGameObject;
    const popSounds = mockAudio.playPop.mock.calls.length;

    fireFirstHandler(tile, "pointerdown");
    expect(started.raw.filledSlots).toBe(1);
    expect(mockAudio.playPop.mock.calls.length).toBe(popSounds + 1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    // The glyph still demonstrates the following letter's tile.
    const expected = expectedWordTile(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected.point);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected.point]);
  });
});

describe("Watch Me demo wiring — standalone scene (Memory Match)", () => {
  it("memory-match: (a) autoplays a flip of the first unmatched card in silent mode", () => {
    const started = startScene(MemoryMatchScene, "silent");
    const expected = expectedMemoryCard(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected.point);
    expect(handGlides(started)).toEqual([expected.point]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);
  });

  it("memory-match: (b)+(c) voiced mode waits for the glyph, which flips the first unmatched card", () => {
    const started = startScene(MemoryMatchScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    const expected = expectedMemoryCard(started);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected.point]);
  });

  it("memory-match: (d) a card tap during playback is consumed, never counted", () => {
    const started = startScene(MemoryMatchScene, "silent");
    const expected = expectedMemoryCard(started);
    const rect = started.raw.cardRects[expected.index] as MockGameObject;

    fireFirstHandler(rect, "pointerdown");
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.firstPick).toBeNull();
    expect(started.raw.revealed[expected.index]).toBe(false);
  });

  it("memory-match: (e) after the first flip the gate stays closed, and the glyph targets the twin", () => {
    const started = startScene(MemoryMatchScene, "voiced");
    const first = expectedMemoryCard(started);
    fireFirstHandler(started.raw.cardRects[first.index] as MockGameObject, "pointerdown");
    expect(started.raw.firstPick).toBe(first.index);
    expect(started.raw.revealed[first.index]).toBe(true);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    const twin = expectedMemoryCard(started);
    expect(twin.index).not.toBe(first.index);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(twin.point);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([twin.point]);
  });
});

describe("Watch Me demo wiring — standalone scene (Musical Memory)", () => {
  it("musical-memory: (a) after playback, silent mode autoplays the next frog — visually only", () => {
    const started = startScene(MusicalMemoryScene, "silent");
    finishMusicalPlayback(started);
    const expected = expectedMusicalFrog(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected.point);
    expect(handGlides(started)).toEqual([expected.point]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);

    // The demo presses nothing: finishing its hand tween chain advances no input.
    driveHandTweenChain(started);
    expect(started.raw.inputIndex).toBe(0);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
  });

  it("musical-memory: (b)+(c) voiced mode waits for the glyph after playback, which presses the next frog", () => {
    const started = startScene(MusicalMemoryScene, "voiced");
    finishMusicalPlayback(started);
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    const expected = expectedMusicalFrog(started);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected.point]);
    expect(started.raw.inputIndex).toBe(0);
  });

  it("musical-memory: (d) a frog tap during playback is consumed, never counted as input", () => {
    const started = startScene(MusicalMemoryScene, "silent");
    finishMusicalPlayback(started);
    const expected = expectedMusicalFrog(started);
    const frog = started.raw.frogs[expected.frogIndex] as MockGameObject;

    fireFirstHandler(frog, "pointerdown");
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.inputIndex).toBe(0);
  });

  it("musical-memory: (e) after the first real tap the gate stays closed, and the glyph targets the next frog", () => {
    const started = startScene(MusicalMemoryScene, "voiced");
    finishMusicalPlayback(started);
    const first = expectedMusicalFrog(started);
    fireFirstHandler(started.raw.frogs[first.frogIndex] as MockGameObject, "pointerdown");
    expect(started.raw.inputIndex).toBe(1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    const expected = expectedMusicalFrog(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected.point);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected.point]);
    expect(started.raw.inputIndex).toBe(1);
  });
});

describe("Watch Me demo wiring — custom-handler scene (Robot Path)", () => {
  it("robot-path: (a) autoplays the next solution step's palette arrow in silent mode", () => {
    const started = startScene(RobotPathScene, "silent");
    const expected = expectedRobotPoint(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected);
    expect(handGlides(started)).toEqual([expected]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);
  });

  it("robot-path: (b)+(c) voiced mode waits for the glyph, which presses the next palette arrow", () => {
    const started = startScene(RobotPathScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    tapGlyph(started);
    expect(handGlides(started)).toEqual([expectedRobotPoint(started)]);
  });

  it("robot-path: (d) a placement during playback is consumed, never counted", () => {
    const started = startScene(RobotPathScene, "silent");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: string[] };

    started.raw.place(round.solution[0]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.commands).toEqual([]);
  });

  it("robot-path: (e) after the first placement the gate stays closed, and the glyph targets the next step", () => {
    const started = startScene(RobotPathScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: string[] };
    started.raw.place(round.solution[0]);
    expect(started.raw.commands).toHaveLength(1);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    const expected = expectedRobotPoint(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected]);
  });

  it("robot-path: a diverged strip suppresses the demo target entirely", () => {
    const started = startScene(RobotPathScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: string[] };
    // canPlace refuses steps off the board, so pick a wrong first arrow the
    // board actually accepts.
    let diverged = false;
    for (const direction of DIRECTIONS) {
      if (direction === round.solution[0]) continue;
      started.raw.place(direction);
      if ((started.raw.commands as string[]).length === 1) {
        diverged = true;
        break;
      }
    }
    expect(diverged).toBe(true);
    expect(started.raw.commands[0]).not.toBe(round.solution[0]);

    expect(started.raw.watchMeDemoTargetPoint()).toBeNull();
    tapGlyph(started);
    expect(handGlides(started)).toEqual([]);
  });

  it("robot-path: a complete strip targets Go", () => {
    const started = startScene(RobotPathScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex] as { solution: string[] };
    for (const direction of round.solution) {
      started.raw.place(direction);
    }

    expect(started.raw.watchMeDemoTargetPoint()).toEqual({ x: goPoint.x, y: goPoint.y });
    tapGlyph(started);
    expect(handGlides(started)).toEqual([{ x: goPoint.x, y: goPoint.y }]);
  });
});

describe("Watch Me demo wiring — custom-handler scene (Fix-It Machine)", () => {
  it("fix-it-machine: (a) autoplays a tap on the bug card in silent mode", () => {
    const started = startScene(FixItMachineScene, "silent");
    const expected = expectedFixItPoint(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected);
    expect(handGlides(started)).toEqual([expected]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);
  });

  it("fix-it-machine: (b)+(c) voiced mode waits for the glyph, which taps the bug card", () => {
    const started = startScene(FixItMachineScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    tapGlyph(started);
    expect(handGlides(started)).toEqual([expectedFixItPoint(started)]);
  });

  it("fix-it-machine: (d) a bug-card tap during playback is consumed, never counted", () => {
    const started = startScene(FixItMachineScene, "silent");
    const round = started.raw.rounds[started.raw.roundIndex] as { bugIndex: number };

    started.raw.tapCard(round.bugIndex);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.trayOpen).toBe(false);
  });

  it("fix-it-machine: (e) after opening the tray the gate stays closed, and the glyph targets the correct tool", () => {
    const started = startScene(FixItMachineScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex] as { bugIndex: number };
    started.raw.tapCard(round.bugIndex);
    expect(started.raw.trayOpen).toBe(true);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    const expected = expectedFixItPoint(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected]);
  });

  it("fix-it-machine: a solved tape targets Go", () => {
    const started = startScene(FixItMachineScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex];
    started.raw.tapCard(round.bugIndex);
    const correctIndex = (started.raw.trayActions as string[]).indexOf(correctAction(round));
    started.raw.tapCandidate(correctIndex);
    expect(isSolved(round, started.raw.tape)).toBe(true);

    expect(started.raw.watchMeDemoTargetPoint()).toEqual({ x: 896, y: 664 });
    tapGlyph(started);
    expect(handGlides(started)).toEqual([{ x: 896, y: 664 }]);
  });
});

describe("Watch Me demo wiring — custom-handler scene (Repeat Machine)", () => {
  it("repeat-machine: (a) autoplays a tap on the dealt move card in silent mode", () => {
    const started = startScene(RepeatMachineScene, "silent");
    const expected = expectedRepeatPoint(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected);
    expect(handGlides(started)).toEqual([expected]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);
  });

  it("repeat-machine: (b)+(c) voiced mode waits for the glyph, which taps the dealt move card", () => {
    const started = startScene(RepeatMachineScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    tapGlyph(started);
    expect(handGlides(started)).toEqual([expectedRepeatPoint(started)]);
  });

  it("repeat-machine: (d) a move tap during playback is consumed, never counted", () => {
    const started = startScene(RepeatMachineScene, "silent");
    const round = started.raw.rounds[started.raw.roundIndex] as { action: string };
    const dealtIndex = MOVE_ACTIONS.indexOf(round.action as never);

    started.raw.tapAction(dealtIndex);
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.program.action).toBeNull();
  });

  it("repeat-machine: (e) after the first authoring tap the gate stays closed, and the glyph walks action → count → Go", () => {
    const started = startScene(RepeatMachineScene, "voiced");
    const round = started.raw.rounds[started.raw.roundIndex] as { action: string; target: number };
    started.raw.tapAction(MOVE_ACTIONS.indexOf(round.action as never));
    expect(started.raw.program.action).not.toBeNull();

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    const countPoint = expectedRepeatPoint(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(countPoint);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([countPoint]);
    // Finish the glyph demo's hand chain so the next real tap is not consumed as its tap.
    driveHandTweenChain(started);

    started.raw.tapCount(round.target);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual({ x: 912, y: 628 });
    tapGlyph(started);
    expect(handGlides(started)).toEqual([countPoint, { x: 912, y: 628 }]);
  });
});

describe("Watch Me demo wiring — standalone scene (Pop Freeze)", () => {
  it("pop-freeze: (a) autoplays a tap on the first poppable bubble in silent mode", () => {
    const started = startScene(PopFreezeScene, "silent");
    const expected = firstPoppable(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected.point);
    expect(handGlides(started)).toEqual([expected.point]);
    expect(started.raw.watchMeDemo.isPlaying).toBe(true);
  });

  it("pop-freeze: (b)+(c) voiced mode waits for the glyph, which taps the first poppable bubble", () => {
    const started = startScene(PopFreezeScene, "voiced");
    expect(handGlides(started)).toEqual([]);
    const glyph = watchAgainGlyph(started);
    expect({ x: glyph.x, y: glyph.y }).toEqual({ x: GLYPH_X, y: GLYPH_Y });

    tapGlyph(started);
    expect(handGlides(started)).toEqual([firstPoppable(started).point]);
  });

  it("pop-freeze: (d) a bubble tap during playback is consumed, never counted", () => {
    const started = startScene(PopFreezeScene, "silent");
    const expected = firstPoppable(started);
    const bubblesBefore = (started.raw.bubbles as unknown[]).length;

    fireFirstHandler(expected.data.obj, "pointerdown");
    expect(started.raw.watchMeDemo.isPlaying).toBe(false);
    expect(started.raw.bubbles).toContain(expected.data);
    expect(started.raw.bubbles).toHaveLength(bubblesBefore);
  });

  it("pop-freeze: (e) after the first real pop the gate stays closed, and the glyph targets the next poppable", () => {
    const started = startScene(PopFreezeScene, "voiced");
    const popped = firstPoppable(started);
    fireFirstHandler(popped.data.obj, "pointerdown");
    expect(started.raw.bubbles).not.toContain(popped.data);

    flipVoiceAvailability("unavailable");
    expect(handGlides(started)).toEqual([]);

    const expected = firstPoppable(started);
    expect(started.raw.watchMeDemoTargetPoint()).toEqual(expected.point);
    tapGlyph(started);
    expect(handGlides(started)).toEqual([expected.point]);
  });
});

describe("Watch Me demo coverage guard", () => {
  /**
   * All 25 registry games (the twelve RM-24 ids plus the thirteen wave-two
   * scenes from Phases 2–4), asserted against the exported contract.
   */
  const EXPECTED_WIRED: readonly GameId[] = [
    "shadow-match",
    "big-small",
    "alphabet-match",
    "word-match",
    "how-many",
    "first-sounds",
    "more-less",
    "odd-one-out",
    "color-match",
    "add-it-up",
    "take-away",
    "feelings-faces",
    "shape-sorter",
    "animal-trace",
    "story-order",
    "number-order",
    "word-builder",
    "pattern-builder",
    "decode-it",
    "memory-match",
    "musical-memory",
    "robot-path",
    "fix-it-machine",
    "repeat-machine",
    "pop-freeze",
  ];

  /**
   * Every game id exercised by the behavioural tables above: the choice
   * cases (including pattern-builder/decode-it) plus the drag, standalone,
   * and custom-handler scene tables.
   */
  const behaviouralIds = [
    ...CHOICE_CASES.map((choiceCase) => choiceCase.id),
    "shadow-match",
    "big-small",
    "shape-sorter",
    "animal-trace",
    "story-order",
    "number-order",
    "word-builder",
    "memory-match",
    "musical-memory",
    "robot-path",
    "fix-it-machine",
    "repeat-machine",
    "pop-freeze",
  ] as GameId[];

  /** The ids the behavioural tables prove demo-wired. */
  function wiredGameIds(): Set<GameId> {
    return new Set(behaviouralIds);
  }

  /** Registry ids with no demo wiring; empty now that every game is wired. */
  function noGlyphGameIds(): GameId[] {
    const exported = new Set<GameId>(WATCH_ME_DEMO_GAME_IDS);
    return GAME_REGISTRY.map((game) => game.gameId).filter((id) => !exported.has(id));
  }

  it("the exported wired set is exactly all 25 registry games, proven behaviourally", () => {
    const registryIds = new Set(GAME_REGISTRY.map((game) => game.gameId));
    expect(registryIds.size).toBe(EXPECTED_WIRED.length);
    // Three-way equality: behaviour, expectation, and the exported contract
    // can never drift from one another again.
    expect(wiredGameIds()).toEqual(new Set(EXPECTED_WIRED));
    expect(new Set(EXPECTED_WIRED)).toEqual(new Set(WATCH_ME_DEMO_GAME_IDS));
    expect(wiredGameIds()).toEqual(new Set(WATCH_ME_DEMO_GAME_IDS));
    expect(new Set(WATCH_ME_DEMO_GAME_IDS)).toEqual(registryIds);
    expect(WATCH_ME_DEMO_GAME_IDS).toHaveLength(EXPECTED_WIRED.length);
    expect(new Set(WATCH_ME_DEMO_GAME_IDS).size).toBe(WATCH_ME_DEMO_GAME_IDS.length);
    // Every registry game wires the glyph now: no out-of-scope remainder.
    expect(noGlyphGameIds()).toEqual([]);
  });
});
