import type Phaser from "phaser";
import { attachPressFeedback } from "../utils/pressFeedback";
import type {
  WatchMeDemoPath,
  WatchMeDemoPathProvider,
  WatchMeDemoPoint,
  WatchMeDemoTarget,
} from "./WatchMeDemo";

/**
 * The persistent watch-again glyph extracted from `WatchMeDemo`, together
 * with the defensive demo-target resolution helpers its tap replay relies
 * on (shared with `WatchMeDemo.play` / `playPath`). Behavior is unchanged:
 * `WatchMeDemo` delegates its public glyph methods to this controller and
 * re-exports the glyph constants and options type from here.
 */

/** Texture key of the ghost hand, registered in `PreloadScene`'s shell set. */
export const WATCH_ME_HAND_TEXTURE_KEY = "icon_hand";

/**
 * Texture key of the persistent watch-again glyph. It reuses the ghost-hand
 * art (the only non-speaker icon in the shell set), so no new art is needed.
 */
export const WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY = WATCH_ME_HAND_TEXTURE_KEY;

/** Display size (px) of the watch-again glyph; well above the 44px touch floor. */
export const WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE = 96;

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

/** What the glyph controller needs from its owning `WatchMeDemo`. */
interface WatchMeDemoGlyphHost {
  /** Depth used when glyph options do not specify one. */
  readonly defaultDepth: number;
  readonly isDestroyed: () => boolean;
  readonly isPlaying: () => boolean;
  readonly play: (point: WatchMeDemoPoint) => void;
  readonly playPath: (path: readonly WatchMeDemoPoint[]) => void;
}

/** Whether `target` carries a callable live waypoint-path read. */
export function hasWatchMeDemoPathMethod(target: object): target is WatchMeDemoPathProvider {
  return "getWatchMeDemoPath" in target && typeof target.getWatchMeDemoPath === "function";
}

/** Reads the target defensively: providers are called, points are copied. */
export function resolveWatchMeDemoPoint(target: WatchMeDemoTarget): WatchMeDemoPoint | null {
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

/** Reads the path defensively: providers are called, points are copied. Null when unusable. */
export function resolveWatchMeDemoPath(path: WatchMeDemoPath): WatchMeDemoPoint[] | null {
  try {
    const raw = Array.isArray(path)
      ? path
      : hasWatchMeDemoPathMethod(path)
        ? path.getWatchMeDemoPath()
        : null;
    return resolveWatchMeDemoPathPoints(raw);
  } catch {
    return null;
  }
}

/** Copies `raw` into fresh points, or returns `null` when empty or any point is unusable. */
export function resolveWatchMeDemoPathPoints(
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

/**
 * Owns the persistent, textless watch-again glyph for a `WatchMeDemo`: its
 * image, options, and tap-to-replay logic. The demo hand animation and
 * silent autoplay stay on `WatchMeDemo`; this controller reaches them
 * through the host callbacks.
 */
export class WatchMeDemoGlyph {
  private readonly scene: Phaser.Scene;
  private readonly host: WatchMeDemoGlyphHost;
  /** The persistent watch-again glyph image, once attached. */
  private glyphImage: Phaser.GameObjects.Image | null = null;
  /** Defensive copy of the options the attached glyph reads at tap time. */
  private glyphOptions: WatchMeWatchAgainGlyphOptions | null = null;

  constructor(scene: Phaser.Scene, host: WatchMeDemoGlyphHost) {
    this.scene = scene;
    this.host = host;
  }

  /** The attached watch-again glyph image, or `null` when none is attached. */
  get image(): Phaser.GameObjects.Image | null {
    return this.glyphImage;
  }

  /**
   * Attaches (creating on first call) the persistent, textless watch-again
   * glyph at `options.x/y`: an always-visible interactive image following
   * the `SpeakerButton` pattern — engine default hit area over a display
   * size well above the 44px touch floor, plus standard press feedback.
   * Re-attaching replaces (and destroys) any previous glyph. Tapping it
   * replays the demo for the current round's target (see `tryReplay`); it
   * is not an answer surface. Returns `null` and creates nothing when the
   * owning demo is already destroyed.
   */
  attach(options: WatchMeWatchAgainGlyphOptions): Phaser.GameObjects.Image | null {
    if (this.host.isDestroyed()) {
      return null;
    }
    this.destroyGlyph();
    const displaySize = options.displaySize ?? WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE;
    const depth = options.depth ?? this.host.defaultDepth;
    const glyph = this.scene.add
      .image(options.x, options.y, WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY)
      .setDisplaySize(displaySize, displaySize)
      .setOrigin(0.5, 0.5)
      .setDepth(depth)
      .setVisible(true)
      .setInteractive();
    glyph.on("pointerdown", this.handleGlyphPointerDown);
    attachPressFeedback(glyph);
    this.glyphImage = glyph;
    this.glyphOptions = { ...options };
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
  tryReplay(): boolean {
    if (this.host.isDestroyed() || this.host.isPlaying() || this.glyphOptions === null) {
      return false;
    }
    const options = this.glyphOptions;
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
      const resolvedPath = pathRead ? resolveWatchMeDemoPathPoints(rawPath) : null;
      if (resolvedPath !== null) {
        this.host.playPath(resolvedPath);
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
    this.host.play({ x: point.x, y: point.y });
    return true;
  }

  /** Destroys the attached glyph image, if any, and forgets its options. */
  destroyGlyph(): void {
    const glyph = this.glyphImage;
    this.glyphImage = null;
    this.glyphOptions = null;
    glyph?.destroy();
  }

  private readonly handleGlyphPointerDown = (): void => {
    this.tryReplay();
  };
}
