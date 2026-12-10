import type Phaser from "phaser";
import { AudioManager } from "../audio/AudioManager";
import type { ChildStickerAlbumSlot } from "../game/childStickerAlbum";
import type { GameId } from "../types";
import { isReducedMotion, motionDuration, motionScale } from "../utils/motion";
import { displayScale } from "../utils/textureTiers";
import { textStyle } from "../utils/typography";

/**
 * The child-facing sticker album view: the full-screen grid of every game's
 * sticker, earned in colour with its tier stars underneath and unearned as
 * a tinted silhouette of the same texture. Tapping an earned sticker plays
 * the celebration pop (sound through `AudioManager`, so the sound setting
 * is honoured) and only then reports the tap, so the Hub can launch the
 * game after the pop instead of cutting through it; tapping a silhouette
 * wiggles it in place and never launches anything. The Hub owns opening,
 * closing and navigation (Phase 2) — this component only renders the grid
 * and reports taps.
 */

/** Columns in the child's 5×5 album grid (25 games fill it exactly). */
export const CHILD_ALBUM_COLUMNS = 5;
/** Displayed size of one sticker texture in the grid (px). */
export const CHILD_ALBUM_STICKER_SIZE = 84;
/** Horizontal pitch between slot centres (px). */
export const CHILD_ALBUM_COLUMN_PITCH = 176;
/** Vertical pitch between slot centres (px). */
export const CHILD_ALBUM_ROW_PITCH = 122;
/** Offset from a slot centre to its star-row centre (px). */
export const CHILD_ALBUM_STAR_OFFSET_Y = 54;
/** Full-screen backdrop colour behind the grid (warm paper). */
export const CHILD_ALBUM_BACKDROP_COLOR = 0xfffaf0;
/** Silhouette tint for unearned slots: the flat outline colour (2D3748). */
export const CHILD_ALBUM_SILHOUETTE_TINT = 0x2d3748;
/** Silhouette alpha for unearned slots, paired with the tint. */
export const CHILD_ALBUM_SILHOUETTE_ALPHA = 0.35;
/** Star-row glyph colour (dark gold, readable on the paper backdrop). */
export const CHILD_ALBUM_STAR_COLOR = "#b7791f";
/** Depth of the full-screen backdrop that swallows taps over the Hub. */
export const CHILD_ALBUM_BACKDROP_DEPTH = 50;
/** Depth of the sticker images. */
export const CHILD_ALBUM_STICKER_DEPTH = 51;
/** Depth of the star rows. */
export const CHILD_ALBUM_STAR_DEPTH = 52;
/** Earned pop: scale multiplier at the pop's peak. */
export const CHILD_ALBUM_POP_SCALE = 1.25;
/** Earned pop: one-way duration (ms); the pop yoyos back before reporting. */
export const CHILD_ALBUM_POP_DURATION = 160;
/** Silhouette wiggle angle (degrees), mirroring the scenes' wiggle. */
export const CHILD_ALBUM_WIGGLE_ANGLE = 4;
/** Silhouette wiggle angle under reduced motion (degrees). */
export const CHILD_ALBUM_WIGGLE_REDUCED_ANGLE = 2;
/** Silhouette wiggle one-way duration (ms). */
export const CHILD_ALBUM_WIGGLE_DURATION = 350;
/** Silhouette wiggle duration under reduced motion (ms). */
export const CHILD_ALBUM_WIGGLE_REDUCED_DURATION = 200;
/** Silhouette wiggle repeats (each repeat yoyos back to rest). */
export const CHILD_ALBUM_WIGGLE_REPEATS = 3;

export interface ChildStickerAlbumDeps {
  scene: Phaser.Scene;
  /**
   * Invoked once an earned sticker's pop has played (immediately under
   * reduced motion): the Hub launches the game from here. A second tap
   * during the pop is ignored, so this never fires twice for one tap.
   */
  onEarnedTap: (gameId: GameId) => void;
  /**
   * Invoked when a silhouette is tapped, as its wiggle starts. Purely a
   * notification — the wiggle itself is the whole response.
   */
  onSilhouetteTap?: (gameId: GameId) => void;
}

interface SlotRecord {
  slot: ChildStickerAlbumSlot;
  image: Phaser.GameObjects.Image;
  stars?: Phaser.GameObjects.Text;
  baseScale: number;
  pressed: boolean;
  popping: boolean;
  wiggling: boolean;
  onPointerDown: () => void;
  onPointerUp: () => void;
}

/**
 * The child's album grid. `show` (re)builds the grid from derived slots,
 * `hide` tears it down (objects destroyed, listeners removed, pending
 * feedback cancelled without reporting), and `destroy` is the permanent
 * teardown for scene shutdown.
 */
export class ChildStickerAlbum {
  private readonly deps: ChildStickerAlbumDeps;
  private records: SlotRecord[] = [];
  private backdrop?: Phaser.GameObjects.Rectangle;
  private backdropOnPointerDown: (() => void) | undefined;
  private backdropOnPointerUp: (() => void) | undefined;
  private readonly activeTweens = new Set<Phaser.Tweens.Tween>();
  private shown = false;
  private destroyed = false;

  constructor(deps: ChildStickerAlbumDeps) {
    this.deps = deps;
  }

  /** True while the album grid is on screen. */
  isOpen(): boolean {
    return this.shown;
  }

  /**
   * Builds the grid for `slots` (one image per slot, in slot order, centred
   * on the camera). Showing again first tears the previous grid down, so
   * the Hub can re-derive and re-show on every open.
   */
  show(slots: readonly ChildStickerAlbumSlot[]): void {
    if (this.destroyed) return;
    this.teardownGrid();

    const scene = this.deps.scene;
    const { centerX, centerY, width, height } = scene.cameras.main;

    // Full-screen interactive backdrop: taps in the gaps between stickers
    // land here instead of falling through to the Hub tiles underneath.
    const backdrop = scene.add.rectangle(centerX, centerY, width, height);
    backdrop.setFillStyle(CHILD_ALBUM_BACKDROP_COLOR, 1);
    backdrop.setDepth(CHILD_ALBUM_BACKDROP_DEPTH);
    backdrop.setInteractive();
    const swallowTap = (): void => {
      // Consumes the tap so it cannot reach the Hub behind the album.
    };
    backdrop.on("pointerdown", swallowTap);
    backdrop.on("pointerup", swallowTap);
    this.backdrop = backdrop;
    this.backdropOnPointerDown = swallowTap;
    this.backdropOnPointerUp = swallowTap;

    const rows = Math.ceil(slots.length / CHILD_ALBUM_COLUMNS);
    slots.forEach((slot, index) => {
      const column = index % CHILD_ALBUM_COLUMNS;
      const row = Math.floor(index / CHILD_ALBUM_COLUMNS);
      const x = centerX + (column - (CHILD_ALBUM_COLUMNS - 1) / 2) * CHILD_ALBUM_COLUMN_PITCH;
      const y = centerY + (row - (rows - 1) / 2) * CHILD_ALBUM_ROW_PITCH;

      const baseScale = displayScale(slot.stickerKey, CHILD_ALBUM_STICKER_SIZE);
      const image = scene.add.image(x, y, slot.stickerKey);
      image.setScale(baseScale);
      image.setDepth(CHILD_ALBUM_STICKER_DEPTH);
      if (!slot.earned) {
        // Silhouette: the same texture, tinted flat and faded — never the
        // parent album's dashed empty ring, which would hide which sticker
        // the child is still collecting.
        image.setTint(CHILD_ALBUM_SILHOUETTE_TINT);
        image.setAlpha(CHILD_ALBUM_SILHOUETTE_ALPHA);
      }
      image.setInteractive();

      let stars: Phaser.GameObjects.Text | undefined;
      if (slot.earned && slot.starCount > 0) {
        stars = scene.add.text(
          x,
          y + CHILD_ALBUM_STAR_OFFSET_Y,
          "★".repeat(slot.starCount),
          textStyle({ fontSize: "22px", color: CHILD_ALBUM_STAR_COLOR }),
        );
        stars.setOrigin(0.5);
        stars.setDepth(CHILD_ALBUM_STAR_DEPTH);
      }

      const record: SlotRecord = {
        slot,
        image,
        stars,
        baseScale,
        pressed: false,
        popping: false,
        wiggling: false,
        onPointerDown: (): void => {
          if (this.destroyed || !this.shown) return;
          record.pressed = true;
        },
        onPointerUp: (): void => {
          // A release only counts as a tap when this sticker took the press:
          // Phaser fires `pointerup` for any release over the object, even
          // one that began on the previous screen (the ProfileChip guard).
          if (this.destroyed || !this.shown || !record.pressed) return;
          record.pressed = false;
          this.handleTap(record);
        },
      };
      image.on("pointerdown", record.onPointerDown);
      image.on("pointerup", record.onPointerUp);
      this.records.push(record);
    });

    this.shown = true;
  }

  /** Tears the grid down without disabling the component: `show` works again. */
  hide(): void {
    this.teardownGrid();
  }

  /** Permanent teardown for scene shutdown: no further `show` takes effect. */
  destroy(): void {
    if (this.destroyed) return;
    this.teardownGrid();
    this.destroyed = true;
  }

  private handleTap(record: SlotRecord): void {
    if (record.slot.earned) {
      this.handleEarnedTap(record);
    } else {
      this.handleSilhouetteTap(record);
    }
  }

  private handleEarnedTap(record: SlotRecord): void {
    if (record.popping) return;
    // `AudioManager.playPop` is a no-op while the sound setting is off (and
    // before the audio context exists), so the pop honours sound settings
    // by delegating to it rather than re-checking them here.
    AudioManager.getInstance().playPop();
    if (isReducedMotion()) {
      // No pop motion under reduced motion: report the tap straight away.
      this.deps.onEarnedTap(record.slot.gameId);
      return;
    }
    record.popping = true;
    let tween: Phaser.Tweens.Tween | undefined;
    tween = this.deps.scene.tweens.add({
      targets: record.image,
      scaleX: record.baseScale * CHILD_ALBUM_POP_SCALE,
      scaleY: record.baseScale * CHILD_ALBUM_POP_SCALE,
      duration: CHILD_ALBUM_POP_DURATION,
      yoyo: true,
      ease: "Back.out",
      onComplete: (): void => {
        if (tween !== undefined) this.activeTweens.delete(tween);
        record.popping = false;
        // A hide/destroy during the pop cancels the report: the album is
        // gone, so launching from it would be a ghost tap.
        if (this.destroyed || !this.shown) return;
        this.deps.onEarnedTap(record.slot.gameId);
      },
    });
    this.activeTweens.add(tween);
  }

  private handleSilhouetteTap(record: SlotRecord): void {
    if (record.wiggling) return;
    record.wiggling = true;
    let tween: Phaser.Tweens.Tween | undefined;
    tween = this.deps.scene.tweens.add({
      targets: record.image,
      // The scenes' wiggle, reduced-motion aware through the shared helpers.
      angle: motionScale(CHILD_ALBUM_WIGGLE_ANGLE, CHILD_ALBUM_WIGGLE_REDUCED_ANGLE),
      duration: motionDuration(CHILD_ALBUM_WIGGLE_DURATION, CHILD_ALBUM_WIGGLE_REDUCED_DURATION),
      yoyo: true,
      repeat: CHILD_ALBUM_WIGGLE_REPEATS,
      ease: "Sine.inOut",
      onComplete: (): void => {
        if (tween !== undefined) this.activeTweens.delete(tween);
        record.wiggling = false;
      },
    });
    this.activeTweens.add(tween);
    this.deps.onSilhouetteTap?.(record.slot.gameId);
  }

  /**
   * Removes every listener this component registered, stops pending
   * feedback tweens (their completions then report nothing), and destroys
   * the grid objects. Handlers captured before teardown stay inert.
   */
  private teardownGrid(): void {
    this.shown = false;
    for (const tween of this.activeTweens) tween.stop();
    this.activeTweens.clear();

    for (const record of this.records) {
      record.image.off("pointerdown", record.onPointerDown);
      record.image.off("pointerup", record.onPointerUp);
      record.pressed = false;
      record.popping = false;
      record.wiggling = false;
    }

    if (this.backdrop !== undefined) {
      if (this.backdropOnPointerDown !== undefined) {
        this.backdrop.off("pointerdown", this.backdropOnPointerDown);
      }
      if (this.backdropOnPointerUp !== undefined) {
        this.backdrop.off("pointerup", this.backdropOnPointerUp);
      }
      this.backdrop.destroy();
      this.backdrop = undefined;
      this.backdropOnPointerDown = undefined;
      this.backdropOnPointerUp = undefined;
    }

    for (const record of this.records) {
      record.image.destroy();
      record.stars?.destroy();
    }
    this.records = [];
  }
}
