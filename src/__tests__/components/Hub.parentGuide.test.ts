import { HubScene } from "../../scenes/HubScene";
import { type MockObject, mockRegistry } from "../helpers/phaserMock";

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
    settingsPanels: [] as Array<{
      openHelp: ReturnType<typeof vi.fn>;
      destroy: ReturnType<typeof vi.fn>;
    }>,
  };
});

vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

vi.mock("../../utils/fonts", () => ({
  ensureGlyphFontLoaded: vi.fn(() => Promise.resolve()),
}));

vi.mock("../../utils/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/storage")>();
  return {
    ...actual,
    hasSeenParentGuide: hoisted.hasSeenParentGuide,
    markParentGuideSeen: hoisted.markParentGuideSeen,
  };
});

vi.mock("../../audio/voiceAvailability", () => ({
  getVoiceAvailability: hoisted.getVoiceAvailability,
  subscribeVoiceAvailability: hoisted.subscribeVoiceAvailability,
}));

vi.mock("../../audio/AudioManager", () => ({
  AudioManager: {
    getInstance: () => ({
      init: vi.fn(),
      resume: vi.fn(),
      playBGM: vi.fn(),
      playPop: vi.fn(),
      playWake: vi.fn(),
    }),
  },
}));

vi.mock("../../utils/speech", () => ({
  unlockSpeechForUserGesture: vi.fn(),
  speakSentence: vi.fn(() => true),
  setNarrationPace: vi.fn(),
}));

vi.mock("../../components/SettingsPanel", () => ({
  SettingsPanel: class {
    destroy = vi.fn();
    openHelp = vi.fn();
    e2eOpen = vi.fn(() => false);

    constructor() {
      hoisted.settingsPanels.push({
        openHelp: this.openHelp,
        destroy: this.destroy,
      });
    }
  },
}));

vi.mock("../../components/PwaToast", () => ({
  PwaToast: class {
    destroy = vi.fn();
    show = vi.fn();
    wire = vi.fn();
  },
}));

vi.mock("../../utils/pwaBridge", () => ({
  getPwaBridge: vi.fn(() => null),
}));

vi.mock("../../scenes/sceneRegistry", () => ({
  ensureSceneLoaded: vi.fn(() => Promise.resolve()),
  loadSceneWithRetry: vi.fn(() => Promise.resolve(true)),
  sceneLoaders: {},
}));

vi.mock("../../utils/motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../utils/motion")>();
  return { ...actual, isReducedMotion: () => true };
});

/** Every text string drawn so far, in creation order. */
function drawnTexts(): string[] {
  return mockRegistry
    .filter((object) => object.kind === "text")
    .map((object) => object.args?.[2])
    .filter((value): value is string => typeof value === "string");
}

const GESTURE_LINE = "Hold Settings for three seconds to open parent settings.";

/** Creates a Hub scene and runs its create(). */
function createHub(): HubScene {
  const scene = new HubScene();
  scene.create();
  return scene;
}

/**
 * Whether a mock object is a live, interactive hit at a point, following
 * the shapes the Hub wires: centred rectangles and zones, plus texts whose
 * hit area is centred on the object (`centredHitArea`). Images and other
 * shapes never overlap the card's tap points in these tests.
 */
function coversPoint(object: MockObject, px: number, py: number): boolean {
  if (object.setInteractive.mock.calls.length === 0) return false;
  if (object.destroy.mock.calls.length > 0) return false;
  const [x, y, width, height] = object.args ?? [];
  if (object.kind === "rectangle" || object.kind === "zone") {
    if (typeof x !== "number" || typeof y !== "number") return false;
    if (typeof width !== "number" || typeof height !== "number") return false;
    return Math.abs(px - x) <= width / 2 && Math.abs(py - y) <= height / 2;
  }
  if (object.kind === "text") {
    const config = object.setInteractive.mock.calls[0]?.[0] as
      | { hitArea?: { x: number; y: number; width: number; height: number } }
      | undefined;
    const hitArea = config?.hitArea;
    if (!hitArea || typeof x !== "number" || typeof y !== "number") return false;
    // centredHitArea encodes the hit box centred on the object position.
    if (hitArea.x !== -hitArea.width / 2 || hitArea.y !== -hitArea.height / 2) return false;
    return Math.abs(px - x) <= hitArea.width / 2 && Math.abs(py - y) <= hitArea.height / 2;
  }
  return false;
}

/**
 * Dispatches a tap the way Phaser's topOnly hit test does: the topmost
 * (latest-created) live interactive object under the point takes the
 * pointerdown, then the topmost under the point at release takes the
 * pointerup — so a control destroyed by its own pointerdown hands the
 * release to whatever lies beneath it.
 */
function tapAt(px: number, py: number): void {
  for (const event of ["pointerdown", "pointerup"]) {
    const target = [...mockRegistry].reverse().find((object) => coversPoint(object, px, py));
    if (!target) continue;
    for (const handler of target.allHandlers.filter((entry) => entry.name === event)) {
      handler.cb();
    }
  }
}

/** The current fill of the chip at `index` (selection order), from its plate. */
function chipFill(index: number): unknown {
  const plates = mockRegistry.filter(
    (object) => object.kind === "rectangle" && object.args?.[2] === 96 && object.args?.[3] === 84,
  );
  const plate = plates[index];
  if (!plate) throw new Error(`chip plate ${index} was not created`);
  const calls = plate.setFillStyle.mock.calls;
  return calls[calls.length - 1]?.[0];
}

beforeEach(() => {
  mockRegistry.length = 0;
  localStorage.clear();
  hoisted.guideState.seen = false;
  hoisted.settingsPanels.length = 0;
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

describe("Hub parent guide card", () => {
  it("shows the card while the guide is unseen", () => {
    createHub();

    expect(drawnTexts()).toContain(GESTURE_LINE);
    expect(drawnTexts()).toContain("Checking for a voice…");
  });

  it("hides the card once the guide has been seen", () => {
    hoisted.guideState.seen = true;

    createHub();

    expect(drawnTexts()).not.toContain(GESTURE_LINE);
  });

  it("dismissing the card marks the guide seen and removes it at once", () => {
    createHub();
    const dismiss = mockRegistry.find(
      (object) => object.kind === "text" && object.args?.[2] === "Got it",
    );
    if (!dismiss) throw new Error("dismiss control was not created");
    const cardObjects = mockRegistry.filter(
      (object) =>
        object.args?.[2] === GESTURE_LINE ||
        object.args?.[2] === "Checking for a voice…" ||
        object.args?.[2] === "Got it",
    );

    dismiss.allHandlers.find((handler) => handler.name === "pointerdown")?.cb();

    expect(hoisted.markParentGuideSeen).toHaveBeenCalledTimes(1);
    expect(hoisted.guideState.seen).toBe(true);
    for (const object of cardObjects) {
      expect(object.destroy).toHaveBeenCalled();
    }

    // A fresh Hub visit no longer shows the card.
    mockRegistry.length = 0;
    createHub();
    expect(drawnTexts()).not.toContain(GESTURE_LINE);
  });

  it("opens Settings at the parent guide topic from the guide button", () => {
    createHub();
    expect(drawnTexts()).toContain("Open parent guide");
    const guide = mockRegistry.find(
      (object) => object.kind === "text" && object.args?.[2] === "Open parent guide",
    );
    if (!guide) throw new Error("guide control was not created");
    const gesture = mockRegistry.find(
      (object) => object.kind === "text" && object.args?.[2] === GESTURE_LINE,
    );

    guide.allHandlers.find((handler) => handler.name === "pointerdown")?.cb();

    expect(hoisted.settingsPanels).toHaveLength(1);
    expect(hoisted.settingsPanels[0]?.openHelp).toHaveBeenCalledWith("parental-lock");
    expect(gesture?.destroy).toHaveBeenCalled();
  });

  it("updates the voice line live when availability flips, without remounting", () => {
    createHub();
    const created = mockRegistry.length;

    for (const listener of [...hoisted.voiceState.listeners]) {
      listener("available");
    }

    const voiceText = mockRegistry.find(
      (object) => object.kind === "text" && object.args?.[2] === "Checking for a voice…",
    );
    expect(voiceText?.setText).toHaveBeenCalledWith(expect.stringContaining("Voice:"));
    expect(mockRegistry.length).toBe(created);
  });

  it("unsubscribes from voice availability on shutdown", () => {
    const scene = createHub();
    const emit = (scene as unknown as { events: { emit: (event: string) => void } }).events.emit;

    emit.call(scene.events, "shutdown");

    expect(hoisted.voiceState.unsubscribe).toHaveBeenCalled();
    expect(hoisted.voiceState.listeners.size).toBe(0);
  });

  it("keeps a panel-body tap over a chip on the card, activating nothing beneath", () => {
    createHub();
    const created = mockRegistry.length;

    // The Play chip's centre (671, 66) sits inside the card panel but
    // outside both card controls, so the tap lands on the panel body.
    tapAt(671, 66);

    expect(chipFill(0)).toBe(0x2b6cb0);
    expect(chipFill(4)).toBe(0xfff8e7);
    expect(mockRegistry.length).toBe(created);
  });

  it("dismisses on a full tap without letting the release reach the chip beneath", () => {
    createHub();
    const dismiss = mockRegistry.find(
      (object) => object.kind === "text" && object.args?.[2] === "Got it",
    );
    if (!dismiss) throw new Error("dismiss control was not created");
    const [px, py] = dismiss.args ?? [];
    if (typeof px !== "number" || typeof py !== "number") {
      throw new Error("dismiss point unknown");
    }
    const created = mockRegistry.length;

    tapAt(px, py);

    expect(hoisted.markParentGuideSeen).toHaveBeenCalledTimes(1);
    expect(chipFill(4)).toBe(0xfff8e7);
    expect(mockRegistry.length).toBe(created);
  });
});
