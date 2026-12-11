import { describe, expect, it } from "vitest";
import { deriveAlbumSlots } from "../../game/childStickerAlbum";
import { GAME_REGISTRY, stickerKeyForGame } from "../../game/gameRegistry";
import { createDefaultProfile } from "../../game/profileLogic";
import type { GameId, Profile } from "../../types";

const NOW = "2026-12-10T12:00:00.000Z";
const FIRST_GAME: GameId = GAME_REGISTRY[0].gameId;

/** A fresh profile with one game's sticker flag and win count set. */
function profileWith(gameId: GameId, state: { earned: boolean; wins: number }): Profile {
  const profile = createDefaultProfile("p1", "cat", NOW);
  profile.stickers[gameId] = { earned: state.earned, earnedAt: state.earned ? NOW : null };
  profile.progress[gameId] = { ...profile.progress[gameId], wins: state.wins };
  return profile;
}

describe("deriveAlbumSlots", () => {
  it("derives one slot per registered game, in registry order, with its sticker key", () => {
    const slots = deriveAlbumSlots(createDefaultProfile("p1", "cat", NOW));

    expect(slots).toHaveLength(25);
    expect(slots.map((slot) => slot.gameId)).toEqual(GAME_REGISTRY.map((game) => game.gameId));
    expect(slots.map((slot) => slot.label)).toEqual(GAME_REGISTRY.map((game) => game.label));
    for (const slot of slots) {
      expect(slot.stickerKey).toBe(stickerKeyForGame(slot.gameId));
    }
  });

  it("derives a fresh profile as all silhouettes: unearned, tier 0, no stars, no wins", () => {
    const slots = deriveAlbumSlots(createDefaultProfile("p1", "cat", NOW));

    for (const slot of slots) {
      expect(slot.earned).toBe(false);
      expect(slot.tier).toBe(0);
      expect(slot.starCount).toBe(0);
      expect(slot.wins).toBe(0);
    }
  });

  it.each([
    [0, 1],
    [1, 1],
    [4, 1],
    [5, 2],
    [14, 2],
    [15, 3],
  ])("gives an earned slot %i win(s) a tier/star count of %i", (wins, expected) => {
    // 0 wins with the sticker already stored is the legacy/restored edge the
    // Hub shelf reads as tier 1 (`shelfMasteryTier`); from 1 win up the
    // count follows `tierOf`'s 1/5/15 thresholds exactly.
    const slots = deriveAlbumSlots(profileWith(FIRST_GAME, { earned: true, wins }));

    const slot = slots.find((candidate) => candidate.gameId === FIRST_GAME);
    expect(slot?.earned).toBe(true);
    expect(slot?.wins).toBe(wins);
    expect(slot?.tier).toBe(expected);
    expect(slot?.starCount).toBe(expected);
  });

  it("keeps an unearned slot a silhouette with no stars however many wins it records", () => {
    // The sticker flag is authoritative (FR-2/FR-3): wins alone never colour
    // the slot or light its star row.
    const slots = deriveAlbumSlots(profileWith(FIRST_GAME, { earned: false, wins: 15 }));

    const slot = slots.find((candidate) => candidate.gameId === FIRST_GAME);
    expect(slot).toMatchObject({ earned: false, tier: 0, starCount: 0, wins: 15 });
  });

  it("mixes earned tiers and silhouettes by each game's own flags and wins", () => {
    const profile = createDefaultProfile("p1", "cat", NOW);
    const secondGame = GAME_REGISTRY[1].gameId;
    profile.stickers[FIRST_GAME] = { earned: true, earnedAt: NOW };
    profile.progress[FIRST_GAME] = { ...profile.progress[FIRST_GAME], wins: 5 };
    profile.stickers[secondGame] = { earned: true, earnedAt: NOW };
    profile.progress[secondGame] = { ...profile.progress[secondGame], wins: 1 };

    const slots = deriveAlbumSlots(profile);

    expect(slots[0]).toMatchObject({ gameId: FIRST_GAME, earned: true, tier: 2, starCount: 2 });
    expect(slots[1]).toMatchObject({ gameId: secondGame, earned: true, tier: 1, starCount: 1 });
    expect(slots.filter((slot) => slot.earned)).toHaveLength(2);
    expect(slots.slice(2).every((slot) => !slot.earned && slot.starCount === 0)).toBe(true);
  });

  it("is pure: deriving neither mutates the profile nor depends on call order", () => {
    const profile = profileWith(FIRST_GAME, { earned: true, wins: 4 });
    const before = JSON.stringify(profile);

    const first = deriveAlbumSlots(profile);
    const second = deriveAlbumSlots(profile);

    expect(second).toEqual(first);
    expect(JSON.stringify(profile)).toBe(before);
  });
});
