import type { GameId } from "../../types";
import { MASTERY_TIER_THRESHOLDS, tierOf } from "../masteryTiers";
import { todayKey } from "../playTimeLogic";

/**
 * Today's picks — a pure, deterministic daily derivation over signals the
 * Hub already stores (FR-1, FR-2). Nothing is persisted: the picks are a
 * function of the injected date's local calendar day, the per-game
 * `wins`/`lastPlayedAt` signals, and the caller's games order. The same
 * inputs always yield the same picks, and nothing here mutates them.
 *
 * The balanced mix (brief: "should not all come from one bucket"):
 *
 * 1. Untried first — one game never played (missing/empty/unparseable
 *    `lastPlayedAt`, the same convention as `prewarm.ts`/`replayVariety.ts`).
 * 2. Longest-not-played — one tried game, oldest `lastPlayedAt` first.
 * 3. Nearest tier threshold — one game below tier 3 with the fewest wins
 *    to its next threshold in `MASTERY_TIER_THRESHOLDS` (1/5/15, via
 *    `tierOf`), ties broken by longest-not-played.
 *
 * Empty buckets are skipped without duplicating a game already picked,
 * and any slot still open is filled in bucket order (untried →
 * longest-not-played → nearest-threshold → the day's rotated games
 * order). The result is exactly `min(TODAYS_PICKS_COUNT, unique games)`
 * unique picks.
 *
 * Tie-breaks are the only place the date enters: higher-priority signals
 * always win regardless of the day, and exact ties resolve by a rotation
 * of the caller's games order keyed to the local day number, so a tied
 * profile (brand-new, or every signal equal) advances one place per day
 * while a profile with distinct signals is stable all day and across
 * days. Degenerate signals — a null/missing progress record or entry,
 * a non-finite or negative win count, an unparseable stamp — sanitize
 * to "untried / 0 wins" instead of throwing.
 */

export const TODAYS_PICKS_COUNT = 3;

/** The only stored signals the derivation reads; everything else is ignored. */
export interface PicksSignal {
  readonly wins?: number | null;
  readonly lastPlayedAt?: string | null;
}

/** A partial per-game signal record; a full progress record is assignable. */
export type PicksProgress = Readonly<Partial<Record<GameId, PicksSignal | null | undefined>>>;

/**
 * The local calendar day the picks derive for, as `YYYY-MM-DD`
 * (`todayKey`, FR-2). Pure for a given instant; inject `now` in tests so
 * no assertion depends on the wall clock.
 */
export function todaysPicksDayKey(now: Date = new Date()): string {
  return todayKey(now);
}

interface Candidate {
  readonly gameId: GameId;
  /** Position in the day's rotated games order — the final tie-break. */
  readonly rotatedIndex: number;
  /** Parsed `lastPlayedAt` epoch ms; `-Infinity` means untried. */
  readonly stamp: number;
  readonly wins: number;
  /** Wins to the next tier threshold; `Infinity` at tier 3. */
  readonly gap: number;
}

/** Three-way compare that stays well-defined at `-Infinity`/`Infinity`. */
function compareNumbers(a: number, b: number): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** Parsed stamp, or `-Infinity` for missing/empty/unparseable (untried). */
function stampOf(signal: PicksSignal | null | undefined): number {
  const raw = signal?.lastPlayedAt;
  if (typeof raw !== "string" || raw === "") return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

/** Win count sanitized to a finite, non-negative number. */
function winsOf(signal: PicksSignal | null | undefined): number {
  const raw = signal?.wins;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 0;
}

/** Wins to the next mastery threshold via `tierOf`; `Infinity` at tier 3. */
function gapOf(wins: number): number {
  const tier = tierOf(wins);
  if (tier === 0) return MASTERY_TIER_THRESHOLDS[0] - wins;
  if (tier === 1) return MASTERY_TIER_THRESHOLDS[1] - wins;
  if (tier === 2) return MASTERY_TIER_THRESHOLDS[2] - wins;
  return Number.POSITIVE_INFINITY;
}

/**
 * Whole days since the epoch for the injected instant's local calendar
 * day. Routing through the local day key keeps same-evening calls
 * identical to same-morning ones and lets the rotation advance exactly
 * once per local midnight. An invalid date contributes offset 0.
 */
function dayNumberOf(now: Date): number {
  const [year, month, day] = todaysPicksDayKey(now).split("-").map(Number);
  const days = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1) / 86_400_000;
  return Number.isFinite(days) ? days : 0;
}

/**
 * Derive today's picks: up to `TODAYS_PICKS_COUNT` unique game ids from
 * `games` (duplicates ignored), balanced across untried /
 * longest-not-played / nearest-tier-threshold as documented above.
 */
export function todaysPicks(
  progress: PicksProgress | null | undefined,
  games: readonly GameId[],
  now: Date = new Date(),
): GameId[] {
  const uniqueGames = [...new Set(games ?? [])];
  const count = uniqueGames.length;
  if (count === 0) return [];

  const dayOffset = ((dayNumberOf(now) % count) + count) % count;
  const rotatedGames = [...uniqueGames.slice(dayOffset), ...uniqueGames.slice(0, dayOffset)];

  const candidates: Candidate[] = rotatedGames.map((gameId, rotatedIndex) => {
    const signal = progress?.[gameId] ?? undefined;
    const wins = winsOf(signal);
    return {
      gameId,
      rotatedIndex,
      stamp: stampOf(signal),
      wins,
      gap: gapOf(wins),
    };
  });

  const byRotatedIndex = (a: Candidate, b: Candidate): number =>
    compareNumbers(a.rotatedIndex, b.rotatedIndex);
  const byLongestNotPlayed = (a: Candidate, b: Candidate): number =>
    compareNumbers(a.stamp, b.stamp) || byRotatedIndex(a, b);
  const byNearestThreshold = (a: Candidate, b: Candidate): number =>
    compareNumbers(a.gap, b.gap) || compareNumbers(a.stamp, b.stamp) || byRotatedIndex(a, b);

  // Candidates are built in rotated order, so the untried bucket and the
  // phase-3 fallback inherit that order without re-sorting.
  const untriedBucket = candidates.filter(
    (candidate) => candidate.stamp === Number.NEGATIVE_INFINITY,
  );
  const longestBucket = candidates
    .filter((candidate) => candidate.stamp !== Number.NEGATIVE_INFINITY)
    .sort(byLongestNotPlayed);
  const nearestBucket = candidates
    .filter((candidate) => candidate.gap !== Number.POSITIVE_INFINITY)
    .sort(byNearestThreshold);
  const fillOrder = [...untriedBucket, ...longestBucket, ...nearestBucket, ...candidates];

  const picks: GameId[] = [];
  const picked = new Set<GameId>();
  const takeFirst = (bucket: readonly Candidate[]): void => {
    if (picks.length >= TODAYS_PICKS_COUNT) return;
    const next = bucket.find((candidate) => !picked.has(candidate.gameId));
    if (next) {
      picked.add(next.gameId);
      picks.push(next.gameId);
    }
  };

  takeFirst(untriedBucket);
  takeFirst(longestBucket);
  takeFirst(nearestBucket);
  for (const candidate of fillOrder) {
    if (picks.length >= TODAYS_PICKS_COUNT) break;
    if (!picked.has(candidate.gameId)) {
      picked.add(candidate.gameId);
      picks.push(candidate.gameId);
    }
  }

  return picks;
}
