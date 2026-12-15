import { textureSizeFor } from "../../utils/textureTiers";

/**
 * Shared named constants for the Hub tile grid, extracted from the
 * `hubGrid.ts` orchestrator. Concern-specific constants live beside their
 * concern's code: the sticker shelf constants live in
 * `src/game/hub/stickerShelf.ts`, the time-up dimming constants in
 * `src/game/hub/timeUpDim.ts`, and the paged interaction constants (page
 * slide/dots/swipe) in `src/game/hub/pageBoard.ts`; this module holds the
 * layout/entrance constants every grid concern reads.
 */

/** Wide (7-column, 4-row board) grid tile size and spacing (px). */
export const TILE_WIDTH = 120;
/**
 * 25 tiles render as 7/7/7 + 4 on the wide board. Width is narrower than the
 * old 6-column board so a ribbon row (RIBBON_* below) fits above the board
 * inside the fixed 1024x768 canvas; tile height is unchanged, preserving the
 * 64px touch-target threshold derivation (NARROW_SCALE_THRESHOLD = 64/116),
 * the icon/label offsets, and the sticker-shelf band designed around 116.
 * The 4-row board is 518px tall (4x116 + 3x18), so anchoring its top edge at
 * WIDE_BOARD_TOP (242) clears the ribbon row above it and its bottom edge
 * lands at 760 with an 8px margin. All 25 games stay reachable from the All
 * view, no paging required.
 */
export const TILE_HEIGHT = 116;
export const TILE_SPACING = 22;
/**
 * Vertical gap between wide-board rows (px). Two px tighter per gap than
 * TILE_SPACING so the board fits between the ribbon row and the canvas
 * bottom; tile size is untouched.
 */
export const TILE_ROW_SPACING = 18;
/**
 * Today's-picks ribbon row (px): a row of labelled tiles reusing the grid
 * tile height — each pick pairs its icon with a board-named text label beneath
 * it — following the grid-tile touch-floor precedent (116 logical), not the
 * 84px chip precedent. Its top edge sits
 * flush below the chip band (CHIP_ROW_CENTER_Y 66 + CHIP_HEIGHT 84 / 2 =
 * 108); the band's hit zones end there, so ribbon tiles stay fully tappable
 * and no chip zone swallows ribbon taps. Tiles are wider than grid tiles so
 * the row reads as its own surface while keeping the same height.
 */
export const RIBBON_TOP = 108;
export const RIBBON_TILE_WIDTH = 176;
export const RIBBON_TILE_HEIGHT = TILE_HEIGHT;
export const RIBBON_TILE_SPACING = 24;
/** Display size of the game icon artwork on a ribbon tile (px). */
export const RIBBON_ICON_DISPLAY = 72;
/** Vertical offset of the ribbon icon from the tile center (px): lifted for its label. */
export const RIBBON_ICON_Y_OFFSET = -16;
/** Vertical offset of the ribbon label below the tile center (px). */
export const RIBBON_LABEL_Y_OFFSET = 36;
/** Font size of the ribbon label (px): above the 15px legibility floor. */
export const RIBBON_LABEL_FONT_SIZE = 16;
/**
 * Top edge of the wide board (px): one ribbon row plus one row gap below
 * RIBBON_TOP (108 + 116 + 18 = 242), so row 0 tiles are fully tappable and
 * nothing crowds the ribbon.
 */
export const WIDE_BOARD_TOP = RIBBON_TOP + RIBBON_TILE_HEIGHT + TILE_ROW_SPACING;
export const GRID_COLS = 7;
export const GRID_ROWS = 4;
/** Display size of the game icon artwork on each tile (px). */
export const TILE_ICON_DISPLAY = 64;
/** Tile icon textures are rasterized at this size (matches PreloadScene). */
export const TILE_ICON_TEXTURE_SIZE = textureSizeFor("tile_shape_sorter");
/** Vertical offset of the tile icon above the tile center (px). */
export const TILE_ICON_Y_OFFSET = -40;
/** Vertical offset of the secondary text label below the tile center (px). */
export const TILE_LABEL_Y_OFFSET = 20;
/** Font size of the secondary text label on wide tiles (px). */
export const TILE_LABEL_FONT_SIZE = 17;

/** Delay between consecutive entrance elements (ms). */
export const ENTRANCE_STAGGER = 40;
/** Duration of each element's entrance tween (ms). */
export const ENTRANCE_DURATION = 300;
/**
 * Gentle scale "breathe" pulse for idle tiles (1 = none). Scale-only motion
 * keeps icon/label/shelf geometry fixed, unlike a vertical bob which can
 * visually collide with the fixed shelf slots.
 */
export const BOB_AMPLITUDE = 1.025;
/** Duration of one tile breathe loop (ms). */
export const BOB_DURATION = 2500;
/** Phase offset between tile breathe loops (ms). */
export const BOB_PHASE_OFFSET = 200;
/**
 * Settle gap between the entrance pop and the first breathe loop (ms).
 * Named from the previous inline `ENTRANCE_DURATION + 50` magic number.
 */
export const BOB_SETTLE_DELAY = 50;

/**
 * Paged (narrow-viewport) tile furniture offsets. Tile size, spacing and
 * anchoring live in src/game/hubPaging.ts (PAGED_TILE_*); the per-tile
 * furniture below scales with the paged tile. The paged board now anchors
 * below the ribbon row like the wide board (top edge 242), so its tile
 * height is 176 (was 196, when the board was vertically centred): icon and
 * label offsets shrink to match, keeping the icon inside the tile (icon top
 * = center - 46 - 42 = -88, flush with the tile top edge) and the label
 * clear of the shelf band at the tile bottom.
 */
/** Display size of the game icon artwork on a paged tile (px). */
export const PAGED_ICON_DISPLAY = 84;
/** Vertical offset of the paged tile icon above the tile center (px). */
export const PAGED_ICON_Y_OFFSET = -46;
/** Vertical offset of the paged tile label below the tile center (px). */
export const PAGED_LABEL_Y_OFFSET = 40;
/** Label font size on paged tiles (px). */
export const PAGED_LABEL_FONT_SIZE = 20;
