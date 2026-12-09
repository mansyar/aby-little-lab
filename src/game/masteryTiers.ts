/**
 * Mastery tiers: a pure derivation from a game's lifetime completed-session
 * wins (`GameProgress.wins`). Tier 0 has no win yet, tier 1 is today's
 * first-completion sticker, and tiers 2 and 3 give replaying a game a
 * visible progression beyond the first sticker.
 *
 * Tiers are derived, never stored (NFR-1): existing profiles, restored
 * backups and profile resets all read correctly through `tierOf` alone, so
 * no schema change or migration is needed. `crossedTier` is the only
 * crossing signal, and it belongs to the session-end win path — callers
 * compare the wins before and after a completed session is recorded.
 * Deriving a tier on load, restore or reset must stay silent and never be
 * routed through `crossedTier` (FR-5).
 */

/** Mastery tier for a win count: 0 below 1 win, then 1 / 2 / 3. */
export type MasteryTier = 0 | 1 | 2 | 3;

/** Wins needed to reach tiers 1, 2 and 3 (index is tier − 1). */
export const MASTERY_TIER_THRESHOLDS: readonly [number, number, number] = [1, 5, 15];

/**
 * The tier a win count has reached: tier 3 at 15+ wins, tier 2 at 5+,
 * tier 1 at 1+, otherwise tier 0. Counts below the first threshold
 * (including negative or non-finite values, which normalized progress can
 * never carry) are tier 0.
 */
export function tierOf(wins: number): MasteryTier {
  if (wins >= MASTERY_TIER_THRESHOLDS[2]) return 3;
  if (wins >= MASTERY_TIER_THRESHOLDS[1]) return 2;
  if (wins >= MASTERY_TIER_THRESHOLDS[0]) return 1;
  return 0;
}

/**
 * The highest tier newly crossed between two win counts, or null when the
 * tier did not rise. A completed session normally adds exactly one win, so
 * at most one threshold is crossed; if a count ever jumped several
 * thresholds at once, only the highest newly crossed tier is reported.
 *
 * Session-end only: this compares wins around a recorded session result.
 * A restore or reset changes wins without a session, so it derives through
 * `tierOf` silently and must not be passed through here.
 */
export function crossedTier(beforeWins: number, afterWins: number): MasteryTier | null {
  const after = tierOf(afterWins);
  return after > tierOf(beforeWins) ? after : null;
}
