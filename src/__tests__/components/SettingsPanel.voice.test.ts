import { SettingsPanel } from "../../components/SettingsPanel";
import { PANEL_WIDTH, ROW_PITCH } from "../../components/settings/primitives";
import type { NarrationPace } from "../../types";
import { setNarrationPace } from "../../utils/speech";
import {
  addProfile,
  getActiveProfile,
  getSettings,
  setActiveProfileNarrationPace,
  switchProfile,
  updateSettings,
} from "../../utils/storage";
import type { MeasurableText, MockGameObject } from "./SettingsPanel.support";
import {
  configOf,
  createScene,
  engineHits,
  findTextByLabel,
  findTextStartingWith,
  hitRectFor,
  LINE_HEIGHT,
  lastRowCard,
  measuredHitRect,
  measureVoiceText,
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

describe("SettingsPanel TTS voice selection", () => {
  function makeVoice(voiceURI: string, name: string, lang: string): SpeechSynthesisVoice {
    return {
      voiceURI,
      name,
      lang,
      localService: false,
      default: false,
    };
  }

  function stubSynth(voices: SpeechSynthesisVoice[]): {
    synth: Record<string, unknown>;
    speak: ReturnType<typeof vi.fn>;
    listeners: Record<string, () => void>;
  } {
    const listeners: Record<string, () => void> = {};
    const speak = vi.fn();
    const synth = {
      speaking: false,
      pending: false,
      getVoices: vi.fn(() => voices),
      speak,
      cancel: vi.fn(),
      resume: vi.fn(),
      addEventListener: vi.fn((event: string, handler: () => void) => {
        listeners[event] = handler;
      }),
      removeEventListener: vi.fn((event: string) => {
        delete listeners[event];
      }),
    };
    vi.stubGlobal("speechSynthesis", synth);
    return { synth, speak, listeners };
  }

  class MockUtterance {
    text: string;
    lang = "en-US";
    rate = 1;
    voice: SpeechSynthesisVoice | null = null;

    constructor(text: string) {
      this.text = text;
    }
  }

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the Default (device) chip when no voices are installed", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);

    expect(findTextByLabel(scene, "Voice: Default (device)")).toBeDefined();
  });

  it("cycles to the next installed voice on tap and persists the preference", () => {
    stubSynth([makeVoice("urn:zoe", "Zoe", "en-US"), makeVoice("urn:fred", "Fred", "fr-FR")]);
    const scene = createScene();
    new SettingsPanel(scene as never);

    const chip = findTextByLabel(scene, "Voice: Default (device)") as MockGameObject;
    triggerPointerdown(chip);

    expect(chip.setText).toHaveBeenCalledWith("Voice: en-US — Zoe");
    expect(getSettings().preferredVoiceURI).toBe("urn:zoe");
  });

  it("wraps back to Default (device) after the last voice", () => {
    stubSynth([makeVoice("urn:zoe", "Zoe", "en-US"), makeVoice("urn:fred", "Fred", "fr-FR")]);
    updateSettings({ preferredVoiceURI: "urn:fred" });
    const scene = createScene();
    new SettingsPanel(scene as never);

    const chip = findTextByLabel(scene, "Voice: fr-FR — Fred") as MockGameObject;
    triggerPointerdown(chip);

    expect(chip.setText).toHaveBeenCalledWith("Voice: Default (device)");
    expect(getSettings().preferredVoiceURI).toBeNull();
  });

  it("truncates long voice labels in the chip", () => {
    stubSynth([makeVoice("urn:long", "A Really Long Voice Name That Spills Over", "en-US")]);
    updateSettings({ preferredVoiceURI: "urn:long" });
    const scene = createScene();
    new SettingsPanel(scene as never);

    const chip = findTextByLabel(scene, "Voice: en-US — A Really Long V…") as MockGameObject;
    triggerPointerdown(chip);

    expect(chip.setText).toHaveBeenCalledWith("Voice: Default (device)");
  });

  it("gives the voice chip and preview halves that abut inside the card", () => {
    stubSynth([makeVoice("urn:zoe", "Zoe", "en-US")]);
    const scene = createScene();
    new SettingsPanel(scene as never);

    const chipRect = hitRectFor(scene, "Voice: Default (device)");
    const previewRect = hitRectFor(scene, "Preview");
    const [cardX, cardY, cardWidth, cardHeight] = lastRowCard(
      scene,
      (chipRect.top + chipRect.bottom) / 2,
    );

    // The row carries two controls, so one band is split between them: the
    // halves meet exactly, each keeps the pitch height, and neither is a sliver
    // that a tap would miss.
    expect(chipRect.right).toBe(previewRect.left);
    for (const rect of [chipRect, previewRect]) {
      expect(rect.bottom - rect.top).toBe(ROW_PITCH);
      expect(rect.right - rect.left).toBeGreaterThanOrEqual(96);
      expect(rect.left).toBeGreaterThanOrEqual(cardX - cardWidth / 2);
      expect(rect.right).toBeLessThanOrEqual(cardX + cardWidth / 2);
      expect(rect.top).toBeGreaterThanOrEqual(cardY - cardHeight / 2);
      expect(rect.bottom).toBeLessThanOrEqual(cardY + cardHeight / 2);
    }
  });

  it("splits its band where the rendered labels meet, not at their anchors", () => {
    stubSynth([makeVoice("urn:zoe", "Zoe", "en-US")]);
    const scene = createScene();
    measureVoiceText(scene);
    new SettingsPanel(scene as never);

    const chip = findTextByLabel(scene, "Voice: Default (device)") as MeasurableText;
    const preview = findTextByLabel(scene, "Preview") as MeasurableText;
    const chipRect = measuredHitRect(chip);
    const previewRect = measuredHitRect(preview);
    const chipExtent = chip.getBounds();
    const previewExtent = preview.getBounds();
    const [cardX, , cardWidth] = lastRowCard(scene);

    // The boundary falls in the gap between the two rendered labels, so no part
    // of either label sits in the other's half.
    expect(chipRect.right).toBeGreaterThanOrEqual(chipExtent.right);
    expect(chipRect.right).toBeLessThanOrEqual(previewExtent.left);
    // Each half is one band tall and keeps a generous target. The chip stays
    // inside the card; the preview half reaches as far as its label does, which
    // can pass the card's right edge, and still has to stay on the panel rather
    // than leave the word's tail on the backdrop that closes the panel.
    for (const rect of [chipRect, previewRect]) {
      expect(rect.bottom - rect.top).toBe(ROW_PITCH);
      expect(rect.right - rect.left).toBeGreaterThanOrEqual(96);
      expect(rect.left).toBeGreaterThanOrEqual(cardX - cardWidth / 2);
      expect(rect.right).toBeLessThanOrEqual(cardX + PANEL_WIDTH / 2);
    }
    expect(chipRect.right).toBeLessThanOrEqual(cardX + cardWidth / 2);
    // The chip's own label is inside its half: the wide default voice is the
    // case that used to overrun the midpoint and activate Preview.
    expect(chipExtent.left).toBeGreaterThanOrEqual(chipRect.left);
    expect(chipExtent.right).toBeLessThanOrEqual(chipRect.right);
    // And so is the preview's, whatever it renders to.
    expect(previewExtent.left).toBeGreaterThanOrEqual(previewRect.left);
    expect(previewExtent.right).toBeLessThanOrEqual(previewRect.right);
  });

  it("leaves a chip label whole when its extent already fits its half", () => {
    stubSynth([makeVoice("urn:zoe", "Zoe", "en-US")]);
    updateSettings({ preferredVoiceURI: "urn:zoe" });
    const scene = createScene();
    measureVoiceText(scene);
    new SettingsPanel(scene as never);

    const chip = findTextByLabel(scene, "Voice: en-US — Zoe") as MeasurableText;
    // No shorter budget was ever written: truncation is a fallback, not a
    // blanket. The whole label therefore sits inside its own half.
    for (const [label] of chip.setText.mock.calls) {
      expect(label).toBe("Voice: en-US — Zoe");
    }
    const chipRect = measuredHitRect(chip);
    expect(chipRect.left).toBeLessThanOrEqual(chip.getBounds().left);
    expect(chipRect.right).toBeGreaterThanOrEqual(chip.getBounds().right);
  });

  it("Preview speaks the sample phrase with the selected voice when SFX is on", () => {
    const { speak } = stubSynth([makeVoice("urn:zoe", "Zoe", "en-US")]);
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    updateSettings({ preferredVoiceURI: "urn:zoe" });
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Preview") as MockGameObject);

    expect(speak).toHaveBeenCalledTimes(1);
    const utterance = speak.mock.calls[0]?.[0] as MockUtterance;
    expect(utterance.text).toBe("Hi! I can talk.");
    expect(utterance.voice?.voiceURI).toBe("urn:zoe");
  });

  it("keeps the voice halves in the frame the engine tests, even after a label change", () => {
    stubSynth([
      makeVoice("urn:zoe", "Zoe", "en-US"),
      makeVoice("urn:long", "A Rather Long Voice Name", "en-GB"),
    ]);
    const scene = createScene();
    measureVoiceText(scene);
    new SettingsPanel(scene as never);
    const chip = findTextByLabel(scene, "Voice: Default (device)") as MockGameObject;
    const config = configOf(chip);
    const bounds = (chip as unknown as MeasurableText).getBounds();
    const chipX = (bounds.left + bounds.right) / 2;
    const chipY = bounds.top + LINE_HEIGHT / 2;
    const chipRect = measuredHitRect(chip as unknown as MeasurableText);

    // The chip half reaches the card's left edge whatever the label renders to,
    // and stops at the split, so a tap past it belongs to Preview.
    for (const originX of [0, 90, 160]) {
      expect(engineHits(config, chipX, chipY, originX, 17, chipRect.left + 1, chipY)).toBe(true);
      expect(engineHits(config, chipX, chipY, originX, 17, chipRect.right + 1, chipY)).toBe(false);
    }

    // Cycling rewrites the chip's text and refits; the engine must see the new
    // rectangle, which only happens because `applyHitArea` assigns to the
    // existing `input` object instead of calling `setInteractive` again (a second
    // call is ignored, so the stale rectangle would stay live).
    const input = {
      hitArea: { ...config.hitArea },
      hitAreaCallback: config.hitAreaCallback,
    };
    (chip as unknown as { input: typeof input }).input = input;
    const before = input.hitArea;
    triggerPointerdown(chip);

    expect(input.hitArea).not.toBe(before);
    expect(chip.setInteractive).toHaveBeenCalledTimes(1);

    // And the refitted rectangle behaves the same way in the engine frame.
    const refit = { hitArea: input.hitArea, hitAreaCallback: input.hitAreaCallback };
    const refitLeft = chipX + input.hitArea.x;
    const refitRight = refitLeft + input.hitArea.width;
    for (const originX of [0, 90, 160]) {
      expect(engineHits(refit, chipX, chipY, originX, 17, refitLeft + 1, chipY)).toBe(true);
      expect(engineHits(refit, chipX, chipY, originX, 17, refitRight + 1, chipY)).toBe(false);
      expect(engineHits(refit, chipX, chipY, originX, 17, refitLeft + 1, chipY - 27)).toBe(true);
      expect(engineHits(refit, chipX, chipY, originX, 17, refitLeft + 1, chipY - 29)).toBe(false);
    }
  });

  it("Preview stays silent when SFX is off", () => {
    const { speak } = stubSynth([makeVoice("urn:zoe", "Zoe", "en-US")]);
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    updateSettings({ sfxEnabled: false });
    const scene = createScene();
    new SettingsPanel(scene as never);

    triggerPointerdown(findTextByLabel(scene, "Preview") as MockGameObject);

    expect(speak).not.toHaveBeenCalled();
  });

  it("refreshes the chip when voices load asynchronously (voiceschanged)", () => {
    const { synth, listeners } = stubSynth([]);
    updateSettings({ preferredVoiceURI: "urn:zoe" });
    const scene = createScene();
    new SettingsPanel(scene as never);
    const chip = findTextByLabel(scene, "Voice: Default (device)") as MockGameObject;

    // Voices arrive late on some platforms.
    (synth.getVoices as ReturnType<typeof vi.fn>).mockReturnValue([
      makeVoice("urn:zoe", "Zoe", "en-US"),
    ]);
    listeners.voiceschanged?.();

    expect(chip.setText).toHaveBeenCalledWith("Voice: en-US — Zoe");
  });

  it("survives a voiceschanged event while the other page is open", () => {
    const { synth, listeners } = stubSynth([]);
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    const chip = findTextByLabel(scene, "Voice: Default (device)") as MockGameObject;
    const callsBefore = chip.setText.mock.calls.length;

    const card = findTextStartingWith(scene, "Backup & restore") as MockGameObject;
    triggerPointerdown(card);
    expect(panel.backupState().page).toBe(1);
    expect(chip.destroy, "the chip goes with page one").toHaveBeenCalled();

    // The platform listener lives for the panel's lifetime, so it can arrive
    // with page two on screen: the row released its handles before the objects
    // were destroyed, so this writes through nothing.
    (synth.getVoices as ReturnType<typeof vi.fn>).mockReturnValue([
      makeVoice("urn:zoe", "Zoe", "en-US"),
    ]);
    expect(() => listeners.voiceschanged?.()).not.toThrow();
    expect(chip.setText.mock.calls.length).toBe(callsBefore);
  });

  it("removes the voiceschanged listener on destroy", () => {
    const { synth } = stubSynth([]);
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    panel.destroy();

    expect(synth.removeEventListener).toHaveBeenCalledWith("voiceschanged", expect.any(Function));
  });

  // FR-1 / AC-1: the parent's pace chip sits beside the voice chip and cycles
  // the three presets in the order the model publishes them.
  describe("narration pace chip", () => {
    afterEach(() => {
      setNarrationPace("gentle");
    });

    it("shows Gentle for a profile with no stored pace", () => {
      const scene = createScene();
      new SettingsPanel(scene as never);

      expect(findTextByLabel(scene, "Pace: Gentle")).toBeDefined();
    });

    it("cycles through Standard and Slower and persists each choice to the active profile", () => {
      const scene = createScene();
      new SettingsPanel(scene as never);
      const chip = findTextByLabel(scene, "Pace: Gentle") as MockGameObject;

      triggerPointerdown(chip);
      expect(chip.setText).toHaveBeenCalledWith("Pace: Standard");
      expect(getActiveProfile().narrationPace).toBe("standard");

      triggerPointerdown(chip);
      expect(chip.setText).toHaveBeenCalledWith("Pace: Slower");
      expect(getActiveProfile().narrationPace).toBe("slower");

      triggerPointerdown(chip);
      expect(chip.setText).toHaveBeenCalledWith("Pace: Gentle");
      expect(getActiveProfile().narrationPace).toBe("gentle");
    });

    it("shows the active profile's stored pace when the panel is built", () => {
      setActiveProfileNarrationPace("slower");
      const scene = createScene();

      new SettingsPanel(scene as never);

      expect(findTextByLabel(scene, "Pace: Slower")).toBeDefined();
    });

    it("normalises an unknown pace to Gentle before storing it", () => {
      setActiveProfileNarrationPace("turbo" as NarrationPace);

      expect(getActiveProfile().narrationPace).toBe("gentle");
    });

    it("changes the rate of the next utterance without a reload", () => {
      const { speak } = stubSynth([makeVoice("urn:zoe", "Zoe", "en-US")]);
      vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
      const scene = createScene();
      new SettingsPanel(scene as never);

      const chip = findTextByLabel(scene, "Pace: Gentle") as MockGameObject;
      triggerPointerdown(chip); // Gentle -> Standard
      triggerPointerdown(chip); // Standard -> Slower
      triggerPointerdown(findTextByLabel(scene, "Preview") as MockGameObject);

      const utterance = speak.mock.calls[0]?.[0] as MockUtterance | undefined;
      expect(speak).toHaveBeenCalledTimes(1);
      expect(utterance?.rate).toBe(0.6);
    });

    it("follows the active profile when it is switched and the panel rebuilt", () => {
      const firstId = getActiveProfile().id;
      setActiveProfileNarrationPace("slower");
      const second = addProfile("dog");
      if (!second) throw new Error("the second profile should have been created");
      const secondScene = createScene();
      new SettingsPanel(secondScene as never);
      expect(findTextByLabel(secondScene, "Pace: Gentle")).toBeDefined();

      expect(switchProfile(firstId)).toBe(true);
      const scene = createScene();
      new SettingsPanel(scene as never);

      expect(findTextByLabel(scene, "Pace: Slower")).toBeDefined();
    });
  });
});
