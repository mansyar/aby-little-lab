import Phaser from "phaser";
import { CHILD_ALBUM_STAR_DEPTH, ChildStickerAlbum } from "../../components/ChildStickerAlbum";
import type { GameId } from "../../types";
import { attachPressFeedback } from "../../utils/pressFeedback";
import { displayScale, textureSizeFor } from "../../utils/textureTiers";
import { textStyle } from "../../utils/typography";
import { type ChildStickerAlbumProfile, deriveAlbumSlots } from "../childStickerAlbum";
import { stickerKeyForGame } from "../gameRegistry";

/** Displayed size of the album-tile emblem (the chip's old top-left spot). */
const ALBUM_TILE_DISPLAY = 72;
/** Kid-tappable hit box around the album tile, in game pixels. */
const ALBUM_TILE_HIT = 96;
/** Inset of the album tile's hit box from the screen corner. */
const ALBUM_TILE_INSET = 20;
/** Depth of the album's back control: above the backdrop, stickers and stars. */
const ALBUM_BACK_DEPTH = CHILD_ALBUM_STAR_DEPTH + 1;

/** Wiring the Hub scene lends the album controller. */
export interface HubAlbumDeps {
  scene: Phaser.Scene;
  /** The active profile the album and tile emblem derive from. */
  getActiveProfile: () => ChildStickerAlbumProfile;
  /** Runs on every open, before the album shows (cue/audio housekeeping). */
  onOpen: () => void;
  /**
   * Launches an earned tap through the Hub's existing navigation. The
   * album has already hidden when this runs, so a failed load's retry cue
   * lands on the board, not under the backdrop.
   */
  activateGame: (gameId: GameId) => void;
}

/** The Hub's top-left sticker album: tile, open/close, back and launch. */
export interface HubAlbumController {
  /** Creates the top-left album tile (once per Hub visit). */
  createTile(): void;
  /** Refreshes the tile emblem after a settings progress reset. */
  refreshTile(): void;
  /** Whether the album view is currently up (the grid's gesture gate). */
  isOpen(): boolean;
  /** Shutdown teardown: hides the album and drops the tile and back. */
  teardown(): void;
}

export function createHubAlbum(deps: HubAlbumDeps): HubAlbumController {
  const { scene } = deps;
  const album = new ChildStickerAlbum({
    scene,
    onEarnedTap: (gameId) => launchFromAlbum(gameId),
  });
  let albumTile: Phaser.GameObjects.Image | null = null;
  let albumBack: Phaser.GameObjects.Text | null = null;
  /** Album-tile press guard: a lone release never opens the album. */
  let albumTilePressed = false;
  /** Album-back press guard: a lone release never closes the album. */
  let albumBackPressed = false;
  /** At-most-once launch guard for earned album taps (reset on open). */
  let albumLaunchSent = false;

  /** Emblem texture for the album tile: the first earned slot's sticker, else the first slot's. */
  function albumTileTextureKey(): string {
    const slots = deriveAlbumSlots(deps.getActiveProfile());
    const earned = slots.find((slot) => slot.earned);
    return stickerKeyForGame((earned ?? slots[0]).gameId);
  }

  /**
   * Album-tile hit area in texture-frame space: ALBUM_TILE_HIT world pixels
   * centred on the frame, derived from the key's raster tier so the target
   * stays 96px at any tier.
   */
  function albumTileHitArea(textureKey: string): Phaser.Geom.Rectangle {
    const frameSize = textureSizeFor(textureKey);
    const hit = (ALBUM_TILE_HIT / ALBUM_TILE_DISPLAY) * frameSize;
    const offset = (frameSize - hit) / 2;
    return new Phaser.Geom.Rectangle(offset, offset, hit, hit);
  }

  /** Creates the top-left album tile in the spot the profile chip occupied. */
  function createTile(): void {
    const textureKey = albumTileTextureKey();
    const centre = ALBUM_TILE_INSET + ALBUM_TILE_HIT / 2;
    const tile = scene.add
      .image(centre, centre, textureKey)
      .setScale(displayScale(textureKey, ALBUM_TILE_DISPLAY))
      .setInteractive({
        // Hit areas live in texture-frame space, so the 96px world target
        // must be scaled by the frame size — a literal 96×96 frame rect
        // would shrink to a small corner box once the 256px sticker art
        // loads (and the tile centre would miss entirely).
        hitArea: albumTileHitArea(textureKey),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      });
    albumTile = tile;
    attachPressFeedback(tile);
    // A press must start on the tile: Phaser fires pointerup for releases
    // begun in the previous scene, and a lone release must not open here.
    tile.on("pointerdown", () => {
      albumTilePressed = true;
    });
    tile.on("pointerup", () => {
      if (!albumTilePressed) return;
      albumTilePressed = false;
      openAlbum();
    });
    tile.on("pointerout", () => {
      // Press feedback shrinks the tile; pointerout must not cancel the press.
    });
  }

  /** Refreshes the album-tile emblem after a settings progress reset. */
  function refreshTile(): void {
    const tile = albumTile;
    if (!tile?.scene) return;
    const textureKey = albumTileTextureKey();
    tile.setTexture(textureKey);
    tile.setScale(displayScale(textureKey, ALBUM_TILE_DISPLAY));
    const hitArea = albumTileHitArea(textureKey);
    tile.input?.hitArea.setTo(hitArea.x, hitArea.y, hitArea.width, hitArea.height);
  }

  /** Opens the album: board replaced, slots re-derived from the active profile. */
  function openAlbum(): void {
    deps.onOpen();
    albumLaunchSent = false;
    album.show(deriveAlbumSlots(deps.getActiveProfile()));
    createAlbumBack();
  }

  /** Closes the album and restores the board exactly as it was left. */
  function closeAlbum(): void {
    album.hide();
    destroyAlbumBack();
  }

  /** Creates the album's back control above the album layers. */
  function createAlbumBack(): void {
    destroyAlbumBack();
    const back = scene.add
      .text(
        ALBUM_TILE_INSET,
        ALBUM_TILE_INSET,
        "← Back",
        textStyle({ color: "#2d3748", fontSize: "20px" }),
      )
      .setOrigin(0, 0)
      .setDepth(ALBUM_BACK_DEPTH)
      .setInteractive({
        hitArea: new Phaser.Geom.Rectangle(0, 0, ALBUM_TILE_HIT, ALBUM_TILE_HIT),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      });
    attachPressFeedback(back);
    // A press must start on the back control: the release that opened the
    // album is delivered over this same corner, and a lone release must not
    // close what it just opened (the tile and sticker guards above).
    back.on("pointerdown", () => {
      albumBackPressed = true;
    });
    back.on("pointerup", () => {
      if (!albumBackPressed) return;
      albumBackPressed = false;
      closeAlbum();
    });
    albumBack = back;
  }

  /** Removes the album back control if present. */
  function destroyAlbumBack(): void {
    albumBack?.destroy();
    albumBack = null;
    albumBackPressed = false;
  }

  /**
   * Earned album tap (the view already popped): launch at most once through
   * the existing Hub navigation. The album hides first so a load failure's
   * retry cue is visible on the board, not buried under the backdrop.
   */
  function launchFromAlbum(gameId: GameId): void {
    if (albumLaunchSent) return;
    albumLaunchSent = true;
    closeAlbum();
    deps.activateGame(gameId);
  }

  return {
    createTile,
    refreshTile,
    isOpen: () => album.isOpen(),
    teardown(): void {
      // Hide, not destroy: the Hub scene instance lives for the app's
      // lifetime and is re-created on every return from a game, so a
      // destroyed album could never open again on later visits.
      album.hide();
      albumTile?.destroy();
      albumTile = null;
      destroyAlbumBack();
    },
  };
}
