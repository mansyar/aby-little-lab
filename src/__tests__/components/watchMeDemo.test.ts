import { afterEach, describe, expect, it, vi } from "vitest";
import { WATCH_ME_HAND_TEXTURE_KEY, WatchMeDemo } from "../../components/WatchMeDemo";
import { displayScale } from "../../utils/textureTiers";
import { stubMatchMedia } from "../helpers/matchMediaStub";

type MockFn = ReturnType<typeof vi.fn>;

interface MockImage {
  x: number;
  y: number;
  key: string;
  setDisplaySize: MockFn;
  setOrigin: MockFn;
  setDepth: MockFn;
  setScale: MockFn;
  setPosition: MockFn;
  setAlpha: MockFn;
  setVisible: MockFn;
  setInteractive: MockFn;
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

function createScene() {
  const image: MockImage = {
    x: 0,
    y: 0,
    key: "",
    setDisplaySize: vi.fn(() => image),
    setOrigin: vi.fn(() => image),
    setDepth: vi.fn(() => image),
    setScale: vi.fn(() => image),
    setPosition: vi.fn((x: number, y: number) => {
      image.x = x;
      image.y = y;
      return image;
    }),
    setAlpha: vi.fn(() => image),
    setVisible: vi.fn(() => image),
    setInteractive: vi.fn(() => image),
    destroy: vi.fn(),
  };
  const tween = { stop: vi.fn(), remove: vi.fn() };
  const input = { on: vi.fn(), off: vi.fn() };
  const events = { on: vi.fn(), off: vi.fn() };
  const scene = {
    add: {
      image: vi.fn((x: number, y: number, key: string) => {
        image.x = x;
        image.y = y;
        image.key = key;
        return image;
      }),
    },
    tweens: { add: vi.fn(() => tween) },
    input,
    events,
  };
  return { scene: scene as never, image, tween, input, events, tweensAdd: scene.tweens.add };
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
});
