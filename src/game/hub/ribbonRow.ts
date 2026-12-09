import type Phaser from "phaser";
import type { GameId } from "../../types";
import { attachPressFeedback } from "../../utils/pressFeedback";
import { GAME_TILES } from "../hubTiles";
import { animateEntrance } from "./gridLayout";
import {
  RIBBON_ICON_DISPLAY,
  RIBBON_ICON_Y_OFFSET,
  RIBBON_TILE_HEIGHT,
  RIBBON_TILE_SPACING,
  RIBBON_TILE_WIDTH,
  RIBBON_TOP,
  TILE_ICON_TEXTURE_SIZE,
} from "./hubGridConstants";

/** The objects one built ribbon row owns, in draw order. */
export interface RibbonRow {
  tiles: Phaser.GameObjects.Rectangle[];
  gameIds: GameId[];
  objects: Phaser.GameObjects.GameObject[];
}

/**
 * Builds one Today's-picks ribbon row: a silent, textless row of icon-only
 * tiles above the board, entrances staggered like the grid's. Gesture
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
    // Same flat storybook tile as the grid, minus the label.
    tile.setStrokeStyle(4, 0x2d3748);
    tile.setInteractive();
    wireGesture(tile, tileIndex);
    tiles.push(tile);
    gameIds.push(gameId);
    objects.push(tile);

    const iconDisplay = entry.iconDisplay ?? RIBBON_ICON_DISPLAY;
    const icon = scene.add.image(
      x,
      centerY + (entry.iconOffsetY ?? RIBBON_ICON_Y_OFFSET),
      entry.tileKey,
    );
    icon.setDisplaySize(iconDisplay, iconDisplay);
    objects.push(icon);

    animateEntrance(scene, [tile], entranceIndex++, {
      onComplete: () => attachPressFeedback(tile, { spring: true }),
    });
    animateEntrance(scene, [icon], entranceIndex++, {
      targetScale: iconDisplay / TILE_ICON_TEXTURE_SIZE,
    });
  });
  return { tiles, gameIds, objects };
}
