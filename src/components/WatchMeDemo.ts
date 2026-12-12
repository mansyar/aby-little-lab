import type Phaser from "phaser";
import { getVoiceAvailability, subscribeVoiceAvailability } from "../audio/voiceAvailability";
import { isReducedMotion } from "../utils/motion";
import { attachPressFeedback } from "../utils/pressFeedback";
import { getSettings } from "../utils/storage";
import { displayScale } from "../utils/textureTiers";

/** Texture key of the ghost hand, registered in `PreloadScene`'s shell set. */
export const WATCH_ME_HAND_TEXTURE_KEY = "icon_hand";

/**
 * Texture key of the persistent watch-again glyph. It reuses the ghost-hand
 * art (the only non-speaker icon in the shell set), so no new art is needed.
 */
export const WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY = WATCH_ME_HAND_TEXTURE_KEY;

/** Display size (px) of the watch-again glyph; well above the 44px touch floor. */
export const WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE = 96;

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
  /**
   * Optional live waypoint path for drag/trace demonstrations. A provider
   * implementing both methods lets the silent autoplay and the watch-again
   * glyph prefer the path when it yields a usable point and fall back to the
   * point tap otherwise (see `armSilentAutoplay` / `tryReplayWatchAgain`).
   */
  readonly getWatchMeDemoPath?: () => readonly WatchMeDemoPoint[] | null;
}

/** What `play` accepts: a fixed point, or a provider read at play time. */
export type WatchMeDemoTarget = WatchMeDemoPoint | WatchMeDemoTargetProvider;

/**
 * Anything that can supply the current demo waypoint path on demand, for
 * press-move-release (drag) and multi-waypoint (trace) gestures. Scenes pass
 * one of these — or a fixed point array — to `playPath` instead of scene
 * internals.
 */
export interface WatchMeDemoPathProvider {
  readonly getWatchMeDemoPath: () => readonly WatchMeDemoPoint[] | null;
}

/** What `playPath` accepts: a fixed point array, or a path provider read at play time. */
export type WatchMeDemoPath = readonly WatchMeDemoPoint[] | WatchMeDemoPathProvider;

/**
 * What `armSilentAutoplay` accepts: any `play` target, any `playPath` input,
 * or a provider implementing both point and path reads (the path wins when
 * usable, otherwise the point tap plays).
 */
export type WatchMeDemoAutoplayTarget =
  | WatchMeDemoTarget
  | WatchMeDemoPathProvider
  | readonly WatchMeDemoPoint[];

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

/** Placement and behavior of the persistent watch-again glyph. */
export interface WatchMeWatchAgainGlyphOptions {
  /** Scene coordinates of the glyph's center. */
  readonly x: number;
  /** Scene coordinates of the glyph's center. */
  readonly y: number;
  /**
   * Reads the current round's demo target at tap time (a defensive copy is
   * played). Return `null` when there is no valid target; the tap is then a
   * no-op.
   */
  readonly getTarget: () => WatchMeDemoPoint | null;
  /**
   * Optional live waypoint path read at tap time. When it yields at least
   * one usable point the glyph replays the waypoint (drag/trace) form;
   * when it is absent, throws, or yields no usable point, the glyph keeps
   * the point-tap behaviour above.
   */
  readonly getPath?: () => readonly WatchMeDemoPoint[] | null;
  /**
   * Whether a round transition is in progress right now; while `true`, a
   * glyph tap is a no-op. Defaults to never transitioning.
   */
  readonly isRoundTransitioning?: () => boolean;
  /** Glyph display size in px; defaults to `WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE`. */
  readonly displaySize?: number;
  /** Render depth; defaults one above the demo hand's depth. */
  readonly depth?: number;
}

/**
 * Whether speech cannot be heard right now: the SFX toggle is off, or the
 * settled voice availability is `"unavailable"`. A `"pending"` voice read is
 * unknown, never silent, so it never triggers a demonstration (mirroring the
 * settled-voice semantics of `voiceAvailability`).
 */
export function isSpeechSilent(): boolean {
  return !getSettings().sfxEnabled || getVoiceAvailability() === "unavailable";
}

/** Whether `target` carries a callable live waypoint-path read. */
function hasWatchMeDemoPathMethod(target: object): target is WatchMeDemoPathProvider {
  return "getWatchMeDemoPath" in target && typeof target.getWatchMeDemoPath === "function";
}

/** Whether `target` carries a callable live target-point read. */
function hasWatchMeDemoPointMethod(target: object): target is WatchMeDemoTargetProvider {
  return "getWatchMeDemoPoint" in target && typeof target.getWatchMeDemoPoint === "function";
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
/** Duration of one travel leg between consecutive waypoints in `playPath`. */
const TRAVEL_DURATION_MS = 400;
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
  /** Target armed for the silent first-round autoplay, if any. */
  private silentAutoplayTarget: WatchMeDemoAutoplayTarget | null = null;
  /** Unsubscriber for live voice-availability flips, while armed. */
  private unsubscribeVoiceFlips: (() => void) | null = null;
  /** True once any demo has actually started playing for this scene entry. */
  private silentAutoplayFired = false;
  /** True once the child has given their first answer for this scene entry. */
  private firstAnswerGiven = false;
  /** The persistent watch-again glyph image, once attached. */
  private watchAgainGlyphImage: Phaser.GameObjects.Image | null = null;
  /** Defensive copy of the options the attached glyph reads at tap time. */
  private watchAgainGlyphOptions: WatchMeWatchAgainGlyphOptions | null = null;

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
   * Arms the silent first-round autoplay for this scene entry and checks it
   * immediately: if speech cannot be heard (see {@link isSpeechSilent}) and
   * no demo has been shown yet and the child has not answered yet, the demo
   * plays at `target` right away. While armed, a later flip of voice
   * availability to `"unavailable"` re-checks, so settling silent before the
   * child's first answer can still start the demo mid-round; `"pending"`
   * never starts it. Re-arming before the gate fires replaces the stored
   * target and re-checks; arming after the gate has fired, after the first
   * answer, or after `destroy` is a no-op. A fresh instance (a new scene
   * entry) has a fresh gate — no state persists between entries.
   */
  armSilentAutoplay(target: WatchMeDemoAutoplayTarget): void {
    if (this.destroyed || this.silentAutoplayFired || this.firstAnswerGiven) {
      return;
    }
    if (Array.isArray(target)) {
      // A fixed path is copied now, exactly like a fixed point, so later
      // caller mutation cannot change what a deferred check will play.
      this.silentAutoplayTarget = target.map((point) => ({ x: point.x, y: point.y }));
    } else if ("x" in target && "y" in target) {
      this.silentAutoplayTarget = { x: target.x, y: target.y };
    } else {
      this.silentAutoplayTarget = target;
    }
    this.ensureVoiceFlipSubscription();
    this.checkSilentAutoplay();
  }

  /**
   * Re-checks the armed silent autoplay (for scenes that present their first
   * round only after arming, or whose target became valid after an earlier
   * check found none). Starts the demo and returns `true` iff speech is
   * silent, no demo has been shown yet for this entry, the first answer has
   * not been given, no demo is playing, and `target` resolves to a usable
   * point. An unusable target leaves the gate armed and unfired, so a later
   * check or voice flip can still start it. Never restarts a playing demo.
   */
  checkSilentAutoplay(): boolean {
    if (
      this.destroyed ||
      this.silentAutoplayFired ||
      this.firstAnswerGiven ||
      this.playingNow ||
      this.silentAutoplayTarget === null ||
      !isSpeechSilent()
    ) {
      return false;
    }
    const armed = this.silentAutoplayTarget;
    if (Array.isArray(armed)) {
      if (this.resolvePath(armed) === null) {
        return false;
      }
      void this.playPath(armed);
      return true;
    }
    if (hasWatchMeDemoPathMethod(armed) && this.resolvePath(armed) !== null) {
      void this.playPath(armed);
      return true;
    }
    if ("x" in armed && "y" in armed) {
      // A fixed copied point: the only armed shape carrying coordinates.
      const point = { x: armed.x, y: armed.y };
      if (this.resolvePoint(point) === null) {
        return false;
      }
      void this.play(point);
      return true;
    }
    if (hasWatchMeDemoPointMethod(armed) && this.resolvePoint(armed) !== null) {
      void this.play(armed);
      return true;
    }
    return false;
  }

  /**
   * Records that the child has given their first answer for this scene
   * entry, permanently closing the autoplay gate for the entry (a voice
   * flip to `"unavailable"` after this never starts a demo) and releasing
   * the voice-flip subscription. Does not stop a demo already playing.
   */
  notifyFirstAnswerGiven(): void {
    this.firstAnswerGiven = true;
    this.unsubscribeFromVoiceFlips();
  }

  /** The attached watch-again glyph image, or `null` when none is attached. */
  get watchAgainGlyph(): Phaser.GameObjects.Image | null {
    return this.watchAgainGlyphImage;
  }

  /**
   * Attaches (creating on first call) the persistent, textless watch-again
   * glyph at `options.x/y`: an always-visible interactive image following
   * the `SpeakerButton` pattern — engine default hit area over a display
   * size well above the 44px touch floor, plus standard press feedback.
   * Re-attaching replaces (and destroys) any previous glyph. Tapping it
   * replays the demo for the current round's target (see
   * `tryReplayWatchAgain`); it is not an answer surface. Returns `null`
   * and creates nothing when this component is already destroyed.
   */
  attachWatchAgainGlyph(options: WatchMeWatchAgainGlyphOptions): Phaser.GameObjects.Image | null {
    if (this.destroyed) {
      return null;
    }
    this.destroyWatchAgainGlyph();
    const displaySize = options.displaySize ?? WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE;
    const depth = options.depth ?? (this.options.depth ?? DEFAULT_DEPTH) + 1;
    const glyph = this.scene.add
      .image(options.x, options.y, WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY)
      .setDisplaySize(displaySize, displaySize)
      .setOrigin(0.5, 0.5)
      .setDepth(depth)
      .setVisible(true)
      .setInteractive();
    glyph.on("pointerdown", this.handleWatchAgainGlyphPointerDown);
    attachPressFeedback(glyph);
    this.watchAgainGlyphImage = glyph;
    this.watchAgainGlyphOptions = { ...options };
    return glyph;
  }

  /**
   * The glyph tap's logic (also run by the glyph's `pointerdown` handler):
   * replays the demo at the current target and returns `true`. It is a
   * complete no-op returning `false` while a demo is already playing
   * (never a restart), while a round transition is in progress, when there
   * is no attached glyph or no usable current target, or after destroy.
   * A glyph tap never answers a question underneath it.
   */
  tryReplayWatchAgain(): boolean {
    if (this.destroyed || this.playingNow || this.watchAgainGlyphOptions === null) {
      return false;
    }
    const options = this.watchAgainGlyphOptions;
    let transitioning = false;
    try {
      transitioning = options.isRoundTransitioning?.() ?? false;
    } catch {
      return false;
    }
    if (transitioning) {
      return false;
    }
    if (options.getPath !== undefined) {
      let rawPath: readonly WatchMeDemoPoint[] | null = null;
      let pathRead = true;
      try {
        rawPath = options.getPath();
      } catch {
        pathRead = false;
      }
      const resolvedPath = pathRead ? this.resolvePathPoints(rawPath) : null;
      if (resolvedPath !== null) {
        void this.playPath(resolvedPath);
        return true;
      }
      // No usable path (absent, throwing, or empty): fall through to the
      // point tap below, exactly as a glyph without `getPath` behaves.
    }
    let point: WatchMeDemoPoint | null;
    try {
      point = options.getTarget();
    } catch {
      return false;
    }
    if (point === null || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      return false;
    }
    void this.play({ x: point.x, y: point.y });
    return true;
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
    const outcome = this.beginRun();
    this.showTapAt(point);
    return outcome;
  }

  /**
   * Plays the waypoint (press-move-release) form at `path` and resolves
   * with its outcome, under the same contract as `play`: never rejects and
   * never throws, an unusable path (no points, a provider returning `null`,
   * or any non-finite coordinate) resolves `"stopped"` quietly, and calling
   * it while playing stops the current run (resolved `"stopped"`) and
   * starts the new one. The hand glides to the first point, presses, then
   * travels each subsequent waypoint in order with one bounded tween per
   * leg, presses at the final point, and fades to `"completed"`. A
   * single-point path is exactly the `play` tap form. Under reduced motion
   * the hand instead appears at the final point with the scale pulse and
   * fade, with no x/y travel tweens. Points are defensively copied when
   * the run starts, so later caller mutation cannot redirect it.
   */
  playPath(path: WatchMeDemoPath): Promise<WatchMeDemoOutcome> {
    if (this.destroyed) {
      return Promise.resolve("stopped");
    }
    const points = this.resolvePath(path);
    if (points === null) {
      return Promise.resolve("stopped");
    }
    const first = points[0];
    const last = points[points.length - 1];
    const outcome = this.beginRun();
    if (points.length === 1) {
      this.showTapAt(first);
      return outcome;
    }
    if (isReducedMotion()) {
      this.hand.setPosition(last.x, last.y).setScale(this.baseScale).setAlpha(1).setVisible(true);
      this.startPulse();
    } else {
      this.hand
        .setPosition(first.x + ENTRY_OFFSET_X, first.y + ENTRY_OFFSET_Y)
        .setScale(this.baseScale)
        .setAlpha(0)
        .setVisible(true);
      this.startGlide(first, () => this.startPress(() => this.startTravel(points, 1)));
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
    this.unsubscribeFromVoiceFlips();
    if (this.playingNow) {
      this.endPlay("stopped", false, false);
    }
    this.scene.events?.off("shutdown", this.handleShutdown);
    this.destroyWatchAgainGlyph();
    this.hand.destroy();
  }

  private readonly handlePointerDown = (): void => {
    this.tryConsumeTap();
  };

  private readonly handleWatchAgainGlyphPointerDown = (): void => {
    this.tryReplayWatchAgain();
  };

  private destroyWatchAgainGlyph(): void {
    const glyph = this.watchAgainGlyphImage;
    this.watchAgainGlyphImage = null;
    this.watchAgainGlyphOptions = null;
    glyph?.destroy();
  }

  private readonly handleShutdown = (): void => {
    this.destroy();
  };

  /**
   * Subscribes at most once to voice-availability flips while armed. The
   * listener only observes future flips (never the current status), and
   * only an `"unavailable"` flip can make speech silent without an SFX
   * change, so other flips are ignored by `checkSilentAutoplay` anyway.
   */
  private ensureVoiceFlipSubscription(): void {
    if (this.unsubscribeVoiceFlips !== null || this.destroyed) {
      return;
    }
    this.unsubscribeVoiceFlips = subscribeVoiceAvailability((status) => {
      if (status === "unavailable") {
        this.checkSilentAutoplay();
      }
    });
  }

  private unsubscribeFromVoiceFlips(): void {
    const unsubscribe = this.unsubscribeVoiceFlips;
    this.unsubscribeVoiceFlips = null;
    unsubscribe?.();
  }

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

  /**
   * Starts a run shared by `play` and `playPath`: stops any current run
   * (resolved `"stopped"`), marks the silent-autoplay gate fired, registers
   * the tap-consumption listener, and returns the outcome promise.
   */
  private beginRun(): Promise<WatchMeDemoOutcome> {
    if (this.playingNow) {
      this.endPlay("stopped", false);
    }
    this.playingNow = true;
    // A demo has now actually been shown for this scene entry, so a pending
    // silent autoplay must never repeat it (see armSilentAutoplay).
    this.silentAutoplayFired = true;
    this.unsubscribeFromVoiceFlips();
    const outcome = new Promise<WatchMeDemoOutcome>((resolve) => {
      this.settle = resolve;
    });
    this.scene.input?.on("pointerdown", this.handlePointerDown);
    return outcome;
  }

  /** Shows the hand for the tap form at `point`: glide-and-press, or the reduced-motion static pulse. */
  private showTapAt(point: WatchMeDemoPoint): void {
    if (isReducedMotion()) {
      this.hand.setPosition(point.x, point.y).setScale(this.baseScale).setAlpha(1).setVisible(true);
      this.startPulse();
    } else {
      this.hand
        .setPosition(point.x + ENTRY_OFFSET_X, point.y + ENTRY_OFFSET_Y)
        .setScale(this.baseScale)
        .setAlpha(0)
        .setVisible(true);
      this.startGlide(point, () => this.startPress(() => this.startFade(FADE_DURATION_MS)));
    }
  }

  /** Reads the path defensively: providers are called, points are copied. Null when unusable. */
  private resolvePath(path: WatchMeDemoPath): WatchMeDemoPoint[] | null {
    try {
      const raw = Array.isArray(path)
        ? path
        : hasWatchMeDemoPathMethod(path)
          ? path.getWatchMeDemoPath()
          : null;
      return this.resolvePathPoints(raw);
    } catch {
      return null;
    }
  }

  /** Copies `raw` into fresh points, or returns `null` when empty or any point is unusable. */
  private resolvePathPoints(
    raw: readonly WatchMeDemoPoint[] | null,
  ): WatchMeDemoPoint[] | null {
    if (raw === null || !Array.isArray(raw) || raw.length === 0) {
      return null;
    }
    const points: WatchMeDemoPoint[] = [];
    for (const point of raw) {
      if (
        point === null ||
        point === undefined ||
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y)
      ) {
        return null;
      }
      points.push({ x: point.x, y: point.y });
    }
    return points;
  }

  private startGlide(point: WatchMeDemoPoint, next: () => void): void {
    const tween = this.scene.tweens.add({
      targets: this.hand,
      x: point.x,
      y: point.y,
      alpha: 1,
      duration: GLIDE_DURATION_MS,
      ease: "Sine.inOut",
      onComplete: () => {
        next();
      },
    });
    this.tweens.push(tween);
  }

  private startPress(next: () => void): void {
    const tween = this.scene.tweens.add({
      targets: this.hand,
      scale: this.baseScale * PRESS_SCALE,
      duration: PRESS_DURATION_MS,
      yoyo: true,
      repeat: 1,
      ease: "Sine.inOut",
      onComplete: () => {
        next();
      },
    });
    this.tweens.push(tween);
  }

  /** Travels to `points[index]`, then on to the next leg or the final press-and-fade. */
  private startTravel(points: readonly WatchMeDemoPoint[], index: number): void {
    const point = points[index];
    if (point === undefined) {
      this.startPress(() => this.startFade(FADE_DURATION_MS));
      return;
    }
    const tween = this.scene.tweens.add({
      targets: this.hand,
      x: point.x,
      y: point.y,
      duration: TRAVEL_DURATION_MS,
      ease: "Sine.inOut",
      onComplete: () => {
        if (index + 1 < points.length) {
          this.startTravel(points, index + 1);
        } else {
          this.startPress(() => this.startFade(FADE_DURATION_MS));
        }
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
