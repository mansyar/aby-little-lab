import type Phaser from "phaser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CO_PLAY_GAME_IDS,
  CO_PLAY_PROMPT_POOLS,
  type CoPlayGameId,
} from "../../game/coPlayPrompts";
import { GAME_REGISTRY } from "../../game/gameRegistry";
import {
  createPhaserModuleMock,
  type MockFn,
  type MockObject,
  MockScene,
} from "../helpers/phaserMock";

// --- Mocks -------------------------------------------------------------------

const mockSpeech = vi.hoisted(() => ({
  speakSentence: vi.fn(() => true),
  isSpeechSupported: vi.fn(() => true),
  onSpeechLifecycle: vi.fn(() => vi.fn()),
}));

const mockSettings = vi.hoisted(() => ({
  sfxEnabled: true,
  musicEnabled: true,
  muted: false,
}));

vi.mock("phaser", () => createPhaserModuleMock());

vi.mock("../../utils/speech", () => mockSpeech);

vi.mock("../../utils/storage", () => ({
  getSettings: () => mockSettings,
}));

vi.mock("../../utils/motion", () => ({
  isReducedMotion: () => false,
}));

// The mock game objects keep one handler per event name; press feedback would
// overwrite the speaker tap handler (real Phaser keeps both listeners).
vi.mock("../../utils/pressFeedback", () => ({
  attachPressFeedback: vi.fn(),
}));

// --- Imports under test -------------------------------------------------------

import { CoPlayPromptStrip } from "../../components/CoPlayPromptStrip";

/** Builds a strip on the mock scene (the mock lacks the full Phaser.Scene shape). */
function createStrip(scene: MockScene): CoPlayPromptStrip {
  return new CoPlayPromptStrip(scene as unknown as Phaser.Scene);
}

// --- Helpers ------------------------------------------------------------------

function getTexts(scene: MockScene): MockObject[] {
  return (scene.add.text as unknown as MockFn).mock.results
    .filter((r) => r.type === "return")
    .map((r) => r.value as MockObject);
}

function getGlyphs(scene: MockScene): MockObject[] {
  const imageMock = scene.add.image as unknown as MockFn;
  return imageMock.mock.results
    .filter((r, i) => r.type === "return" && imageMock.mock.calls[i]?.[2] === "icon_speaker")
    .map((r) => r.value as MockObject);
}

function destroyCalls(object: MockObject): number {
  return (object.destroy as unknown as MockFn).mock.calls.length;
}

function liveGlyph(scene: MockScene): MockObject {
  const glyphs = getGlyphs(scene).filter((g) => destroyCalls(g) === 0);
  return glyphs[glyphs.length - 1];
}

function tapGlyph(glyph: MockObject): void {
  const handler = (glyph.handlers as Record<string, (() => void) | undefined>).pointerdown;
  if (!handler) throw new Error("glyph has no pointerdown handler");
  handler();
}

function lastSetVisible(object: MockObject): unknown {
  const calls = object.setVisible.mock.calls;
  return calls[calls.length - 1]?.[0];
}

// --- Component behaviour (AC-2) ----------------------------------------------

describe("CoPlayPromptStrip", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSpeech.isSpeechSupported.mockReturnValue(true);
    mockSettings.sfxEnabled = true;
  });

  it("shows the prompt text when show() is called", () => {
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const text = getTexts(scene)[0];

    expect(strip.isVisible).toBe(false);
    expect(lastSetVisible(text)).toBe(false);

    const prompt = CO_PLAY_PROMPT_POOLS["how-many"][0];
    strip.show(prompt);

    expect(strip.isVisible).toBe(true);
    expect(strip.prompt).toBe(prompt);
    expect(text.setText).toHaveBeenCalledWith(prompt);
    expect(lastSetVisible(text)).toBe(true);

    // The grown-up can hear it: a speaker glyph sits beside the text.
    expect(liveGlyph(scene)).toBeDefined();
    const imageMock = scene.add.image as unknown as MockFn;
    const glyphCall = [...imageMock.mock.calls]
      .reverse()
      .find((call) => call[2] === "icon_speaker");
    expect(glyphCall?.[0]).toBe(512 + 280 + 36);
    expect(glyphCall?.[1]).toBe(768 - 44);
  });

  it("never auto-speaks on show", () => {
    const scene = new MockScene([]);
    const strip = createStrip(scene);

    strip.show(CO_PLAY_PROMPT_POOLS["how-many"][0]);

    expect(mockSpeech.speakSentence).not.toHaveBeenCalled();
  });

  it("speaks the prompt on speaker tap when sound is on", () => {
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const prompt = CO_PLAY_PROMPT_POOLS["story-order"][1];
    strip.show(prompt);

    tapGlyph(liveGlyph(scene));

    expect(mockSpeech.speakSentence).toHaveBeenCalledTimes(1);
    expect(mockSpeech.speakSentence).toHaveBeenCalledWith(prompt, true);
  });

  it("stays silent on speaker tap when sound is off, text remains", () => {
    mockSettings.sfxEnabled = false;
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const prompt = CO_PLAY_PROMPT_POOLS["how-many"][2];
    strip.show(prompt);

    // Glyph shows the muted presentation, exactly like narration replay.
    const glyph = liveGlyph(scene);
    expect((glyph.setTint as unknown as MockFn).mock.calls).toContainEqual([0xa0aec0]);
    expect((glyph.setAlpha as unknown as MockFn).mock.calls).toContainEqual([0.6]);

    tapGlyph(glyph);

    // The tap honours the sound setting (real speech returns silently).
    expect(mockSpeech.speakSentence).toHaveBeenCalledWith(prompt, false);
    expect(strip.isVisible).toBe(true);
    expect(strip.prompt).toBe(prompt);
  });

  it("stays silent on speaker tap when the voice is unavailable", () => {
    mockSpeech.isSpeechSupported.mockReturnValue(false);
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const prompt = CO_PLAY_PROMPT_POOLS["add-it-up"][0];
    strip.show(prompt);

    tapGlyph(liveGlyph(scene));

    expect(mockSpeech.speakSentence).not.toHaveBeenCalled();
    expect(strip.isVisible).toBe(true);
  });

  it("hide() dismisses the text and glyph with no extra tap needed from the component", () => {
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const text = getTexts(scene)[0];
    strip.show(CO_PLAY_PROMPT_POOLS["odd-one-out"][0]);
    const glyph = liveGlyph(scene);

    strip.hide();

    expect(strip.isVisible).toBe(false);
    expect(strip.prompt).toBe("");
    expect(lastSetVisible(text)).toBe(false);
    expect(destroyCalls(glyph)).toBeGreaterThan(0);

    // A stale tap on the destroyed glyph speaks nothing.
    tapGlyph(glyph);
    expect(mockSpeech.speakSentence).not.toHaveBeenCalled();
  });

  it("re-show replaces the prompt and glyph", () => {
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const first = CO_PLAY_PROMPT_POOLS["pattern-builder"][0];
    const second = CO_PLAY_PROMPT_POOLS["pattern-builder"][1];
    strip.show(first);
    const firstGlyph = liveGlyph(scene);

    strip.show(second);

    expect(destroyCalls(firstGlyph)).toBeGreaterThan(0);
    expect(strip.prompt).toBe(second);
    tapGlyph(liveGlyph(scene));
    expect(mockSpeech.speakSentence).toHaveBeenCalledWith(second, true);
  });

  it("simply appears without tweening (reduced-motion friendly)", () => {
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const text = getTexts(scene)[0];

    strip.show(CO_PLAY_PROMPT_POOLS["feelings-faces"][0]);

    const tweenTargets = (scene.tweens.add as unknown as MockFn).mock.calls.map(
      (call) => (call[0] as { targets?: unknown }).targets,
    );
    expect(tweenTargets).not.toContain(text);
  });

  it("destroy() tears down text, glyph and speech lifecycle subscription", () => {
    const unsubscribe = vi.fn();
    mockSpeech.onSpeechLifecycle.mockReturnValueOnce(unsubscribe);
    const scene = new MockScene([]);
    const strip = createStrip(scene);
    const text = getTexts(scene)[0];
    strip.show(CO_PLAY_PROMPT_POOLS["how-many"][1]);
    const glyph = liveGlyph(scene);

    strip.destroy();

    expect(destroyCalls(glyph)).toBeGreaterThan(0);
    expect(destroyCalls(text)).toBeGreaterThan(0);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(strip.isVisible).toBe(false);

    // Idempotent and safe to show after destroy: nothing reappears.
    strip.destroy();
    strip.show(CO_PLAY_PROMPT_POOLS["how-many"][2]);
    expect(strip.isVisible).toBe(false);
    expect(mockSpeech.speakSentence).not.toHaveBeenCalled();
  });
});

// --- Coverage guard (AC-4) ----------------------------------------------------

describe("co-play prompt coverage guard (AC-4)", () => {
  /**
   * Reads a scene module's source from the project root. Node builtins load
   * through string specifiers because this package ships no node type
   * definitions for the test tsconfig.
   */
  async function sceneSource(sceneKey: string): Promise<string> {
    const fsSpecifier: string = "node:fs";
    const fs = (await import(fsSpecifier)) as {
      readFileSync: (path: string, encoding: "utf8") => string;
    };
    const pathSpecifier: string = "node:path";
    const path = (await import(pathSpecifier)) as {
      resolve: (...parts: string[]) => string;
    };
    const cwd = (globalThis as { process?: { cwd: () => string } }).process?.cwd() ?? "";
    return fs.readFileSync(path.resolve(cwd, "src", "scenes", `${sceneKey}Scene.ts`), "utf8");
  }

  it("wires the strip into exactly the six in-scope scenes and none of the other 19", async () => {
    const inScope = new Set<string>(CO_PLAY_GAME_IDS);
    const outOfScope = GAME_REGISTRY.filter((entry) => !inScope.has(entry.gameId));
    expect(outOfScope).toHaveLength(19);

    for (const entry of outOfScope) {
      const source = await sceneSource(entry.sceneKey);
      expect(source, `${entry.sceneKey} must not reference CoPlayPromptStrip`).not.toContain(
        "CoPlayPromptStrip",
      );
      expect(source, `${entry.sceneKey} must not deal co-play prompts`).not.toContain(
        "createCoPlayPromptDealer",
      );
      expect(source, `${entry.sceneKey} must not reference coPlayPrompts`).not.toContain(
        "coPlayPrompts",
      );
    }

    // Positive control: every in-scope scene really is wired.
    for (const gameId of CO_PLAY_GAME_IDS) {
      const entry = GAME_REGISTRY.find((e) => e.gameId === (gameId as CoPlayGameId));
      if (!entry) throw new Error(`registry is missing in-scope game ${gameId}`);
      expect(
        await sceneSource(entry.sceneKey),
        `${entry.sceneKey} must reference CoPlayPromptStrip`,
      ).toContain("CoPlayPromptStrip");
    }
  });
});
