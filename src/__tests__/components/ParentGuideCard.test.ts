import type Phaser from "phaser";
import { ParentGuideCard } from "../../components/ParentGuideCard";
import { type MockObject, MockScene, mockRegistry } from "../helpers/phaserMock";

vi.mock("phaser", async () => {
  const { createPhaserModuleMock } = await import("../helpers/phaserMock");
  return createPhaserModuleMock().module;
});

interface KeyboardStub {
  handlers: Map<string, () => void>;
  off: ReturnType<typeof vi.fn>;
}

/** A MockScene with a capture-stubbed Phaser keyboard attached. */
function createScene(): { scene: MockScene; keyboard: KeyboardStub } {
  const scene = new MockScene();
  const handlers = new Map<string, () => void>();
  const off = vi.fn();
  const keyboard = {
    on: vi.fn((event: string, cb: () => void) => {
      handlers.set(event, cb);
    }),
    off,
  };
  Object.assign(scene.input, { keyboard });
  return { scene, keyboard: { handlers, off } };
}

/** Every text string drawn so far, in creation order. */
function drawnTexts(): string[] {
  return mockRegistry
    .filter((object) => object.kind === "text")
    .map((object) => object.args?.[2])
    .filter((value): value is string => typeof value === "string");
}

/** The dismiss control's mock object (the "Got it" text). */
function dismissObject(): MockObject {
  const object = mockRegistry.find(
    (candidate) => candidate.kind === "text" && candidate.args?.[2] === "Got it",
  );
  if (!object) throw new Error("dismiss control was not created");
  return object;
}

/** Fires the card's own pointerdown handler (press feedback registers a second). */
function pressDismiss(): void {
  const entry = dismissObject().allHandlers.find((handler) => handler.name === "pointerdown");
  entry?.cb();
}

function createCard(
  scene: MockScene,
  voiceStatus: "pending" | "available" | "unavailable",
  selectedVoiceLabel?: string,
): { card: ParentGuideCard; onDismiss: ReturnType<typeof vi.fn> } {
  const onDismiss = vi.fn();
  const card = new ParentGuideCard(scene as unknown as Phaser.Scene, {
    x: 512,
    y: 200,
    voiceStatus,
    selectedVoiceLabel,
    onDismiss,
  });
  return { card, onDismiss };
}

beforeEach(() => {
  mockRegistry.length = 0;
});

describe("ParentGuideCard", () => {
  it("renders the hold gesture and the selected voice line", () => {
    const { scene } = createScene();
    const { card } = createCard(scene, "available", "en — Voice A");

    expect(drawnTexts()).toContain("Hold Settings for three seconds to open parent settings.");
    expect(drawnTexts()).toContain("Voice: en — Voice A");
    expect(card.currentVoiceLine()).toBe("Voice: en — Voice A");
    expect(card.hasKeyboardFocus()).toBe(false);
  });

  it("warns plainly when no voice is available", () => {
    const { scene } = createScene();
    const { card } = createCard(scene, "unavailable");

    expect(card.currentVoiceLine()).toBe(
      "No voice is available yet, so stories can't be read aloud.",
    );
    expect(drawnTexts()).toContain("No voice is available yet, so stories can't be read aloud.");
  });

  it("makes the dismiss control a tappable target at least 64px tall", () => {
    const { scene } = createScene();
    createCard(scene, "available");

    const hitArea = dismissObject().setInteractive.mock.calls[0]?.[0] as
      | { hitArea: { width: number; height: number } }
      | undefined;
    expect(hitArea?.hitArea.width).toBeGreaterThanOrEqual(64);
    expect(hitArea?.hitArea.height).toBeGreaterThanOrEqual(64);
  });

  it("fires onDismiss once when the dismiss control is pressed", () => {
    const { scene } = createScene();
    const { card, onDismiss } = createCard(scene, "available");

    pressDismiss();
    card.dismiss();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("swaps the voice line live without recreating objects", () => {
    const { scene } = createScene();
    const { card } = createCard(scene, "pending");
    const created = mockRegistry.length;

    expect(card.currentVoiceLine()).toBe("Checking for a voice…");
    card.updateVoiceStatus("available", "en — Voice B");
    expect(card.currentVoiceLine()).toBe("Voice: en — Voice B");
    card.updateVoiceStatus("unavailable");
    expect(card.currentVoiceLine()).toBe(
      "No voice is available yet, so stories can't be read aloud.",
    );
    expect(mockRegistry.length).toBe(created);
  });

  it("is keyboard-focusable on demand and never steals focus", () => {
    const { scene, keyboard } = createScene();
    const { card, onDismiss } = createCard(scene, "available");

    // Unfocused: Enter alone must not dismiss.
    keyboard.handlers.get("keydown-ENTER")?.();
    expect(onDismiss).not.toHaveBeenCalled();

    keyboard.handlers.get("keydown-TAB")?.();
    expect(card.hasKeyboardFocus()).toBe(true);

    keyboard.handlers.get("keydown-ESC")?.();
    expect(card.hasKeyboardFocus()).toBe(false);

    keyboard.handlers.get("keydown-TAB")?.();
    keyboard.handlers.get("keydown-SPACE")?.();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("destroys its objects and detaches keyboard handlers", () => {
    const { scene, keyboard } = createScene();
    const { card } = createCard(scene, "available");

    card.destroy();
    for (const object of mockRegistry) {
      expect(object.destroy).toHaveBeenCalled();
    }
    expect(keyboard.off).toHaveBeenCalledWith("keydown-TAB", expect.any(Function));
  });
});
