import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { promptFor as promptForColor } from "../../game/colorMatchLogic";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import { promptFor as promptForOdd } from "../../game/oddOneOutLogic";
import type { GameId } from "../../types";
import { updateSettings } from "../../utils/storage";
import { stubMatchMedia } from "../helpers/matchMediaStub";
import { fireFirstHandler, type MockGameObject } from "../helpers/pressFeedback";
import { mulberry32 } from "../helpers/randomHelper";
import { getMockFn, mockAudio, mockSpeech } from "../helpers/sceneFlowHarness";

/**
 * Caption fallback across every interactive scene (Phase 5): when voice is
 * unavailable (SFX off here, mirroring the Watch Me harness's silent mode)
 * each scene's narrator-driven guidance appears as written text; when voiced
 * (SFX on with a settled test voice) nothing is captioned. Per-round prompt
 * scenes paint the exact string their round speaks; static-rule scenes
 * already write their rule on screen, so their caption state is the
 * narrator's `isCaptioning` beside that always-visible line. Musical Memory
 * has no spoken text at all, so it is the recorded N/A. One shared harness
 * (the Watch Me demo harness pattern) drives every scene class.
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

interface StartedScene {
  readonly raw: AnyScene;
  readonly delays: Array<{ ms: number; cb: () => void }>;
}

/** The single settled test voice installed for voiced mode. */
const TEST_VOICE = { voiceURI: "test-voice", lang: "en-US", name: "Test" };

/** Installs the speechSynthesis stub for the mode about to be created. */
function stubVoices(voiced: boolean): void {
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => (voiced ? [TEST_VOICE] : []),
  });
}

/** Builds a scene, captures its delayed calls, and runs `create()` in the given mode. */
function startScene(ctor: SceneCtor, mode: "silent" | "voiced"): StartedScene {
  localStorage.clear();
  updateSettings({ sfxEnabled: mode === "voiced" });
  stubVoices(mode === "voiced");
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

/** Fires the delay callbacks scheduled since `since` with the given duration. */
function fireDelays(started: StartedScene, since: number, ms: number): void {
  for (const entry of started.delays.slice(since)) {
    if (entry.ms === ms) entry.cb();
  }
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

/**
 * Advances a choice-round scene one round the way a player does: a tap on
 * the correct card (consumed first by any playing demo) then the 700ms
 * next-round delay.
 */
function advanceChoiceRound(started: StartedScene, feelings = false): void {
  const correct = correctChoiceIndex(started, feelings);
  const card = started.raw.choiceTargets[correct] as MockGameObject;
  const since = started.delays.length;
  fireFirstHandler(card, "pointerdown");
  fireFirstHandler(card, "pointerdown");
  fireDelays(started, since, 700);
}

/**
 * The live caption string painted by the fallback (`captionText` on the base,
 * `caption` on Feelings Faces), or `undefined` when no live caption exists.
 */
function captionValue(raw: AnyScene): string | undefined {
  const obj = (raw.captionText ?? raw.caption) as
    | { args?: unknown[]; text?: unknown; destroy?: { mock: { calls: unknown[] } } }
    | undefined;
  if (!obj) return undefined;
  if ((obj.destroy?.mock.calls.length ?? 0) > 0) return undefined;
  const value = obj.args?.[2] ?? obj.text;
  return value === undefined ? undefined : String(value);
}

/** Every text string created for the scene whose object was never destroyed. */
function liveTextValues(raw: AnyScene): string[] {
  const textMock = getMockFn(raw.add.text) as unknown as {
    mock: {
      calls: unknown[][];
      results: Array<{ value?: { destroy?: { mock: { calls: unknown[] } } } }>;
    };
  };
  const values: string[] = [];
  textMock.mock.calls.forEach((call, index) => {
    const obj = textMock.mock.results[index]?.value;
    if ((obj?.destroy?.mock.calls.length ?? 0) > 0) return;
    values.push(String(call[2] ?? ""));
  });
  return values;
}

/** Number words mirroring `speakNumber`, for How Many's spoken guidance. */
const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
] as const;

interface PromptCase {
  readonly id: GameId;
  readonly ctor: SceneCtor;
  /** The exact guidance string the current round speaks. */
  readonly guidance: (raw: AnyScene) => string;
}

const PROMPT_CASES: readonly PromptCase[] = [
  {
    id: "alphabet-match",
    ctor: AlphabetScene,
    guidance: (raw) => raw.rounds[raw.roundIndex].target,
  },
  {
    id: "word-match",
    ctor: WordMatchScene,
    guidance: (raw) => raw.rounds[raw.roundIndex].target,
  },
  {
    id: "how-many",
    ctor: HowManyScene,
    guidance: (raw) => NUMBER_WORDS[raw.rounds[raw.roundIndex].target],
  },
  {
    id: "first-sounds",
    ctor: FirstSoundsScene,
    guidance: (raw) => raw.rounds[raw.roundIndex].word,
  },
  {
    id: "more-less",
    ctor: MoreLessScene,
    guidance: (raw) => raw.rounds[raw.roundIndex].mode,
  },
  {
    id: "odd-one-out",
    ctor: OddOneOutScene,
    guidance: (raw) => promptForOdd(raw.rounds[raw.roundIndex].oddTexture),
  },
  {
    id: "color-match",
    ctor: ColorMatchScene,
    guidance: (raw) => promptForColor(raw.rounds[raw.roundIndex].targetColorId),
  },
  {
    id: "decode-it",
    ctor: DecodeItScene,
    guidance: (raw) => raw.rounds[raw.roundIndex].target,
  },
];

interface StaticCase {
  readonly id: GameId;
  readonly ctor: SceneCtor;
  /** The always-written rule line `createSpokenInstruction` paints. */
  readonly rule: string;
}

const STATIC_CASES: readonly StaticCase[] = [
  {
    id: "pattern-builder",
    ctor: PatternBuilderScene,
    rule: "Pick the shape that finishes the pattern.",
  },
  {
    id: "add-it-up",
    ctor: AddItUpScene,
    rule: "Add the groups and pick the total.",
  },
  {
    id: "take-away",
    ctor: TakeAwayScene,
    rule: "Take some away and pick how many are left.",
  },
  {
    id: "story-order",
    ctor: StoryOrderScene,
    rule: "Put the story in order, first to last.",
  },
  {
    id: "number-order",
    ctor: NumberOrderScene,
    rule: "Put the numbers in order, smallest first.",
  },
  {
    id: "robot-path",
    ctor: RobotPathScene,
    rule: "Put the arrows in the robot's path, then tap go.",
  },
  {
    id: "fix-it-machine",
    ctor: FixItMachineScene,
    rule: "Find the wrong card and fix it.",
  },
  {
    id: "repeat-machine",
    ctor: RepeatMachineScene,
    rule: "Pick a move and a count, then press Go.",
  },
  {
    id: "shape-sorter",
    ctor: ShapeSorterScene,
    rule: "Drag each shape into its hole.",
  },
  {
    id: "animal-trace",
    ctor: AnimalTraceScene,
    rule: "Trace the line to the animal's food.",
  },
  {
    id: "memory-match",
    ctor: MemoryMatchScene,
    rule: "Turn over two cards to find a pair.",
  },
  {
    id: "pop-freeze",
    ctor: PopFreezeScene,
    rule: "Pop the bubbles, but not the sleeping animals.",
  },
  {
    id: "shadow-match",
    ctor: ShadowMatchScene,
    rule: "Drag each picture onto its shadow.",
  },
  {
    id: "big-small",
    ctor: BigSmallScene,
    rule: "Put the big toys in the big box.",
  },
];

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

describe("caption fallback — per-round prompt scenes", () => {
  for (const promptCase of PROMPT_CASES) {
    describe(promptCase.id, () => {
      it("paints the spoken guidance as a caption when voice is unavailable", () => {
        const started = startScene(promptCase.ctor, "silent");
        expect(started.raw.narrator.isCaptioning).toBe(true);
        expect(captionValue(started.raw)).toBe(promptCase.guidance(started.raw));
      });

      it("paints no caption when voiced", () => {
        const started = startScene(promptCase.ctor, "voiced");
        expect(started.raw.narrator.isCaptioning).toBe(false);
        expect(captionValue(started.raw)).toBeUndefined();
      });

      it("shows the new round's guidance after advancing, never the stale one", () => {
        const started = startScene(promptCase.ctor, "silent");
        const firstGuidance = promptCase.guidance(started.raw);
        advanceChoiceRound(started);
        expect(started.raw.roundIndex).toBe(1);
        expect(captionValue(started.raw)).toBe(promptCase.guidance(started.raw));
        if (promptCase.guidance(started.raw) !== firstGuidance) {
          expect(liveTextValues(started.raw)).not.toContain(firstGuidance);
        }
      });
    });
  }

  it("alphabet-match: captions appear at the boundary when SFX flips off mid-play", () => {
    const alphabetCase = PROMPT_CASES[0];
    const started = startScene(alphabetCase.ctor, "voiced");
    expect(captionValue(started.raw)).toBeUndefined();

    updateSettings({ sfxEnabled: false });
    advanceChoiceRound(started);
    expect(started.raw.roundIndex).toBe(1);
    expect(captionValue(started.raw)).toBe(alphabetCase.guidance(started.raw));
  });
});

describe("caption fallback — word-builder (standalone prompt scene)", () => {
  const guidance = (raw: AnyScene): string => raw.words[raw.wordIndex].word;

  it("paints the spoken word as a caption when voice is unavailable", () => {
    const started = startScene(WordBuilderScene, "silent");
    expect(started.raw.narrator.isCaptioning).toBe(true);
    expect(captionValue(started.raw)).toBe(guidance(started.raw));
  });

  it("paints no caption when voiced", () => {
    const started = startScene(WordBuilderScene, "voiced");
    expect(started.raw.narrator.isCaptioning).toBe(false);
    expect(captionValue(started.raw)).toBeUndefined();
  });

  it("shows the next word's caption at the following round boundary", () => {
    const started = startScene(WordBuilderScene, "silent");
    const firstGuidance = guidance(started.raw);
    // The scene's own advance increments `wordIndex` then re-renders.
    started.raw.wordIndex += 1;
    started.raw.renderRound();
    expect(captionValue(started.raw)).toBe(guidance(started.raw));
    if (guidance(started.raw) !== firstGuidance) {
      expect(liveTextValues(started.raw)).not.toContain(firstGuidance);
    }
  });
});

describe("caption fallback — feelings-faces (custom scenario caption)", () => {
  const guidance = (raw: AnyScene): string => raw.rounds[raw.roundIndex].text;

  it("paints the scenario as a caption when voice is unavailable", () => {
    const started = startScene(FeelingsFacesScene, "silent");
    expect(started.raw.narrator.isCaptioning).toBe(true);
    expect(captionValue(started.raw)).toBe(guidance(started.raw));
  });

  it("paints no caption when voiced", () => {
    const started = startScene(FeelingsFacesScene, "voiced");
    expect(started.raw.narrator.isCaptioning).toBe(false);
    expect(captionValue(started.raw)).toBeUndefined();
  });

  it("shows the next scenario after advancing, never the stale one", () => {
    const started = startScene(FeelingsFacesScene, "silent");
    const firstGuidance = guidance(started.raw);
    advanceChoiceRound(started, true);
    expect(started.raw.roundIndex).toBe(1);
    expect(captionValue(started.raw)).toBe(guidance(started.raw));
    if (guidance(started.raw) !== firstGuidance) {
      expect(liveTextValues(started.raw)).not.toContain(firstGuidance);
    }
  });
});

describe("caption fallback — static-rule scenes", () => {
  for (const staticCase of STATIC_CASES) {
    describe(staticCase.id, () => {
      it("is captioning with the written rule visible when voice is unavailable", () => {
        const started = startScene(staticCase.ctor, "silent");
        expect(started.raw.narrator.isCaptioning).toBe(true);
        // The rule is written either way; the fallback never duplicates it.
        expect(liveTextValues(started.raw)).toContain(staticCase.rule);
        expect(captionValue(started.raw)).toBeUndefined();
      });

      it("is voiced with the written rule visible when a voice is available", () => {
        const started = startScene(staticCase.ctor, "voiced");
        expect(started.raw.narrator.isCaptioning).toBe(false);
        expect(liveTextValues(started.raw)).toContain(staticCase.rule);
        expect(captionValue(started.raw)).toBeUndefined();
      });
    });
  }
});

describe("caption fallback — musical-memory (recorded N/A)", () => {
  it("tracks captioning state but paints nothing: there is no spoken text", () => {
    const silent = startScene(MusicalMemoryScene, "silent");
    expect(silent.raw.narrator.isCaptioning).toBe(true);
    expect(captionValue(silent.raw)).toBeUndefined();

    const voiced = startScene(MusicalMemoryScene, "voiced");
    expect(voiced.raw.narrator.isCaptioning).toBe(false);
    expect(captionValue(voiced.raw)).toBeUndefined();
  });
});

/**
 * Games with no caption to paint, recorded in Phase 5 evidence
 * (`verification/phase-5.md`): Musical Memory has no spoken text at all —
 * its guidance is the played melody — so its narrator tracks captioning
 * state but paints nothing. This is the single caption N/A exemption.
 */
const CAPTION_NOT_APPLICABLE: readonly GameId[] = ["musical-memory"];

describe("caption fallback — registry coverage", () => {
  it("covers every registered game exactly once", () => {
    expect(CAPTION_NOT_APPLICABLE).toEqual(["musical-memory"]);
    const handled = [
      ...PROMPT_CASES.map((c) => c.id),
      ...STATIC_CASES.map((c) => c.id),
      "word-builder",
      "feelings-faces",
      ...CAPTION_NOT_APPLICABLE,
    ].sort();
    const registered = GAME_REGISTRY.map((entry) => entry.gameId).sort();
    expect(handled).toEqual(registered);
  });
});
