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

/** The panel rectangle (the full-width first rectangle the card draws). */
function panelObject(): MockObject {
  const object = mockRegistry.find(
    (candidate) => candidate.kind === "rectangle" && candidate.args?.[2] === 560,
  );
  if (!object) throw new Error("panel was not created");
  return object;
}

/** Fires the card's own pointerdown handler (press feedback registers a second). */
function pressDismiss(): void {
  const entry = dismissObject().allHandlers.find((handler) => handler.name === "pointerdown");
  entry?.cb();
}

/** Fires the card's own pointerdown handler on the guide control. */
function pressGuide(): void {
  const object = mockRegistry.find(
    (candidate) => candidate.kind === "text" && candidate.args?.[2] === "Open parent guide",
  );
  if (!object) throw new Error("guide control was not created");
  const entry = object.allHandlers.find((handler) => handler.name === "pointerdown");
  entry?.cb();
}

function createCard(
  scene: MockScene,
  voiceStatus: "pending" | "available" | "unavailable",
  selectedVoiceLabel?: string,
  options?: { onOpenGuide?: () => void },
): { card: ParentGuideCard; onDismiss: ReturnType<typeof vi.fn> } {
  const onDismiss = vi.fn();
  const card = new ParentGuideCard(scene as unknown as Phaser.Scene, {
    x: 512,
    y: 200,
    voiceStatus,
    selectedVoiceLabel,
    onOpenGuide: options?.onOpenGuide,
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

  it("makes the panel an interactive sink created before its controls", () => {
    const { scene } = createScene();
    createCard(scene, "available", undefined, { onOpenGuide: vi.fn() });

    const panel = panelObject();
    expect(panel.setInteractive).toHaveBeenCalled();
    expect(mockRegistry.indexOf(panel)).toBeLessThan(mockRegistry.indexOf(dismissObject()));
  });

  it("swallows panel-body presses without activating the card controls", () => {
    const { scene } = createScene();
    const onOpenGuide = vi.fn();
    const { onDismiss } = createCard(scene, "available", undefined, { onOpenGuide });

    const panel = panelObject();
    for (const name of ["pointerdown", "pointerup"]) {
      const entry = panel.allHandlers.find((handler) => handler.name === name);
      expect(entry, `panel ${name} handler`).toBeDefined();
      entry?.cb();
    }
    expect(onDismiss).not.toHaveBeenCalled();
    expect(onOpenGuide).not.toHaveBeenCalled();
  });

  it("keeps the guide card's controls clear of chip, toast and tile centres", () => {
    const { scene } = createScene();
    const onOpenGuide = vi.fn();
    const { card } = createCard(scene, "available", undefined, { onOpenGuide });

    // createCard centres the card at y=200 with the 240px guide layout, so
    // the panel top is at 80. At its Hub placement (panel top y=4) the chip
    // centres sit 62px below the panel top (y=66), the toast dismiss
    // centres 136px below it (y=140) and the first tile row's centres 162px
    // below it (y=166); the controls' hit boxes must clear all three, or a
    // tap aimed at a chip, a toast button or a tile lands on the card.
    const panelTop = 200 - 240 / 2;
    const guide = card.guidePoint();
    if (!guide) throw new Error("guide control was not created");
    const hitHeight = 64;
    for (const centreY of [guide.y, card.dismissPoint().y]) {
      expect(centreY - panelTop - hitHeight / 2).toBeGreaterThan(62);
      expect(centreY - panelTop + hitHeight / 2).toBeLessThan(136);
    }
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

  it("draws no guide button unless onOpenGuide is supplied", () => {
    const { scene } = createScene();
    const { card } = createCard(scene, "available");

    expect(drawnTexts()).not.toContain("Open parent guide");
    expect(card.guidePoint()).toBeNull();
    expect(card.e2eState().guideButton).toBeNull();
  });

  it("draws a labelled guide button that fires onOpenGuide once", () => {
    const { scene } = createScene();
    const onOpenGuide = vi.fn();
    const { card, onDismiss } = createCard(scene, "available", undefined, { onOpenGuide });

    expect(drawnTexts()).toContain("Open parent guide");
    expect(card.guidePoint()).not.toBeNull();

    pressGuide();
    pressGuide();
    expect(onOpenGuide).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("publishes its copy and control centres for the bridge", () => {
    const { scene } = createScene();
    const { card } = createCard(scene, "pending", undefined, { onOpenGuide: vi.fn() });

    expect(card.e2eState()).toEqual({
      gesture: "Hold Settings for three seconds to open parent settings.",
      voiceLine: "Checking for a voice…",
      guideButton: card.guidePoint(),
      dismissButton: card.dismissPoint(),
    });
  });

  it("cycles keyboard focus guide → dismiss and activates the focused one", () => {
    const { scene, keyboard } = createScene();
    const onOpenGuide = vi.fn();
    const { card, onDismiss } = createCard(scene, "available", undefined, { onOpenGuide });

    keyboard.handlers.get("keydown-TAB")?.();
    expect(card.hasKeyboardFocus()).toBe(true);
    keyboard.handlers.get("keydown-ENTER")?.();
    expect(onOpenGuide).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();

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
