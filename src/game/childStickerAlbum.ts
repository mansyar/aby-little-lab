import type { GameId, Profile } from "../types";
import { GAME_REGISTRY, stickerKeyForGame } from "./gameRegistry";
import { type MasteryTier, tierOf } from "./masteryTiers";

/**
 * Pure derivation of the child-facing sticker album's slots from a profile.
 *
 * One slot per registered game, in registry (Hub) order, so the album always
 * shows the full collection the shelf is filled from. Earned state is the
 * profile's sticker flag alone (FR-2): lifetime completions never colour a
 * slot the sticker record has not earned, and an unlocked slot never shows
 * stars (FR-3). For an earned slot the tier follows the existing mastery
 * thresholds (`tierOf`: 1/5/15 completions) and the star count is that tier;
 * an earned sticker with no recorded wins yet (legacy/restored data) reads
 * as tier 1 with one star, mirroring `shelfMasteryTier` in the Hub shelf so
 * the same sticker never disagrees between the shelf and the album.
 *
 * The profile is read, never written — the same flags the Hub shelf and the
 * parent sticker album read, so no new profile shape exists here.
 */

/** The profile fields the derivation reads: the active profile's own records. */
export type ChildStickerAlbumProfile = Pick<Profile, "stickers" | "progress">;

/** One game's place in the child's sticker album. */
export interface ChildStickerAlbumSlot {
  readonly gameId: GameId;
  /** The game's own Hub label. */
  readonly label: string;
  /** The game's sticker texture key, resolved from the registry. */
  readonly stickerKey: string;
  /** Whether the profile's sticker record has earned this game. */
  readonly earned: boolean;
  /**
   * The slot's presentation tier: the earned slot's mastery tier (1–3), or 0
   * for a silhouette (an unearned slot shows no tier, whatever its wins).
   */
  readonly tier: MasteryTier;
  /** Star count for an earned slot (its tier); 0 for a silhouette. */
  readonly starCount: number;
  /** Lifetime completed sessions recorded for the game. */
  readonly wins: number;
}

/**
 * Derives the album's slots from a profile: one slot per `GAME_REGISTRY`
 * game (25 today), in registry order. A fresh profile yields every slot as
 * an unearned silhouette; earned slots carry their mastery tier and star
 * count from the game's recorded wins.
 */
export function deriveAlbumSlots(profile: ChildStickerAlbumProfile): ChildStickerAlbumSlot[] {
  return GAME_REGISTRY.map((game) => {
    const wins = profile.progress[game.gameId]?.wins ?? 0;
    const earned = profile.stickers[game.gameId]?.earned === true;
    const reached = tierOf(wins);
    // Shelf precedent (`shelfMasteryTier`): a stored sticker reads as tier 1
    // even before any win is recorded against it. Gated on the sticker flag
    // here, because the child album's colour and stars follow that flag.
    const tier: MasteryTier = earned ? (Math.max(reached, 1) as MasteryTier) : 0;
    return {
      gameId: game.gameId,
      label: game.label,
      stickerKey: stickerKeyForGame(game.gameId),
      earned,
      tier,
      starCount: earned ? tier : 0,
      wins,
    };
  });
}
