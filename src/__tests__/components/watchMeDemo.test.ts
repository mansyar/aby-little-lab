import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isSpeechSilent,
  WATCH_ME_HAND_TEXTURE_KEY,
  WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE,
  WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY,
  WatchMeDemo,
} from "../../components/WatchMeDemo";
import { displayScale } from "../../utils/textureTiers";
import { stubMatchMedia } from "../helpers/matchMediaStub";

type MockFn = ReturnType<typeof vi.fn>;

type VoiceStatusForTest = "pending" | "available" | "unavailable";

const hoisted = vi.hoisted(() => {
  const mockSettings = { sfxEnabled: true };
  const getSettingsMock = vi.fn(() => mockSettings);
  const voiceState = {
    status: "pending" as VoiceStatusForTest,
    listeners: new Set<(status: VoiceStatusForTest) => void>(),
    unsubscribe: vi.fn(() => {}),
  };
  const getVoiceAvailability = vi.fn(() => voiceState.status);
  const subscribeVoiceAvailability = vi.fn((listener: (status: VoiceStatusForTest) => void) => {
    voiceState.listeners.add(listener);
    return () => {
      voiceState.listeners.delete(listener);
      voiceState.unsubscribe();
    };
  });
  return {
    mockSettings,
    getSettingsMock,
    voiceState,
    unsubscribe: voiceState.unsubscribe,
    getVoiceAvailability,
    subscribeVoiceAvailability,
  };
});

vi.mock("../../utils/storage", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getSettings: () => hoisted.getSettingsMock(),
}));

vi.mock("../../audio/voiceAvailability", () => ({
  getVoiceAvailability: hoisted.getVoiceAvailability,
  subscribeVoiceAvailability: hoisted.subscribeVoiceAvailability,
}));

/** Flips the mocked voice availability and notifies live subscribers only. */
function flipVoiceAvailability(status: VoiceStatusForTest): void {
  hoisted.voiceState.status = status;
  for (const listener of [...hoisted.voiceState.listeners]) {
    listener(status);
  }
}

function setSfxEnabled(enabled: boolean): void {
  hoisted.mockSettings.sfxEnabled = enabled;
}

interface MockImage {
  x: number;
  y: number;
  key: string;
  scaleX: number;
  scaleY: number;
  handlers: Map<string, Array<() => void>>;
  setDisplaySize: MockFn;
  setOrigin: MockFn;
  setDepth: MockFn;
  setScale: MockFn;
  setPosition: MockFn;
  setAlpha: MockFn;
  setVisible: MockFn;
  setInteractive: MockFn;
  on: MockFn;
  off: MockFn;
  destroy: MockFn;
}

interface TweenConfig {
  targets?: unknown;
  x?: number;
  y?: number;
  alpha?: number;
  scale?: number;
  duration?: number;
  yoyo?: boolean;
  repeat?: number;
  onComplete?: () => void;
}

const BASE_SCALE = displayScale(WATCH_ME_HAND_TEXTURE_KEY, 96);

function createMockImage(): MockImage {
  const handlers = new Map<string, Array<() => void>>();
  const image: MockImage = {
    x: 0,
    y: 0,
    key: "",
    scaleX: 1,
    scaleY: 1,
    handlers,
    setDisplaySize: vi.fn(() => image),
    setOrigin: vi.fn(() => image),
    setDepth: vi.fn(() => image),
    setScale: vi.fn((scaleX: number, scaleY?: number) => {
      image.scaleX = scaleX;
      image.scaleY = scaleY ?? scaleX;
      return image;
    }),
    setPosition: vi.fn((x: number, y: number) => {
      image.x = x;
      image.y = y;
      return image;
    }),
    setAlpha: vi.fn(() => image),
    setVisible: vi.fn(() => image),
    setInteractive: vi.fn(() => image),
    on: vi.fn((event: string, handler: () => void) => {
      const list = handlers.get(event) ?? [];
      list.push(handler);
      handlers.set(event, list);
      return image;
    }),
    off: vi.fn((event: string, handler?: () => void) => {
      if (handler) {
        const list = handlers.get(event);
        if (list) {
          handlers.set(
            event,
            list.filter((candidate) => candidate !== handler),
          );
        }
      }
      return image;
    }),
    destroy: vi.fn(),
  };
  return image;
}

function createScene() {
  const images: MockImage[] = [];
  const image = createMockImage();
  images.push(image);
  let handClaimed = false;
  const tween = { stop: vi.fn(), remove: vi.fn() };
  const input = { on: vi.fn(), off: vi.fn() };
  const events = { on: vi.fn(), off: vi.fn() };
  const scene = {
    add: {
      image: vi.fn((x: number, y: number, key: string) => {
        let created: MockImage;
        if (!handClaimed) {
          handClaimed = true;
          created = image;
        } else {
          created = createMockImage();
          images.push(created);
        }
        created.x = x;
        created.y = y;
        created.key = key;
        return created;
      }),
    },
    tweens: { add: vi.fn(() => tween) },
    input,
    events,
  };
  return {
    scene: scene as never,
    image,
    images,
    tween,
    input,
    events,
    tweensAdd: scene.tweens.add,
  };
}

/** Fires a mock image's registered pointerdown handlers (e.g. a glyph tap). */
function tapImage(target: MockImage): void {
  for (const handler of [...(target.handlers.get("pointerdown") ?? [])]) {
    handler();
  }
}

function tweenConfigs(tweensAdd: MockFn): TweenConfig[] {
  return tweensAdd.mock.calls.map((call: readonly unknown[]) => call[0] as TweenConfig);
}

function completeStage(tweensAdd: MockFn, index: number): void {
  tweenConfigs(tweensAdd)[index].onComplete?.();
}

function pointerDownHandler(input: { on: MockFn }): () => void {
  const call = input.on.mock.calls.find((entry: readonly unknown[]) => entry[0] === "pointerdown");
  return call?.[1] as () => void;
}

describe("WatchMeDemo", () => {
  let unstub: (() => void) | null = null;

  const stubReducedMotion = (reduced: boolean): void => {
    unstub = stubMatchMedia(reduced);
  };

  beforeEach(() => {
    hoisted.mockSettings.sfxEnabled = true;
    hoisted.getSettingsMock.mockImplementation(() => hoisted.mockSettings);
    hoisted.voiceState.status = "pending";
    hoisted.voiceState.listeners.clear();
    hoisted.unsubscribe.mockClear();
  });

  afterEach(() => {
    unstub?.();
    unstub = null;
  });

  it("creates a hidden, non-interactive ghost hand at the speaker-button size", () => {
    const { scene, image, input } = createScene();
    const demo = new WatchMeDemo(scene);

    expect(WATCH_ME_HAND_TEXTURE_KEY).toBe("icon_hand");
    expect(demo.hand).toBe(image);
    expect(image.key).toBe("icon_hand");
    expect(image.setDisplaySize).toHaveBeenCalledWith(96, 96);
    expect(image.setVisible).toHaveBeenCalledWith(false);
    expect(image.setAlpha).toHaveBeenCalledWith(0);
    expect(image.setInteractive).not.toHaveBeenCalled();
    expect(demo.isPlaying).toBe(false);
    expect(demo.tryConsumeTap()).toBe(false);
    expect(input.on).not.toHaveBeenCalled();
  });

  it("glides to the target, presses it, then fades out and completes", async () => {
    stubReducedMotion(false);
    const { scene, image, input, tweensAdd } = createScene();
    const onFinished = vi.fn();
    const demo = new WatchMeDemo(scene, { onFinished });

    const result = demo.play({ x: 300, y: 200 });

    expect(demo.isPlaying).toBe(true);
    // Enters from the neutral lower-right offset, invisible, fading in.
    expect(image.setPosition).toHaveBeenCalledWith(440, 360);
    expect(image.setAlpha).toHaveBeenCalledWith(0);
    const glide = tweenConfigs(tweensAdd)[0];
    expect(glide).toMatchObject({ x: 300, y: 200, alpha: 1, duration: 600 });
    expect(glide.targets).toBe(image);
    expect(input.on).toHaveBeenCalledWith("pointerdown", expect.any(Function));

    completeStage(tweensAdd, 0);
    expect(tweenConfigs(tweensAdd)[1]).toMatchObject({
      scale: BASE_SCALE * 0.85,
      yoyo: true,
      repeat: 1,
    });

    completeStage(tweensAdd, 1);
    expect(tweenConfigs(tweensAdd)[2]).toMatchObject({ alpha: 0, duration: 220 });

    completeStage(tweensAdd, 2);
    await expect(result).resolves.toBe("completed");
    expect(demo.isPlaying).toBe(false);
    expect(onFinished).toHaveBeenCalledWith("completed");
    expect(image.setVisible).toHaveBeenCalledWith(false);
    expect(input.off).toHaveBeenCalledWith("pointerdown", expect.any(Function));
  });

  it("reads the target from a provider and defensively copies the point", async () => {
    stubReducedMotion(false);
    const { scene, tweensAdd } = createScene();
    const demo = new WatchMeDemo(scene);
    const point = { x: 300, y: 200 };

    const result = demo.play({ getWatchMeDemoPoint: () => point });
    point.x = 999;
    point.y = 999;

    expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 300, y: 200 });

    demo.stop();
    await expect(result).resolves.toBe("stopped");
  });

  it("resolves stopped without playing when the target is unusable", async () => {
    const { scene, tweensAdd } = createScene();
    const demo = new WatchMeDemo(scene);

    await expect(demo.play({ getWatchMeDemoPoint: () => null })).resolves.toBe("stopped");
    await expect(demo.play({ x: Number.NaN, y: 10 })).resolves.toBe("stopped");

    expect(demo.isPlaying).toBe(false);
    expect(tweensAdd).not.toHaveBeenCalled();
  });

  it("under reduced motion appears at the target with a scale pulse and no travel", async () => {
    stubReducedMotion(true);
    const { scene, image, tweensAdd } = createScene();
    const demo = new WatchMeDemo(scene);

    const result = demo.play({ x: 300, y: 200 });

    expect(image.setPosition).toHaveBeenCalledWith(300, 200);
    expect(image.x).toBe(300);
    expect(image.y).toBe(200);
    expect(tweenConfigs(tweensAdd)[0]).toMatchObject({
      scale: BASE_SCALE * 1.12,
      yoyo: true,
      repeat: 1,
    });

    completeStage(tweensAdd, 0);
    expect(tweenConfigs(tweensAdd)[1]).toMatchObject({ alpha: 0, duration: 180 });

    for (const config of tweenConfigs(tweensAdd)) {
      expect(config).not.toHaveProperty("x");
      expect(config).not.toHaveProperty("y");
    }

    completeStage(tweensAdd, 1);
    await expect(result).resolves.toBe("completed");
    expect(demo.isPlaying).toBe(false);
  });

  it("consumes a tap via tryConsumeTap so the answer handler never fires", async () => {
    stubReducedMotion(false);
    const { scene, tween, tweensAdd } = createScene();
    const onTapConsumed = vi.fn();
    const demo = new WatchMeDemo(scene, { onTapConsumed });
    const answer = vi.fn();
    const sceneTap = (): void => {
      if (!demo.tryConsumeTap()) {
        answer();
      }
    };

    const result = demo.play({ x: 300, y: 200 });
    sceneTap();

    expect(answer).not.toHaveBeenCalled();
    expect(onTapConsumed).toHaveBeenCalledTimes(1);
    expect(tween.remove).toHaveBeenCalled();
    expect(demo.isPlaying).toBe(false);
    await expect(result).resolves.toBe("skipped");
    // The demo's own listener firing for the same tap must not double-report.
    expect(demo.tryConsumeTap()).toBe(false);
    expect(tweensAdd).toHaveBeenCalledTimes(1);
  });

  it("ends the demo from its own scene-input listener when the scene does not gate", async () => {
    stubReducedMotion(false);
    const { scene, input } = createScene();
    const onTapConsumed = vi.fn();
    const demo = new WatchMeDemo(scene, { onTapConsumed });

    const result = demo.play({ x: 300, y: 200 });
    pointerDownHandler(input)();

    expect(onTapConsumed).toHaveBeenCalledTimes(1);
    expect(demo.isPlaying).toBe(false);
    await expect(result).resolves.toBe("skipped");
  });

  it("stop ends the demo silently without a tap-consumed signal", async () => {
    stubReducedMotion(false);
    const { scene, input } = createScene();
    const onTapConsumed = vi.fn();
    const onFinished = vi.fn();
    const demo = new WatchMeDemo(scene, { onTapConsumed, onFinished });

    const result = demo.play({ x: 300, y: 200 });
    demo.stop();

    await expect(result).resolves.toBe("stopped");
    expect(onTapConsumed).not.toHaveBeenCalled();
    expect(onFinished).toHaveBeenCalledWith("stopped");
    expect(demo.isPlaying).toBe(false);
    expect(input.off).toHaveBeenCalledWith("pointerdown", expect.any(Function));

    demo.stop();
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("destroy mid-play kills tweens and listeners, resolves stopped, and is idempotent", async () => {
    stubReducedMotion(false);
    const { scene, image, tween, input, events, tweensAdd } = createScene();
    const onFinished = vi.fn();
    const demo = new WatchMeDemo(scene, { onFinished });

    const result = demo.play({ x: 300, y: 200 });
    demo.destroy();

    await expect(result).resolves.toBe("stopped");
    expect(onFinished).not.toHaveBeenCalled();
    expect(tween.remove).toHaveBeenCalled();
    expect(input.off).toHaveBeenCalledWith("pointerdown", expect.any(Function));
    expect(events.off).toHaveBeenCalledWith("shutdown", expect.any(Function));
    expect(image.destroy).toHaveBeenCalledTimes(1);
    expect(demo.isPlaying).toBe(false);

    demo.destroy();
    expect(image.destroy).toHaveBeenCalledTimes(1);

    await expect(demo.play({ x: 1, y: 1 })).resolves.toBe("stopped");
    expect(tweensAdd).toHaveBeenCalledTimes(1);
  });

  it("destroys itself on the scene shutdown event", () => {
    const { scene, image, events } = createScene();
    const demo = new WatchMeDemo(scene);
    const call = events.on.mock.calls.find((entry: readonly unknown[]) => entry[0] === "shutdown");
    const onShutdown = call?.[1] as () => void;

    onShutdown();

    expect(image.destroy).toHaveBeenCalledTimes(1);
    expect(demo.isPlaying).toBe(false);
  });

  it("a second play stops the current run and demonstrates the new target", async () => {
    stubReducedMotion(false);
    const { scene, tweensAdd } = createScene();
    const demo = new WatchMeDemo(scene);

    const first = demo.play({ x: 100, y: 100 });
    const second = demo.play({ x: 400, y: 300 });

    await expect(first).resolves.toBe("stopped");
    expect(demo.isPlaying).toBe(true);
    expect(tweenConfigs(tweensAdd).at(-1)).toMatchObject({ x: 400, y: 300 });

    demo.stop();
    await expect(second).resolves.toBe("stopped");
  });

  describe("waypoint path form", () => {
    const PATH = [
      { x: 100, y: 100 },
      { x: 300, y: 200 },
      { x: 500, y: 200 },
    ];

    it("glides, presses, travels each waypoint, presses at the final point, then fades", async () => {
      stubReducedMotion(false);
      const { scene, image, tweensAdd } = createScene();
      const onFinished = vi.fn();
      const demo = new WatchMeDemo(scene, { onFinished });

      const result = demo.playPath(PATH);

      expect(demo.isPlaying).toBe(true);
      // Enters from the neutral lower-right offset of the first point.
      expect(image.setPosition).toHaveBeenCalledWith(240, 260);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 100, y: 100, alpha: 1, duration: 600 });

      completeStage(tweensAdd, 0);
      expect(tweenConfigs(tweensAdd)[1]).toMatchObject({
        scale: BASE_SCALE * 0.85,
        yoyo: true,
        repeat: 1,
      });

      completeStage(tweensAdd, 1);
      expect(tweenConfigs(tweensAdd)[2]).toMatchObject({ x: 300, y: 200, duration: 400 });
      expect(tweenConfigs(tweensAdd)[2]).not.toHaveProperty("alpha");

      completeStage(tweensAdd, 2);
      expect(tweenConfigs(tweensAdd)[3]).toMatchObject({ x: 500, y: 200, duration: 400 });

      completeStage(tweensAdd, 3);
      expect(tweenConfigs(tweensAdd)[4]).toMatchObject({
        scale: BASE_SCALE * 0.85,
        yoyo: true,
        repeat: 1,
      });

      completeStage(tweensAdd, 4);
      expect(tweenConfigs(tweensAdd)[5]).toMatchObject({ alpha: 0, duration: 220 });

      completeStage(tweensAdd, 5);
      await expect(result).resolves.toBe("completed");
      expect(demo.isPlaying).toBe(false);
      expect(onFinished).toHaveBeenCalledWith("completed");
    });

    it("reads a provider path and defensively copies every point", async () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      const points = [
        { x: 100, y: 100 },
        { x: 400, y: 300 },
      ];

      const result = demo.playPath({ getWatchMeDemoPath: () => points });
      points[0].x = 999;
      points[1].x = 888;
      points.push({ x: 1, y: 1 });

      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 100, y: 100 });
      completeStage(tweensAdd, 0);
      completeStage(tweensAdd, 1);
      expect(tweenConfigs(tweensAdd)[2]).toMatchObject({ x: 400, y: 300 });

      demo.stop();
      await expect(result).resolves.toBe("stopped");
    });

    it("a single-point path is exactly the tap form", async () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      const result = demo.playPath([{ x: 300, y: 200 }]);

      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 300, y: 200, alpha: 1, duration: 600 });
      completeStage(tweensAdd, 0);
      expect(tweenConfigs(tweensAdd)[1]).toMatchObject({ scale: BASE_SCALE * 0.85 });
      completeStage(tweensAdd, 1);
      expect(tweenConfigs(tweensAdd)[2]).toMatchObject({ alpha: 0, duration: 220 });
      completeStage(tweensAdd, 2);

      await expect(result).resolves.toBe("completed");
      expect(tweenConfigs(tweensAdd)).toHaveLength(3);
    });

    it("resolves stopped quietly for empty, null, non-finite, and throwing paths", async () => {
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      await expect(demo.playPath([])).resolves.toBe("stopped");
      await expect(demo.playPath({ getWatchMeDemoPath: () => null })).resolves.toBe("stopped");
      await expect(
        demo.playPath([
          { x: 100, y: 100 },
          { x: Number.NaN, y: 5 },
        ]),
      ).resolves.toBe("stopped");
      await expect(
        demo.playPath({
          getWatchMeDemoPath: () => {
            throw new Error("boom");
          },
        }),
      ).resolves.toBe("stopped");

      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();
    });

    it("calling playPath while a tap plays stops the tap run, and play stops a path run", async () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      const tapResult = demo.play({ x: 300, y: 200 });
      const pathResult = demo.playPath(PATH);
      await expect(tapResult).resolves.toBe("stopped");
      expect(tweenConfigs(tweensAdd)[1]).toMatchObject({ x: 100, y: 100 });

      const nextTap = demo.play({ x: 600, y: 400 });
      await expect(pathResult).resolves.toBe("stopped");
      expect(tweenConfigs(tweensAdd)[2]).toMatchObject({ x: 600, y: 400 });

      demo.stop();
      await expect(nextTap).resolves.toBe("stopped");
    });

    it("consumes a tap mid-travel through the scene-input listener", async () => {
      stubReducedMotion(false);
      const { scene, input, tweensAdd } = createScene();
      const onTapConsumed = vi.fn();
      const demo = new WatchMeDemo(scene, { onTapConsumed });

      const result = demo.playPath(PATH);
      completeStage(tweensAdd, 0);
      completeStage(tweensAdd, 1);
      expect(tweenConfigs(tweensAdd)[2]).toMatchObject({ x: 300, y: 200 });

      pointerDownHandler(input)();

      await expect(result).resolves.toBe("skipped");
      expect(onTapConsumed).toHaveBeenCalledTimes(1);
      expect(demo.isPlaying).toBe(false);
      expect(demo.tryConsumeTap()).toBe(false);
    });

    it("under reduced motion appears at the final point with no x/y travel tweens", async () => {
      stubReducedMotion(true);
      const { scene, image, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      const result = demo.playPath(PATH);

      expect(image.setPosition).toHaveBeenCalledWith(500, 200);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({
        scale: BASE_SCALE * 1.12,
        yoyo: true,
        repeat: 1,
      });

      completeStage(tweensAdd, 0);
      expect(tweenConfigs(tweensAdd)[1]).toMatchObject({ alpha: 0, duration: 180 });

      for (const config of tweenConfigs(tweensAdd)) {
        expect(config).not.toHaveProperty("x");
        expect(config).not.toHaveProperty("y");
      }

      completeStage(tweensAdd, 1);
      await expect(result).resolves.toBe("completed");
      expect(demo.isPlaying).toBe(false);
    });
  });

  describe("silent trigger", () => {
    it("isSpeechSilent is true only for sfx off or unavailable, never pending", () => {
      setSfxEnabled(true);
      hoisted.voiceState.status = "pending";
      expect(isSpeechSilent()).toBe(false);

      hoisted.voiceState.status = "available";
      expect(isSpeechSilent()).toBe(false);

      hoisted.voiceState.status = "unavailable";
      expect(isSpeechSilent()).toBe(true);

      setSfxEnabled(false);
      hoisted.voiceState.status = "available";
      expect(isSpeechSilent()).toBe(true);

      hoisted.voiceState.status = "pending";
      expect(isSpeechSilent()).toBe(true);
    });

    it("autoplays exactly once at arm when the sfx toggle is off", () => {
      stubReducedMotion(false);
      setSfxEnabled(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay({ x: 300, y: 200 });

      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 300, y: 200 });
      expect(demo.checkSilentAutoplay()).toBe(false);
      flipVoiceAvailability("unavailable");
      expect(tweensAdd).toHaveBeenCalledTimes(1);
      demo.destroy();
    });

    it("autoplays exactly once at arm when voice is unavailable", () => {
      stubReducedMotion(false);
      hoisted.voiceState.status = "unavailable";
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay({ x: 300, y: 200 });

      expect(demo.isPlaying).toBe(true);
      expect(demo.checkSilentAutoplay()).toBe(false);
      expect(tweensAdd).toHaveBeenCalledTimes(1);
      demo.destroy();
    });

    it("never autoplays while pending, and a flip to available stays quiet", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay({ x: 300, y: 200 });
      expect(demo.isPlaying).toBe(false);
      expect(demo.checkSilentAutoplay()).toBe(false);

      flipVoiceAvailability("available");
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();
      demo.destroy();
    });

    it("autoplays when a pending voice settles to unavailable before the first answer", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay({ x: 300, y: 200 });
      expect(demo.isPlaying).toBe(false);

      flipVoiceAvailability("unavailable");

      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 300, y: 200 });
      // The flip starter consumed the gate: a later flip back cannot replay it.
      demo.stop();
      flipVoiceAvailability("available");
      flipVoiceAvailability("unavailable");
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).toHaveBeenCalledTimes(1);
      demo.destroy();
    });

    it("never autoplays when voiced (available with sfx on)", () => {
      stubReducedMotion(false);
      hoisted.voiceState.status = "available";
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay({ x: 300, y: 200 });

      expect(demo.isPlaying).toBe(false);
      expect(demo.checkSilentAutoplay()).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();
      demo.destroy();
    });

    it("a first answer given before the voice settles blocks autoplay and unsubscribes", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay({ x: 300, y: 200 });
      demo.notifyFirstAnswerGiven();

      expect(hoisted.unsubscribe).toHaveBeenCalledTimes(1);
      expect(hoisted.voiceState.listeners.size).toBe(0);

      flipVoiceAvailability("unavailable");
      expect(demo.isPlaying).toBe(false);
      expect(demo.checkSilentAutoplay()).toBe(false);
      demo.armSilentAutoplay({ x: 1, y: 1 });
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();
      demo.destroy();
    });

    it("a fresh instance (new scene entry) may autoplay again", () => {
      stubReducedMotion(false);
      setSfxEnabled(false);
      const first = createScene();
      const firstDemo = new WatchMeDemo(first.scene);
      firstDemo.armSilentAutoplay({ x: 100, y: 100 });
      expect(firstDemo.isPlaying).toBe(true);
      firstDemo.destroy();

      const second = createScene();
      const secondDemo = new WatchMeDemo(second.scene);
      secondDemo.armSilentAutoplay({ x: 200, y: 150 });

      expect(secondDemo.isPlaying).toBe(true);
      expect(tweenConfigs(second.tweensAdd)[0]).toMatchObject({ x: 200, y: 150 });
      secondDemo.destroy();
    });

    it("teardown unsubscribes: no flip can start a demo after destroy", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay({ x: 300, y: 200 });
      expect(hoisted.voiceState.listeners.size).toBe(1);

      demo.destroy();
      expect(hoisted.unsubscribe).toHaveBeenCalledTimes(1);
      expect(hoisted.voiceState.listeners.size).toBe(0);

      flipVoiceAvailability("unavailable");
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();
      expect(demo.checkSilentAutoplay()).toBe(false);
    });

    it("scene shutdown unsubscribes the voice flip listener", () => {
      const { scene, events } = createScene();
      const demo = new WatchMeDemo(scene);
      demo.armSilentAutoplay({ x: 300, y: 200 });
      const call = events.on.mock.calls.find(
        (entry: readonly unknown[]) => entry[0] === "shutdown",
      );
      const onShutdown = call?.[1] as () => void;

      onShutdown();

      expect(hoisted.unsubscribe).toHaveBeenCalledTimes(1);
      expect(hoisted.voiceState.listeners.size).toBe(0);
    });

    it("a manual play before settling suppresses the pending flip autoplay", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      demo.armSilentAutoplay({ x: 300, y: 200 });

      void demo.play({ x: 300, y: 200 });
      expect(hoisted.unsubscribe).toHaveBeenCalledTimes(1);
      demo.stop();

      flipVoiceAvailability("unavailable");
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).toHaveBeenCalledTimes(1);
      demo.destroy();
    });

    it("stays armed when the armed target is initially unusable, then fires on a later check", () => {
      stubReducedMotion(false);
      setSfxEnabled(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      let point: { x: number; y: number } | null = null;

      demo.armSilentAutoplay({ getWatchMeDemoPoint: () => point });
      expect(demo.isPlaying).toBe(false);
      expect(demo.checkSilentAutoplay()).toBe(false);
      expect(hoisted.voiceState.listeners.size).toBe(1);

      point = { x: 320, y: 210 };
      expect(demo.checkSilentAutoplay()).toBe(true);
      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 320, y: 210 });
      demo.destroy();
    });

    it("autoplays a fixed path when speech is silent", () => {
      stubReducedMotion(false);
      setSfxEnabled(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);

      demo.armSilentAutoplay([
        { x: 100, y: 100 },
        { x: 400, y: 300 },
      ]);

      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 100, y: 100 });
      demo.destroy();
    });

    it("autoplays a live path provider when a pending voice settles unavailable", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      let path: Array<{ x: number; y: number }> | null = null;

      demo.armSilentAutoplay({ getWatchMeDemoPath: () => path });
      expect(demo.isPlaying).toBe(false);

      path = [
        { x: 120, y: 140 },
        { x: 420, y: 320 },
      ];
      flipVoiceAvailability("unavailable");

      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 120, y: 140 });
      demo.destroy();
    });

    it("stays armed for an unusable path, then fires on a later check", () => {
      stubReducedMotion(false);
      setSfxEnabled(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      let path: Array<{ x: number; y: number }> | null = null;

      demo.armSilentAutoplay({ getWatchMeDemoPath: () => path });
      expect(demo.isPlaying).toBe(false);
      expect(demo.checkSilentAutoplay()).toBe(false);
      expect(hoisted.voiceState.listeners.size).toBe(1);

      path = [
        { x: 150, y: 160 },
        { x: 450, y: 340 },
      ];
      expect(demo.checkSilentAutoplay()).toBe(true);
      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 150, y: 160 });
      demo.destroy();
    });

    it("prefers a usable provider path over its point, and falls back to the point when the path is unusable", () => {
      stubReducedMotion(false);
      setSfxEnabled(false);

      const first = createScene();
      const pathDemo = new WatchMeDemo(first.scene);
      pathDemo.armSilentAutoplay({
        getWatchMeDemoPoint: () => ({ x: 999, y: 999 }),
        getWatchMeDemoPath: () => [
          { x: 100, y: 100 },
          { x: 400, y: 300 },
        ],
      });
      expect(pathDemo.isPlaying).toBe(true);
      expect(tweenConfigs(first.tweensAdd)[0]).toMatchObject({ x: 100, y: 100 });
      pathDemo.destroy();

      const second = createScene();
      const pointDemo = new WatchMeDemo(second.scene);
      pointDemo.armSilentAutoplay({
        getWatchMeDemoPoint: () => ({ x: 320, y: 210 }),
        getWatchMeDemoPath: () => null,
      });
      expect(pointDemo.isPlaying).toBe(true);
      expect(tweenConfigs(second.tweensAdd)[0]).toMatchObject({ x: 320, y: 210 });
      pointDemo.destroy();
    });
  });

  describe("watch-again glyph", () => {
    it("creates an always-visible, textless, interactive glyph with a >=44px target", () => {
      const { scene, images } = createScene();
      const demo = new WatchMeDemo(scene);

      const glyph = demo.attachWatchAgainGlyph({
        x: 80,
        y: 520,
        getTarget: () => ({ x: 300, y: 200 }),
      });

      expect(WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY).toBe(WATCH_ME_HAND_TEXTURE_KEY);
      expect(WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE).toBeGreaterThanOrEqual(44);
      expect(glyph).toBe(images[1]);
      expect(demo.watchAgainGlyph).toBe(glyph);
      expect(images[1].key).toBe("icon_hand");
      expect(images[1]).toMatchObject({ x: 80, y: 520 });
      expect(images[1].setDisplaySize).toHaveBeenCalledWith(96, 96);
      expect(images[1].setOrigin).toHaveBeenCalledWith(0.5, 0.5);
      expect(images[1].setVisible).toHaveBeenCalledWith(true);
      // Engine default hit area (SpeakerButton pattern): setInteractive with no args.
      expect(images[1].setInteractive).toHaveBeenCalledTimes(1);
      expect(images[1].setInteractive).toHaveBeenCalledWith();
      demo.destroy();
    });

    it("tap replays the demo at the current target, read at tap time", () => {
      stubReducedMotion(false);
      const { scene, images, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      let point: { x: number; y: number } | null = { x: 300, y: 200 };
      const glyph = demo.attachWatchAgainGlyph({ x: 80, y: 520, getTarget: () => point });
      if (glyph === null) {
        throw new Error("glyph attach returned null");
      }

      point = { x: 420, y: 260 };
      tapImage(images[1]);

      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 420, y: 260 });
      demo.destroy();
    });

    it("tap during a playing demo is a no-op and never restarts it", () => {
      stubReducedMotion(false);
      const { scene, images, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      demo.attachWatchAgainGlyph({ x: 80, y: 520, getTarget: () => ({ x: 999, y: 999 }) });

      void demo.play({ x: 300, y: 200 });
      expect(demo.tryReplayWatchAgain()).toBe(false);
      tapImage(images[1]);

      expect(demo.isPlaying).toBe(true);
      expect(tweensAdd).toHaveBeenCalledTimes(1);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 300, y: 200 });
      demo.destroy();
    });

    it("tap during a round transition is a no-op", () => {
      stubReducedMotion(false);
      const { scene, images, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      let transitioning = true;
      demo.attachWatchAgainGlyph({
        x: 80,
        y: 520,
        getTarget: () => ({ x: 300, y: 200 }),
        isRoundTransitioning: () => transitioning,
      });

      tapImage(images[1]);
      expect(demo.tryReplayWatchAgain()).toBe(false);
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();

      transitioning = false;
      expect(demo.tryReplayWatchAgain()).toBe(true);
      expect(demo.isPlaying).toBe(true);
      demo.destroy();
    });

    it("tap with no usable current target is a no-op", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      let point: { x: number; y: number } | null = null;
      demo.attachWatchAgainGlyph({ x: 80, y: 520, getTarget: () => point });

      expect(demo.tryReplayWatchAgain()).toBe(false);

      point = { x: Number.NaN, y: 200 };
      expect(demo.tryReplayWatchAgain()).toBe(false);
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();
      demo.destroy();
    });

    it("a throwing target provider is a no-op, not a crash", () => {
      stubReducedMotion(false);
      const { scene, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      demo.attachWatchAgainGlyph({
        x: 80,
        y: 520,
        getTarget: () => {
          throw new Error("scene gone");
        },
      });

      expect(demo.tryReplayWatchAgain()).toBe(false);
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();
      demo.destroy();
    });

    it("tryReplayWatchAgain is false before any glyph is attached", () => {
      const { scene } = createScene();
      const demo = new WatchMeDemo(scene);

      expect(demo.watchAgainGlyph).toBeNull();
      expect(demo.tryReplayWatchAgain()).toBe(false);
      demo.destroy();
    });

    it("a glyph tap never answers the question underneath it", () => {
      stubReducedMotion(false);
      const { scene, images } = createScene();
      const demo = new WatchMeDemo(scene);
      const answer = vi.fn();
      const underlyingTap = (): void => {
        if (!demo.tryConsumeTap()) {
          answer();
        }
      };
      demo.attachWatchAgainGlyph({ x: 80, y: 520, getTarget: () => ({ x: 300, y: 200 }) });

      tapImage(images[1]);
      expect(demo.isPlaying).toBe(true);
      expect(answer).not.toHaveBeenCalled();

      // Even the scene-input gate while playing must not answer.
      underlyingTap();
      expect(answer).not.toHaveBeenCalled();

      // Control: once idle, the same underlying tap does answer.
      underlyingTap();
      expect(answer).toHaveBeenCalledTimes(1);
      demo.destroy();
    });

    it("a glyph replay suppresses a later pending silent autoplay", () => {
      stubReducedMotion(false);
      const { scene, images, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      demo.armSilentAutoplay({ x: 300, y: 200 });
      demo.attachWatchAgainGlyph({ x: 80, y: 520, getTarget: () => ({ x: 300, y: 200 }) });

      tapImage(images[1]);
      expect(demo.isPlaying).toBe(true);
      expect(hoisted.unsubscribe).toHaveBeenCalledTimes(1);
      demo.stop();

      flipVoiceAvailability("unavailable");
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).toHaveBeenCalledTimes(1);
      demo.destroy();
    });

    it("tap replays the waypoint path when getPath yields points, without reading the point target", () => {
      stubReducedMotion(false);
      const { scene, images, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      const getTarget = vi.fn(() => ({ x: 999, y: 999 }));
      demo.attachWatchAgainGlyph({
        x: 80,
        y: 520,
        getTarget,
        getPath: () => [
          { x: 100, y: 100 },
          { x: 400, y: 300 },
        ],
      });

      tapImage(images[1]);

      expect(getTarget).not.toHaveBeenCalled();
      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 100, y: 100 });
      completeStage(tweensAdd, 0);
      completeStage(tweensAdd, 1);
      expect(tweenConfigs(tweensAdd)[2]).toMatchObject({ x: 400, y: 300 });
      demo.destroy();
    });

    it("tap falls back to the point tap when getPath is empty or throws", () => {
      stubReducedMotion(false);
      const { scene, images, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      let throwing = false;
      demo.attachWatchAgainGlyph({
        x: 80,
        y: 520,
        getTarget: () => ({ x: 300, y: 200 }),
        getPath: () => {
          if (throwing) {
            throw new Error("boom");
          }
          return [];
        },
      });

      tapImage(images[1]);
      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[0]).toMatchObject({ x: 300, y: 200 });
      demo.stop();
      expect(demo.isPlaying).toBe(false);

      throwing = true;
      tapImage(images[1]);
      expect(demo.isPlaying).toBe(true);
      expect(tweenConfigs(tweensAdd)[1]).toMatchObject({ x: 300, y: 200 });
      demo.destroy();
    });

    it("re-attaching replaces (destroys) the previous glyph", () => {
      const { scene, images } = createScene();
      const demo = new WatchMeDemo(scene);

      const first = demo.attachWatchAgainGlyph({ x: 80, y: 520, getTarget: () => null });
      const second = demo.attachWatchAgainGlyph({ x: 120, y: 540, getTarget: () => null });

      expect(first).toBe(images[1]);
      expect(second).toBe(images[2]);
      expect(images[1].destroy).toHaveBeenCalledTimes(1);
      expect(demo.watchAgainGlyph).toBe(second);
      demo.destroy();
    });

    it("destroy tears down the glyph; taps and re-attach after destroy are no-ops", () => {
      stubReducedMotion(false);
      const { scene, images, tweensAdd } = createScene();
      const demo = new WatchMeDemo(scene);
      demo.attachWatchAgainGlyph({ x: 80, y: 520, getTarget: () => ({ x: 300, y: 200 }) });

      demo.destroy();
      expect(images[1].destroy).toHaveBeenCalledTimes(1);
      expect(demo.watchAgainGlyph).toBeNull();

      tapImage(images[1]);
      expect(demo.tryReplayWatchAgain()).toBe(false);
      expect(demo.isPlaying).toBe(false);
      expect(tweensAdd).not.toHaveBeenCalled();

      expect(demo.attachWatchAgainGlyph({ x: 1, y: 1, getTarget: () => null })).toBeNull();
      expect(images).toHaveLength(2);
    });
  });
});
