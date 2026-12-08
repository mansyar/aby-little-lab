import type Phaser from "phaser";
import { GAME_REGISTRY, stickerKeyForGame } from "../../game/gameRegistry";
import {
  EMPTY_SLOT_ALPHA,
  EMPTY_SLOT_DASH_COUNT,
  EMPTY_SLOT_LINE_WIDTH,
} from "../../game/hub/stickerShelf";
import { relativeLastPlayed } from "../../game/progressLogic";
import type { GameId, StickerData } from "../../types";
import { displayScale } from "../../utils/textureTiers";
import { textStyle } from "../../utils/typography";
import { DISABLED_COLOR, type ObjectBucket, OUTLINE_COLOR } from "./primitives";

/**
 * The sticker album page of the Learning Progress overlay, as a tested
 * module ahead of its overlay wiring: a registry-driven view model plus the
 * earned/unearned cell and grid rendering into the shared overlay bucket.
 *
 * Read-only by construction — cells are never interactive, and the builder
 * only reads the viewed profile's existing sticker record, so nothing here
 * can award a sticker, launch a game, or change the active profile.
 */

/** One game's place in the album: registry identity plus the viewed profile's state. */
export interface StickerAlbumCell {
  readonly gameId: GameId;
  /** The game's own Hub label. */
  readonly label: string;
  /** The game's sticker texture key, resolved from the registry. */
  readonly stickerKey: string;
  /** Whether the viewed profile has earned this sticker. */
  readonly earned: boolean;
  /**
   * Relative earned-timing label ("Today" / "Yesterday" / "N d ago"), or
   * null when there is no timing to show: unearned, or earned with a
   * missing/invalid `earnedAt` (legacy/restored data). Never a dash.
   */
  readonly earnedDateLabel: string | null;
}

/** The whole album page derived from one profile's sticker record. */
export interface StickerAlbumModel {
  /** One cell per registered game, in registry order. */
  readonly cells: readonly StickerAlbumCell[];
  /** Earned stickers, for the count header. */
  readonly earnedCount: number;
  /** Registered games — the header's denominator. */
  readonly totalCount: number;
  /** The count header text, e.g. "3 of 25 stickers". */
  readonly headerLabel: string;
}

/** Columns in the single-page grid (25 games fill 7 x 7 x 7 x 4 rows). */
export const ALBUM_COLUMNS = 7;
/** Display size of a cell's sticker texture or empty-slot ring (px). */
export const ALBUM_STICKER_SIZE = 28;
/** Horizontal pitch between cell centres (px). */
export const ALBUM_COLUMN_PITCH = 64;
/** Vertical pitch between cell centres (px). */
export const ALBUM_ROW_PITCH = 76;
/** Center-relative Y of the count header. */
export const ALBUM_HEADER_OFFSET_Y = -154;
/** Center-relative Y of the first row's sticker centre. */
export const ALBUM_GRID_TOP_OFFSET_Y = -122;
/** Offset from a cell's sticker centre to the top of its label (px). */
export const ALBUM_LABEL_OFFSET_Y = 16;
/** Offset from a cell's sticker centre to the top of its earned-date line (px). */
export const ALBUM_DATE_OFFSET_Y = 52;
/** Width a cell label wraps inside: the column pitch less a small margin. */
export const ALBUM_LABEL_WIDTH = 62;

/** The shared view state the album draws into. */
export interface StickerAlbumView {
  scene: Phaser.Scene;
  overlayObjects: ObjectBucket;
}

/**
 * The relative earned-timing label for one record, or null when the album
 * must show no timing: unearned stickers never carry one, and an earned
 * sticker whose `earnedAt` is missing or unparseable shows the sticker and
 * label without inventing a date (`relativeLastPlayed` says "—" there, which
 * the album omits instead of rendering).
 */
function earnedDateLabel(record: StickerData | undefined, now: Date): string | null {
  if (record?.earned !== true) return null;
  const earnedAt = record.earnedAt;
  if (typeof earnedAt !== "string" || earnedAt === "") return null;
  const label = relativeLastPlayed(earnedAt, now);
  return label === "—" ? null : label;
}

/**
 * Builds the album view model from the viewed profile's sticker record and
 * the game registry: one ordered cell per registered game (so a newly
 * registered game appears automatically and the total grows with it), plus
 * the earned/total header values, including the fresh-profile zero case.
 */
export function buildStickerAlbum(
  stickers: Partial<Record<GameId, StickerData>> | null | undefined,
  now: Date = new Date(),
): StickerAlbumModel {
  const cells = GAME_REGISTRY.map((game) => {
    const record = stickers?.[game.gameId];
    return {
      gameId: game.gameId,
      label: game.label,
      stickerKey: stickerKeyForGame(game.gameId),
      earned: record?.earned === true,
      earnedDateLabel: earnedDateLabel(record, now),
    };
  });
  const earnedCount = cells.filter((cell) => cell.earned).length;
  return {
    cells,
    earnedCount,
    totalCount: cells.length,
    headerLabel: `${earnedCount} of ${cells.length} stickers`,
  };
}

/**
 * The sticker centre of cell `index` for a panel centred at
 * (`centerX`, `centerY`): row-major over {@link ALBUM_COLUMNS} columns, so
 * the 25 registered games fill exactly four rows inside the existing panel's
 * content band (below the profile chips, above the page indicator).
 */
export function stickerAlbumCellPosition(
  index: number,
  centerX: number,
  centerY: number,
): { x: number; y: number } {
  const column = index % ALBUM_COLUMNS;
  const row = Math.floor(index / ALBUM_COLUMNS);
  return {
    x: centerX + (column - (ALBUM_COLUMNS - 1) / 2) * ALBUM_COLUMN_PITCH,
    y: centerY + ALBUM_GRID_TOP_OFFSET_Y + row * ALBUM_ROW_PITCH,
  };
}

/**
 * Draws an unearned cell's dashed empty slot around (0, 0), mirroring the
 * Hub shelf's ring geometry and `EMPTY_SLOT_*` presentation. The ink differs
 * from the shelf's white — on the cream panel a white dash would vanish,
 * where the shelf ring sits on saturated tiles — so it takes the panel
 * outline color at the shelf's alpha instead.
 */
function drawEmptySlot(graphics: Phaser.GameObjects.Graphics, radius: number): void {
  graphics.lineStyle(EMPTY_SLOT_LINE_WIDTH, OUTLINE_COLOR, EMPTY_SLOT_ALPHA);
  const segment = (Math.PI * 2) / EMPTY_SLOT_DASH_COUNT / 2;
  for (let i = 0; i < EMPTY_SLOT_DASH_COUNT; i += 1) {
    const start = i * segment * 2;
    graphics.beginPath();
    graphics.arc(0, 0, radius, start, start + segment, false);
    graphics.strokePath();
  }
}

/**
 * Draws the album page: the count header, then every cell in registry order —
 * earned stickers at full color with label and earned timing, unearned
 * stickers as dimmed dashed slots with their label and no timing. Every
 * object lands in the overlay lifecycle bucket; nothing is interactive.
 */
export function drawStickerAlbum(
  view: StickerAlbumView,
  centerX: number,
  centerY: number,
  model: StickerAlbumModel,
): void {
  const { scene, overlayObjects } = view;

  overlayObjects.push(
    scene.add
      .text(
        centerX,
        centerY + ALBUM_HEADER_OFFSET_Y,
        model.headerLabel,
        textStyle({
          color: "#2d3748",
          fontSize: "24px",
        }),
      )
      .setOrigin(0.5),
  );

  model.cells.forEach((cell, index) => {
    const { x, y } = stickerAlbumCellPosition(index, centerX, centerY);

    if (cell.earned) {
      // Full color: no tint, full alpha — the tier-derived scale only, so a
      // tier change resizes every album sticker together.
      const sticker = scene.add.image(x, y, cell.stickerKey);
      sticker.setScale(displayScale(cell.stickerKey, ALBUM_STICKER_SIZE));
      overlayObjects.push(sticker);
    } else {
      const slot = scene.add.graphics();
      slot.setPosition(x, y);
      drawEmptySlot(slot, ALBUM_STICKER_SIZE / 2);
      overlayObjects.push(slot);
    }

    overlayObjects.push(
      scene.add
        .text(
          x,
          y + ALBUM_LABEL_OFFSET_Y,
          cell.label,
          textStyle({
            color: "#2d3748",
            fontSize: "15px",
            align: "center",
            wordWrap: { width: ALBUM_LABEL_WIDTH },
          }),
        )
        .setOrigin(0.5, 0),
    );

    if (cell.earnedDateLabel !== null) {
      overlayObjects.push(
        scene.add
          .text(
            x,
            y + ALBUM_DATE_OFFSET_Y,
            cell.earnedDateLabel,
            textStyle({
              color: DISABLED_COLOR,
              fontSize: "13px",
              align: "center",
            }),
          )
          .setOrigin(0.5, 0),
      );
    }
  });
}

/**
 * Builds the album from one profile's sticker record and draws it in a single
 * call, so the overlay's paging wiring stays a one-line dispatch (the overlay
 * is at its module-size budget; see `drawActivityStrip` for the same split).
 * Read-only: the record is only read, never mutated.
 */
export function drawStickerAlbumPage(
  view: StickerAlbumView,
  centerX: number,
  centerY: number,
  stickers: Partial<Record<GameId, StickerData>> | null | undefined,
  now: Date = new Date(),
): void {
  drawStickerAlbum(view, centerX, centerY, buildStickerAlbum(stickers, now));
}
