/**
 * Shared doubles for the SettingsPanel test files, extracted verbatim from
 * SettingsPanel.test.ts when it was split by subject (Phase 4): the fake
 * install tracker and the mock scene factory every split file builds on.
 */
import type { InstallTracker, InstallTrackerDeps, InstallUiState } from "../../utils/pwaInstall";

/** Creates a fake install tracker in the given state for SettingsPanel tests. */
export function createFakeInstallTracker(state: InstallUiState): InstallTracker {
  return {
    getState: vi.fn(() => state),
    prompt: vi.fn().mockResolvedValue(true),
    destroy: vi.fn(),
  };
}

export type InstallListenerMap = Map<string, (event: unknown) => void>;

/** Browser wiring for a real install tracker, with its listeners addressable. */
export function createTrackerDeps(): {
  deps: InstallTrackerDeps;
  listeners: InstallListenerMap;
  promptEvent: { preventDefault: () => void; prompt: () => Promise<void> };
} {
  const listeners: InstallListenerMap = new Map();
  const promptEvent = { preventDefault: vi.fn(), prompt: vi.fn(() => Promise.resolve()) };
  return {
    deps: {
      userAgent: "Android Chrome",
      isStandalone: () => false,
      addEventListener: (type, listener) => {
        listeners.set(type, listener);
      },
      removeEventListener: vi.fn((type: string) => {
        listeners.delete(type);
      }),
    },
    listeners,
    promptEvent,
  };
}

/** Fires beforeinstallprompt at whatever listener the wiring currently holds. */
export function emitBeforeInstallPrompt(
  listeners: InstallListenerMap,
  promptEvent: { preventDefault: () => void; prompt: () => Promise<void> },
): void {
  const listener = listeners.get("beforeinstallprompt");
  if (!listener) throw new Error("Expected beforeinstallprompt listener");
  listener(promptEvent);
}

export type MockFn = ReturnType<typeof vi.fn>;

export interface MockGameObject {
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

export interface MockScene {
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

export function createGameObject(): MockGameObject {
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

/** A graphics double for the album page's dashed empty-slot rings. */
export function createGraphicsObject(): MockGameObject {
  return Object.assign(createGameObject(), {
    arc: vi.fn(),
    beginPath: vi.fn(),
    lineStyle: vi.fn(),
    setPosition: vi.fn(),
    strokePath: vi.fn(),
  });
}

/** Counts how many handlers were registered for an event on a mock object. */
export function listenerCount(object: MockGameObject, event: string): number {
  return object.on.mock.calls.filter(([name]) => name === event).length;
}

/** Finds a text object whose label starts with the given prefix. */
export function findTextStartingWith(scene: MockScene, prefix: string): MockGameObject | undefined {
  const callIndex = scene.add.text.mock.calls.findIndex(
    (call) => typeof call[2] === "string" && (call[2] as string).startsWith(prefix),
  );
  if (callIndex < 0) return undefined;
  return scene.add.text.mock.results[callIndex]?.value as MockGameObject | undefined;
}

export interface RectWithArgs {
  args?: unknown[];
  object: MockGameObject;
}

/** Returns every created rectangle together with its constructor arguments. */
export function getRectangles(scene: MockScene): RectWithArgs[] {
  return scene.add.rectangle.mock.results.map((result, index) => ({
    args: scene.add.rectangle.mock.calls[index] as unknown[],
    object: result.value as MockGameObject,
  }));
}

export function triggerPointerdown(object: MockGameObject): void {
  const callback = object.on.mock.calls.find(([event]) => event === "pointerdown")?.[1] as
    | (() => void)
    | undefined;
  if (!callback) throw new Error("Expected pointerdown handler");
  callback();
}

/** Finds the display object created by the first text call with the given label. */
export function findTextByLabel(scene: MockScene, label: string): MockGameObject | undefined {
  const callIndex = scene.add.text.mock.calls.findIndex((call) => call[2] === label);
  if (callIndex < 0) return undefined;
  return scene.add.text.mock.results[callIndex]?.value as MockGameObject | undefined;
}

export interface HitRect {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/**
 * Reads the hit-area config a text object was given, failing loudly when the
 * control is not interactive at all.
 */
export function configOf(object: MockGameObject): {
  hitArea: { height: number; width: number; x: number; y: number };
  hitAreaCallback: (area: unknown, localX: number, localY: number, object: unknown) => boolean;
} {
  const config = object.setInteractive.mock.calls[0]?.[0] as
    | {
        hitArea: { height: number; width: number; x: number; y: number };
        hitAreaCallback: (
          area: unknown,
          localX: number,
          localY: number,
          object: unknown,
        ) => boolean;
      }
    | undefined;
  if (!config?.hitAreaCallback) throw new Error("No custom hit area callback");
  return config;
}

/**
 * Answers the engine's own question for a point in scene space: it adds the
 * display origin to the local pointer before calling the callback, exactly as
 * `InputManager.pointWithinHitArea` does, so a band that only looks right
 * relative to the object's centre fails here.
 */
export function engineHits(
  config: ReturnType<typeof configOf>,
  objectX: number,
  objectY: number,
  displayOriginX: number,
  displayOriginY: number,
  pointX: number,
  pointY: number,
): boolean {
  return config.hitAreaCallback(
    config.hitArea,
    pointX - objectX + displayOriginX,
    pointY - objectY + displayOriginY,
    { displayOriginX, displayOriginY },
  );
}

/**
 * Answers the engine's question for a scaled image: the pointer is translated
 * into the object's local frame through `TransformXY`, which divides by scale,
 * before `pointWithinHitArea` adds the (unscaled) displayOrigin.
 */
export function engineHitsScaled(
  config: ReturnType<typeof configOf>,
  objectX: number,
  objectY: number,
  scale: number,
  displayOriginX: number,
  displayOriginY: number,
  pointX: number,
  pointY: number,
): boolean {
  return config.hitAreaCallback(
    config.hitArea,
    (pointX - objectX) / scale + displayOriginX,
    (pointY - objectY) / scale + displayOriginY,
    { displayOriginX, displayOriginY },
  );
}

/** Scene-space position arguments of the text call that created the object. */
export function textCallArgs(scene: MockScene, object: MockGameObject): [number, number] {
  const index = scene.add.text.mock.results.findIndex((result) => result.value === object);
  if (index < 0) throw new Error("Object was not created by scene.add.text");
  return scene.add.text.mock.calls[index] as unknown as [number, number];
}

/** Scene-space position arguments of the image call that created the object. */
export function imageCallArgs(scene: MockScene, object: MockGameObject): [number, number] {
  const index = scene.add.image.mock.results.findIndex((result) => result.value === object);
  if (index < 0) throw new Error("Object was not created by scene.add.image");
  return scene.add.image.mock.calls[index] as unknown as [number, number];
}

/**
 * Resolves the custom hit area of the text object with the given label into
 * scene coordinates, using the object's own position and rectangle. Deriving
 * the geometry from the created objects (rather than from the layout
 * constants) is what lets a constant drift away from the layout fail here.
 */
export function hitRectFor(scene: MockScene, label: string): HitRect {
  const callIndex = scene.add.text.mock.calls.findIndex((call) => call[2] === label);
  if (callIndex < 0) throw new Error(`No text object labelled ${label}`);
  const [x, y] = scene.add.text.mock.calls[callIndex] as unknown as [number, number];
  const object = scene.add.text.mock.results[callIndex]?.value as MockGameObject;
  const config = object.setInteractive.mock.calls[0]?.[0] as
    | { hitArea: { height: number; width: number; x: number; y: number } }
    | undefined;
  if (!config?.hitArea) throw new Error(`No custom hit area on ${label}`);
  const { hitArea } = config;
  return {
    bottom: y + hitArea.y + hitArea.height,
    left: x + hitArea.x,
    right: x + hitArea.x + hitArea.width,
    top: y + hitArea.y,
  };
}

/** Finds the display object created by the LAST text call with the given label. */
export function findLastTextByLabel(scene: MockScene, label: string): MockGameObject | undefined {
  let lastIndex = -1;
  scene.add.text.mock.calls.forEach((call, index) => {
    if (call[2] === label) lastIndex = index;
  });
  if (lastIndex < 0) return undefined;
  return scene.add.text.mock.results[lastIndex]?.value as MockGameObject | undefined;
}

/** Returns every display object created by add.image with the given texture. */
export function findImagesByTexture(scene: MockScene, texture: string): MockGameObject[] {
  const images: MockGameObject[] = [];
  scene.add.image.mock.calls.forEach((call, index) => {
    if (call[2] === texture) {
      images.push(scene.add.image.mock.results[index]?.value as MockGameObject);
    }
  });
  return images;
}

export function createScene(): MockScene {
  return {
    add: {
      graphics: vi.fn(() => createGraphicsObject()),
      image: vi.fn(() => createGameObject()),
      // Captures constructor args so geometry-based assertions can identify shapes.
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
    // A real `delayedCall` would wait; the panel only needs its request recorded
    // so a test can fire the callback itself.
    time: { delayedCall: vi.fn() },
  };
}

/** The rendered extent a text object reports, as Phaser's `getBounds` does. */
export interface Bounds {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/** A text double that can report the extent of what it currently renders. */
export type MeasurableText = MockGameObject & { getBounds: () => Bounds };

/** Per-character advance of a 26 px Baloo label, near enough to lay one out. */
export const GLYPH_WIDTH = 13;
/** Line box of the panel's 26 px labels. */
export const LINE_HEIGHT = 34;

/**
 * Makes `scene.add.text` report rendered extents for the voice row's two
 * labels, the way Phaser's `Text` does, and leaves every other label on the
 * plain double. The extent follows `setText`, because cycling to another voice
 * changes the chip's width.
 */
export function measureVoiceText(scene: MockScene): void {
  scene.add.text.mockImplementation((x: number, y: number, label: string) => {
    const object = createGameObject() as MeasurableText;
    let rendered = label;
    object.setText.mockImplementation((next: string) => {
      rendered = next;
      return object;
    });
    if (label.startsWith("Voice:") || label === "Preview") {
      const width = (): number => rendered.length * GLYPH_WIDTH;
      object.getBounds = vi.fn(() => ({
        bottom: y + LINE_HEIGHT / 2,
        left: x - width() / 2,
        right: x + width() / 2,
        top: y - LINE_HEIGHT / 2,
      }));
    }
    return object;
  });
}

/**
 * Resolves a custom hit area into scene coordinates the way `centredHitArea`
 * intends: the callback subtracts the displayOrigin the engine adds, so the
 * rectangle is measured from the object's own position - the centre of an
 * origin-0.5 label - not from its top-left corner.
 */
export function measuredHitRect(object: MeasurableText): HitRect {
  const config = object.setInteractive.mock.calls.at(-1)?.[0] as
    | { hitArea: { height: number; width: number; x: number; y: number } }
    | undefined;
  if (!config?.hitArea) throw new Error("No custom hit area");
  const bounds = object.getBounds();
  const centreX = (bounds.left + bounds.right) / 2;
  const centreY = (bounds.top + bounds.bottom) / 2;
  const { hitArea } = config;
  return {
    bottom: centreY + hitArea.y + hitArea.height,
    left: centreX + hitArea.x,
    right: centreX + hitArea.x + hitArea.width,
    top: centreY + hitArea.y,
  };
}

/**
 * The args of a row card, by its 400x68 size. Defaults to the last row drawn;
 * a caller whose row is no longer last (Voice, since Pace was added) passes its
 * centre so the card under that control is the one measured.
 */
export function lastRowCard(scene: MockScene, centreY?: number): [number, number, number, number] {
  const cards = getRectangles(scene).filter(({ args }) => args?.[2] === 400 && args?.[3] === 68);
  const card =
    centreY === undefined ? cards.at(-1) : cards.find(({ args }) => args?.[1] === centreY);
  if (!card?.args) throw new Error("no row card");
  return card.args as [number, number, number, number];
}
