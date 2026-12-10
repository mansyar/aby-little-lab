import type Phaser from "phaser";
import { isReducedMotion } from "../utils/motion";
import { displayScale } from "../utils/textureTiers";

/** Texture key of the ghost hand, registered in `PreloadScene`'s shell set. */
export const WATCH_ME_HAND_TEXTURE_KEY = "icon_hand";

/** A point in scene coordinates the hand should demonstrate tapping. */
export interface WatchMeDemoPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Anything that can supply the current demo target on demand. Scenes whose
 * correct target is a live object (a card, a slot) pass one of these instead
 * of a fixed point, so the component never needs scene internals.
 */
export interface WatchMeDemoTargetProvider {
  readonly getWatchMeDemoPoint: () => WatchMeDemoPoint | null;
}

/** What `play` accepts: a fixed point, or a provider read at play time. */
export type WatchMeDemoTarget = WatchMeDemoPoint | WatchMeDemoTargetProvider;

/**
 * How a `play` run ended: `"completed"` is the full gesture, `"skipped"` is
 * a tap consumed mid-demo, `"stopped"` is a programmatic stop or teardown.
 */
export type WatchMeDemoOutcome = "completed" | "skipped" | "stopped";

export interface WatchMeDemoOptions {
  /** Fired once when a tap is consumed while the demo is playing. */
  readonly onTapConsumed?: () => void;
  /** Fired once when a playing demo ends, with how it ended. */
  readonly onFinished?: (outcome: WatchMeDemoOutcome) => void;
  /** On-screen hand size in pixels; defaults to 96 (the speaker button). */
  readonly displaySize?: number;
  /** Render depth; defaults high so the hand plays over answer cards. */
  readonly depth?: number;
}

const DEFAULT_DISPLAY_SIZE = 96;
const DEFAULT_DEPTH = 100;
/** The demo hand's index fingertip sits near the art's bottom-center. */
const FINGERTIP_ORIGIN_X = 0.49;
const FINGERTIP_ORIGIN_Y = 0.9;
/** Neutral entry offset: the hand glides in from the lower right. */
const ENTRY_OFFSET_X = 140;
const ENTRY_OFFSET_Y = 160;
const GLIDE_DURATION_MS = 600;
const PRESS_DURATION_MS = 160;
const PRESS_SCALE = 0.85;
const FADE_DURATION_MS = 220;
const REDUCED_PULSE_DURATION_MS = 260;
const REDUCED_PULSE_SCALE = 1.12;
const REDUCED_FADE_DURATION_MS = 180;

/**
 * One reusable, textless "watch me" demonstration: a ghost hand glides to a
 * target, presses it, and fades away, handing control back to the scene.
 *
 * While a demo is playing, taps anywhere are consumed (see `tryConsumeTap`
 * and the scene-input listener registered for the duration of `play`), so a
 * tap that skips the demo can never double as an answer tap. Under reduced
 * motion the hand instead appears at the target with a gentle scale pulse
 * and no travel, reusing `isReducedMotion` from `utils/motion`.
 *
 * The target is injected per `play` call — a point or a provider — so
 * scenes wire their current correct target without exposing internals.
 * Owning scenes destroy the component on shutdown or round change (it also
 * cleans itself up on the scene's `shutdown` event).
 */
export class WatchMeDemo {
  /** The ghost-hand image. Created hidden; `play` positions and shows it. */
  readonly hand: Phaser.GameObjects.Image;

  private readonly scene: Phaser.Scene;
  private readonly options: WatchMeDemoOptions;
  private readonly baseScale: number;
  private tweens: Phaser.Tweens.Tween[] = [];
  private settle: ((outcome: WatchMeDemoOutcome) => void) | null = null;
  private playingNow = false;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: WatchMeDemoOptions = {}) {
    this.scene = scene;
    this.options = { ...options };
    const displaySize = options.displaySize ?? DEFAULT_DISPLAY_SIZE;
    this.baseScale = displayScale(WATCH_ME_HAND_TEXTURE_KEY, displaySize);
    this.hand = scene.add
      .image(0, 0, WATCH_ME_HAND_TEXTURE_KEY)
      .setDisplaySize(displaySize, displaySize)
      .setOrigin(FINGERTIP_ORIGIN_X, FINGERTIP_ORIGIN_Y)
      .setDepth(options.depth ?? DEFAULT_DEPTH)
      .setAlpha(0)
      .setVisible(false);
    scene.events?.on("shutdown", this.handleShutdown);
  }

  /** Whether a demo gesture is currently playing. */
  get isPlaying(): boolean {
    return this.playingNow;
  }

  /**
   * Plays the gesture at `target` and resolves with its outcome. Never
   * rejects and never throws: an unusable target (a provider returning
   * `null`, non-finite coordinates) or a destroyed component resolves
   * `"stopped"` quietly. Calling `play` while playing stops the current
   * run (resolved `"stopped"`) and starts the new one.
   */
  play(target: WatchMeDemoTarget): Promise<WatchMeDemoOutcome> {
    if (this.destroyed) {
      return Promise.resolve("stopped");
    }
    const point = this.resolvePoint(target);
    if (point === null) {
      return Promise.resolve("stopped");
    }
    if (this.playingNow) {
      this.endPlay("stopped", false);
    }
    this.playingNow = true;
    const outcome = new Promise<WatchMeDemoOutcome>((resolve) => {
      this.settle = resolve;
    });
    this.scene.input?.on("pointerdown", this.handlePointerDown);
    if (isReducedMotion()) {
      this.hand.setPosition(point.x, point.y).setScale(this.baseScale).setAlpha(1).setVisible(true);
      this.startPulse();
    } else {
      this.hand
        .setPosition(point.x + ENTRY_OFFSET_X, point.y + ENTRY_OFFSET_Y)
        .setScale(this.baseScale)
        .setAlpha(0)
        .setVisible(true);
      this.startGlide(point);
    }
    return outcome;
  }

  /**
   * Ends a playing demo without the rest of the gesture — the cooperative
   * half of tap consumption for scenes that gate their answer handler on
   * this. Returns `true` when a tap was consumed (the caller must not treat
   * it as an answer), `false` when idle. The scene-input listener used
   * during `play` routes through here, so both paths report identically.
   */
  tryConsumeTap(): boolean {
    if (!this.playingNow) {
      return false;
    }
    this.endPlay("skipped", true);
    return true;
  }

  /** Stops a playing demo silently (no tap-consumed signal). No-op when idle. */
  stop(): void {
    if (this.playingNow) {
      this.endPlay("stopped", false);
    }
  }

  /**
   * Tears the demo down: removes its tweens and input listener, resolves any
   * pending `play` as `"stopped"` without callbacks, and destroys the hand.
   * Safe to call repeatedly and on scene shutdown.
   */
  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    if (this.playingNow) {
      this.endPlay("stopped", false, false);
    }
    this.scene.events?.off("shutdown", this.handleShutdown);
    this.hand.destroy();
  }

  private readonly handlePointerDown = (): void => {
    this.tryConsumeTap();
  };

  private readonly handleShutdown = (): void => {
    this.destroy();
  };

  /** Reads the target defensively: providers are called, points are copied. */
  private resolvePoint(target: WatchMeDemoTarget): WatchMeDemoPoint | null {
    try {
      const point = "getWatchMeDemoPoint" in target ? target.getWatchMeDemoPoint() : target;
      if (point === null || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
        return null;
      }
      return { x: point.x, y: point.y };
    } catch {
      return null;
    }
  }

  private startGlide(point: WatchMeDemoPoint): void {
    const tween = this.scene.tweens.add({
      targets: this.hand,
      x: point.x,
      y: point.y,
      alpha: 1,
      duration: GLIDE_DURATION_MS,
      ease: "Sine.inOut",
      onComplete: () => {
        this.startPress();
      },
    });
    this.tweens.push(tween);
  }

  private startPress(): void {
    const tween = this.scene.tweens.add({
      targets: this.hand,
      scale: this.baseScale * PRESS_SCALE,
      duration: PRESS_DURATION_MS,
      yoyo: true,
      repeat: 1,
      ease: "Sine.inOut",
      onComplete: () => {
        this.startFade(FADE_DURATION_MS);
      },
    });
    this.tweens.push(tween);
  }

  private startPulse(): void {
    const tween = this.scene.tweens.add({
      targets: this.hand,
      scale: this.baseScale * REDUCED_PULSE_SCALE,
      duration: REDUCED_PULSE_DURATION_MS,
      yoyo: true,
      repeat: 1,
      ease: "Sine.inOut",
      onComplete: () => {
        this.startFade(REDUCED_FADE_DURATION_MS);
      },
    });
    this.tweens.push(tween);
  }

  private startFade(duration: number): void {
    const tween = this.scene.tweens.add({
      targets: this.hand,
      alpha: 0,
      duration,
      ease: "Sine.in",
      onComplete: () => {
        this.endPlay("completed", false);
      },
    });
    this.tweens.push(tween);
  }

  /**
   * Ends the current run: kills its tweens and input listener, hides the
   * hand, then settles the `play` promise and fires callbacks. State is
   * cleared before callbacks so a callback may safely `play` again.
   */
  private endPlay(outcome: WatchMeDemoOutcome, tapConsumed: boolean, notifyFinished = true): void {
    this.playingNow = false;
    for (const tween of this.tweens) {
      tween.remove();
    }
    this.tweens = [];
    this.scene.input?.off("pointerdown", this.handlePointerDown);
    this.hand.setAlpha(0).setVisible(false);
    const settle = this.settle;
    this.settle = null;
    settle?.(outcome);
    if (tapConsumed) {
      this.options.onTapConsumed?.();
    }
    if (notifyFinished) {
      this.options.onFinished?.(outcome);
    }
  }
}
