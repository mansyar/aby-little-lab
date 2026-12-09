import { SettingsPanel } from "../../components/SettingsPanel";
import { updateSettings } from "../../utils/storage";

const hoisted = vi.hoisted(() => {
  const guideState = { seen: false };
  const hasSeenParentGuide = vi.fn(() => guideState.seen);
  const markParentGuideSeen = vi.fn(() => {
    guideState.seen = true;
  });
  const voiceState = {
    status: "pending" as "pending" | "available" | "unavailable",
    listeners: new Set<(status: "pending" | "available" | "unavailable") => void>(),
    unsubscribe: vi.fn(() => {}),
  };
  const getVoiceAvailability = vi.fn(() => voiceState.status);
  const subscribeVoiceAvailability = vi.fn(
    (listener: (status: "pending" | "available" | "unavailable") => void) => {
      voiceState.listeners.add(listener);
      return () => {
        voiceState.listeners.delete(listener);
        voiceState.unsubscribe();
      };
    },
  );
  return {
    guideState,
    hasSeenParentGuide,
    markParentGuideSeen,
    voiceState,
    getVoiceAvailability,
    subscribeVoiceAvailability,
  };
});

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

vi.mock("../../utils/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/storage")>();
  return {
    ...actual,
    applyImport: vi.fn(),
    hasSeenParentGuide: hoisted.hasSeenParentGuide,
    markParentGuideSeen: hoisted.markParentGuideSeen,
  };
});

vi.mock("../../audio/voiceAvailability", () => ({
  getVoiceAvailability: hoisted.getVoiceAvailability,
  subscribeVoiceAvailability: hoisted.subscribeVoiceAvailability,
}));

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

type MockFn = ReturnType<typeof vi.fn>;

interface MockGameObject {
  destroy: MockFn;
  on: MockFn;
  setAlpha: MockFn;
  setColor: MockFn;
  setFillStyle: MockFn;
  setInteractive: MockFn;
  setOrigin: MockFn;
  setScale: MockFn;
  setStrokeStyle: MockFn;
  setText: MockFn;
  setX: MockFn;
}

interface MockScene {
  add: {
    graphics: MockFn;
    image: MockFn;
    rectangle: MockFn;
    text: MockFn;
  };
  cameras: {
    main: {
      height: number;
      width: number;
    };
  };
  children: {
    bringToTop: MockFn;
  };
  time: {
    delayedCall: MockFn;
  };
}

function createGameObject(): MockGameObject {
  const object: MockGameObject = {
    destroy: vi.fn(),
    on: vi.fn(),
    setAlpha: vi.fn(),
    setColor: vi.fn(),
    setFillStyle: vi.fn(),
    setInteractive: vi.fn(),
    setOrigin: vi.fn(),
    setScale: vi.fn(),
    setStrokeStyle: vi.fn(),
    setText: vi.fn(),
    setX: vi.fn(),
  };
  object.setColor.mockReturnValue(object);
  object.setFillStyle.mockReturnValue(object);
  object.setOrigin.mockReturnValue(object);
  object.setInteractive.mockReturnValue(object);
  object.setScale.mockReturnValue(object);
  object.setStrokeStyle.mockReturnValue(object);
  object.setText.mockReturnValue(object);
  object.setX.mockReturnValue(object);
  return object;
}

function createGraphicsObject(): MockGameObject {
  return Object.assign(createGameObject(), {
    arc: vi.fn(),
    beginPath: vi.fn(),
    lineStyle: vi.fn(),
    setPosition: vi.fn(),
    strokePath: vi.fn(),
  });
}

function createScene(): MockScene {
  return {
    add: {
      graphics: vi.fn(() => createGraphicsObject()),
      image: vi.fn(() => createGameObject()),
      rectangle: vi.fn((...args: unknown[]) => {
        const object = createGameObject();
        (object as unknown as { args?: unknown[] }).args = args;
        return object;
      }),
      text: vi.fn(() => createGameObject()),
    },
    cameras: {
      main: {
        height: 768,
        width: 1024,
      },
    },
    children: { bringToTop: vi.fn() },
    time: { delayedCall: vi.fn() },
  };
}

/** Every text string drawn on the scene, in creation order. */
function drawnTexts(scene: MockScene): string[] {
  return scene.add.text.mock.calls
    .map((call: unknown[]) => call[2])
    .filter((value): value is string => typeof value === "string");
}

/** Finds the display object created by the first text call with the given label. */
function findTextByLabel(scene: MockScene, label: string): MockGameObject | undefined {
  const callIndex = scene.add.text.mock.calls.findIndex((call: unknown[]) => call[2] === label);
  if (callIndex < 0) return undefined;
  return scene.add.text.mock.results[callIndex]?.value as MockGameObject | undefined;
}

/** Fires the card's own (first-registered) pointerdown handler on a control. */
function pressFirst(object: MockGameObject): void {
  const callback = object.on.mock.calls.find(([event]) => event === "pointerdown")?.[1] as
    | (() => void)
    | undefined;
  if (!callback) throw new Error("Expected pointerdown handler");
  callback();
}

const GESTURE_LINE = "Hold Settings for three seconds to open parent settings.";
const UNAVAILABLE_LINE = "No voice is available yet, so stories can't be read aloud.";

/** Pushes a new availability through every live listener, as voiceschanged would. */
function fireVoice(status: "pending" | "available" | "unavailable"): void {
  hoisted.voiceState.status = status;
  for (const listener of [...hoisted.voiceState.listeners]) listener(status);
}

beforeEach(() => {
  localStorage.clear();
  hoisted.guideState.seen = false;
  hoisted.voiceState.status = "pending";
  hoisted.voiceState.listeners.clear();
  vi.clearAllMocks();
  hoisted.hasSeenParentGuide.mockImplementation(() => hoisted.guideState.seen);
  hoisted.markParentGuideSeen.mockImplementation(() => {
    hoisted.guideState.seen = true;
  });
  hoisted.getVoiceAvailability.mockImplementation(() => hoisted.voiceState.status);
  hoisted.subscribeVoiceAvailability.mockImplementation(
    (listener: (status: "pending" | "available" | "unavailable") => void) => {
      hoisted.voiceState.listeners.add(listener);
      return () => {
        hoisted.voiceState.listeners.delete(listener);
        hoisted.voiceState.unsubscribe();
      };
    },
  );
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [],
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Settings parent guide card", () => {
  it("shows the card near the top and marks the guide seen on open", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(drawnTexts(scene)).toContain(GESTURE_LINE);
    expect(drawnTexts(scene)).toContain("Checking for a voice…");
    // Opening Settings via the hold gesture is itself the seen signal (AC-4).
    expect(hoisted.markParentGuideSeen).toHaveBeenCalledTimes(1);
    expect(hoisted.guideState.seen).toBe(true);
  });

  it("shows no card when the guide was already seen", () => {
    hoisted.guideState.seen = true;
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(drawnTexts(scene)).not.toContain(GESTURE_LINE);
    expect(hoisted.markParentGuideSeen).not.toHaveBeenCalled();
  });

  it("shows a neutral pending voice line without the card when already seen", () => {
    hoisted.guideState.seen = true;
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    // Pending is neutral (FR-6/NFR-1): never the unavailable warning.
    expect(drawnTexts(scene)).not.toContain(GESTURE_LINE);
    expect(drawnTexts(scene)).toContain("Checking for a voice…");
    expect(drawnTexts(scene)).not.toContain(UNAVAILABLE_LINE);
    expect(panel.e2eVoiceLine()).toBe("Checking for a voice…");
  });

  it("shows the unavailable line when seen, then clears it live when a voice arrives", () => {
    hoisted.guideState.seen = true;
    hoisted.voiceState.status = "unavailable";
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    expect(panel.e2eVoiceLine()).toBe(UNAVAILABLE_LINE);
    const line = findTextByLabel(scene, UNAVAILABLE_LINE);
    if (!line) throw new Error("the unavailable voice line was not drawn");

    // Voices arrive after an empty read: the line clears without a reopen (AC-8).
    fireVoice("available");

    expect(line.setText).toHaveBeenCalledWith("Voice: Default (device)");
    expect(panel.e2eVoiceLine()).toBe("Voice: Default (device)");
  });

  it("keeps a live voice line after the card is dismissed in Settings", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);
    const dismiss = findTextByLabel(scene, "Got it");
    if (!dismiss) throw new Error("dismiss control was not created");

    pressFirst(dismiss);
    fireVoice("unavailable");

    expect(panel.e2eVoiceLine()).toBe(UNAVAILABLE_LINE);
    expect(hoisted.voiceState.listeners.size).toBe(1);
  });

  it("publishes no voice line once the panel is closed", () => {
    hoisted.guideState.seen = true;
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    panel.destroy();

    expect(panel.e2eVoiceLine()).toBeNull();
    expect(hoisted.voiceState.listeners.size).toBe(0);
  });

  it("reflects the selected voice in the voice line", () => {
    hoisted.voiceState.status = "available";
    updateSettings({ preferredVoiceURI: "voice-a" });
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ voiceURI: "voice-a", name: "Voice A", lang: "en" }],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(drawnTexts(scene)).toContain("Voice: en — Voice A");
  });

  it("dismissing the card in Settings also marks the guide seen and removes it", () => {
    const scene = createScene();
    new SettingsPanel(scene as never);
    const dismiss = findTextByLabel(scene, "Got it");
    if (!dismiss) throw new Error("dismiss control was not created");
    hoisted.markParentGuideSeen.mockClear();

    pressFirst(dismiss);

    expect(hoisted.markParentGuideSeen).toHaveBeenCalledTimes(1);
    expect(dismiss.destroy).toHaveBeenCalled();
  });

  it("draws no guide button in Settings, so the header Help control stays reachable", () => {
    const scene = createScene();

    new SettingsPanel(scene as never);

    expect(drawnTexts(scene)).toContain(GESTURE_LINE);
    expect(drawnTexts(scene)).not.toContain("Open parent guide");
  });

  it("unsubscribes the live voice listener when the panel closes", () => {
    const scene = createScene();
    const panel = new SettingsPanel(scene as never);

    panel.destroy();

    expect(hoisted.voiceState.unsubscribe).toHaveBeenCalled();
    expect(hoisted.voiceState.listeners.size).toBe(0);
  });
});
