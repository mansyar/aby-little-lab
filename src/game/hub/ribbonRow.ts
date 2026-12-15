import type Phaser from "phaser";
import type { GameId } from "../../types";
import { attachPressFeedback } from "../../utils/pressFeedback";
import { textStyle } from "../../utils/typography";
import { GAME_TILES } from "../hubTiles";
import { animateEntrance } from "./gridLayout";
import {
  RIBBON_ICON_DISPLAY,
  RIBBON_ICON_Y_OFFSET,
  RIBBON_LABEL_FONT_SIZE,
  RIBBON_LABEL_Y_OFFSET,
  RIBBON_TILE_HEIGHT,
  RIBBON_TILE_SPACING,
  RIBBON_TILE_WIDTH,
  RIBBON_TOP,
  TILE_ICON_TEXTURE_SIZE,
  TILE_ICON_Y_OFFSET,
} from "./hubGridConstants";
import { TIME_UP_TILE_ALPHA } from "./timeUpDim";

/** Alpha-only surface of ribbon art dimmed with the tiles at time-up. */
export interface RibbonDecoration {
  setAlpha(alpha: number): unknown;
}

/** The objects one built ribbon row owns, in draw order. */
export interface RibbonRow {
  tiles: Phaser.GameObjects.Rectangle[];
  gameIds: GameId[];
  objects: Phaser.GameObjects.GameObject[];
  /** One board-named label per rendered pick, owned by this row. */
  labels: Phaser.GameObjects.Text[];
  /** Ribbon icons and labels, dimmed by alpha without touching icon scale. */
  decorations: RibbonDecoration[];
}

/**
 * Builds one Today's-picks ribbon row: a named row of tiles above the board,
 * entrances staggered like the grid's. Gesture
 * wiring stays with the caller (it reads live HubScene state); the tiles
 * deliberately stay out of `grid.attractTargets` — this row is not part of
 * the board the attract wiggle, the e2e tile bridge, and the replay cue
 * read. Unknown game ids are skipped.
 */
export function buildRibbonRow(
  scene: Phaser.Scene,
  picks: readonly GameId[],
  wireGesture: (tile: Phaser.GameObjects.Rectangle, tileIndex: number) => void,
): RibbonRow {
  const tiles: Phaser.GameObjects.Rectangle[] = [];
  const gameIds: GameId[] = [];
  const objects: Phaser.GameObjects.GameObject[] = [];
  const labels: Phaser.GameObjects.Text[] = [];
  const decorations: RibbonDecoration[] = [];
  const indexByGameId = new Map(GAME_TILES.map((tile, index) => [tile.gameId, index]));
  const totalWidth =
    picks.length * RIBBON_TILE_WIDTH + Math.max(0, picks.length - 1) * RIBBON_TILE_SPACING;
  const startX = (scene.cameras.main.width - totalWidth) / 2;
  const centerY = RIBBON_TOP + RIBBON_TILE_HEIGHT / 2;
  let entranceIndex = 0;
  picks.forEach((gameId, slot) => {
    const tileIndex = indexByGameId.get(gameId);
    if (tileIndex === undefined) return;
    const entry = GAME_TILES[tileIndex];
    const x = startX + slot * (RIBBON_TILE_WIDTH + RIBBON_TILE_SPACING) + RIBBON_TILE_WIDTH / 2;
    const tile = scene.add.rectangle(x, centerY, RIBBON_TILE_WIDTH, RIBBON_TILE_HEIGHT, 0x2b6cb0);
    // Same flat storybook tile as the grid, with its own board-named label.
    tile.setStrokeStyle(4, 0x2d3748);
    tile.setInteractive();
    wireGesture(tile, tileIndex);
    tiles.push(tile);
    gameIds.push(gameId);
    objects.push(tile);

    const iconDisplay = entry.iconDisplay ?? RIBBON_ICON_DISPLAY;
    // Anchor on the ribbon's own icon offset, preserving only the per-tile
    // delta from the wide board. Applying a board offset directly would lift
    // overridden icons into the chip band above RIBBON_TOP (F1).
    const iconOffsetY =
      RIBBON_ICON_Y_OFFSET + ((entry.iconOffsetY ?? TILE_ICON_Y_OFFSET) - TILE_ICON_Y_OFFSET);
    const icon = scene.add.image(x, centerY + iconOffsetY, entry.tileKey);
    icon.setDisplaySize(iconDisplay, iconDisplay);
    objects.push(icon);
    decorations.push(icon);

    const label = scene.add.text(
      x,
      centerY + RIBBON_LABEL_Y_OFFSET,
      entry.label,
      textStyle({ fontSize: `${RIBBON_LABEL_FONT_SIZE}px`, color: "#ffffff" }),
    );
    label.setOrigin(0.5);
    objects.push(label);
    labels.push(label);
    decorations.push(label);

    animateEntrance(scene, [tile], entranceIndex++, {
      onComplete: () => attachPressFeedback(tile, { spring: true }),
    });
    animateEntrance(scene, [icon], entranceIndex++, {
      targetScale: iconDisplay / TILE_ICON_TEXTURE_SIZE,
    });
    animateEntrance(scene, [label], entranceIndex++);
  });
  return { tiles, gameIds, objects, labels, decorations };
}

/**
 * Dims ribbon icons and labels with the tiles. Alpha only: `applyTimeUpLock`
 * would reset the icon's display scale on restore.
 */
export function dimRibbonDecorations(decorations: Iterable<RibbonDecoration>): void {
  for (const decoration of decorations) decoration.setAlpha(TIME_UP_TILE_ALPHA);
}

/** Restores ribbon icons and labels to full alpha, preserving their scale. */
export function restoreRibbonDecorations(decorations: Iterable<RibbonDecoration>): void {
  for (const decoration of decorations) decoration.setAlpha(1);
}

/** Live Hub state the ribbon gesture reads at press/release time. */
export interface RibbonGestureDeps {
  /** Whether the daily budget currently locks every launch. */
  isTimeUp: () => boolean;
  /** Whether the board picker/Settings/album owns gestures right now. */
  gestureBlocked: () => boolean;
  /** Whether navigation is already locked by an in-flight launch. */
  isNavLocked: () => boolean;
  /** Locks navigation (single-flight) before an approved launch. */
  lockNav: () => void;
  /** Whether a board swipe is in flight. */
  isSwiping: () => boolean;
  /** Whether a group filter owns the board (ribbon hidden then). */
  isFiltered: () => boolean;
  /** Takes an approved release down the identical grid-tile launch path. */
  activateTile: (tileIndex: number, tile: Phaser.GameObjects.Rectangle) => void;
}

/**
 * The grid tile gesture, replicated for ribbon tiles against live Hub
 * state: a release navigates only after a matching press, and never while
 * time is up, navigation is locked, a swipe is in flight, a group filter
 * is active, or the picker/Settings owns gestures.
 */
export function wireRibbonTileGesture(
  tile: Phaser.GameObjects.Rectangle,
  tileIndex: number,
  deps: RibbonGestureDeps,
): void {
  let pressed = false;
  let releaseBlocked = false;
  tile.on("pointerdown", () => {
    pressed = true;
    releaseBlocked = deps.gestureBlocked();
  });
  for (const event of ["pointerout", "pointercancel"] as const) {
    tile.on(event, () => {
      pressed = false;
      releaseBlocked = false;
    });
  }
  tile.on("pointerup", () => {
    const hadPress = pressed;
    pressed = false;
    if (!hadPress) return;
    if (deps.isTimeUp()) return;
    if (deps.isNavLocked() || deps.isSwiping() || deps.isFiltered()) return;
    if (releaseBlocked || deps.gestureBlocked()) return;
    deps.lockNav();
    deps.activateTile(tileIndex, tile);
  });
}
