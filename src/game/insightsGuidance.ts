import type { GameId, GameProgress } from "../types";
import { GAME_REGISTRY } from "./gameRegistry";
import { normalizeProgressMap } from "./progressLogic";

/**
 * The one next-step suggestion a parent sees on the Progress Overview,
 * derived deterministically from a profile's existing progress.
 *
 * This module is pure and total. It reads neither the clock (the caller
 * passes `now`), nor storage, nor the active profile: the caller decides
 * whose progress to hand it. Every stored record goes through the same
 * normaliser the storage layer uses, so malformed counters and timestamps
 * become zeros and nulls instead of throws or NaNs. It makes one pass over
 * the registry, builds each game's evidence once, and picks exactly one
 * winner — or the neutral fallback when no game qualifies for any category.
 *
 * Category priority (FR-3) is fixed: low accuracy, then rarely finished,
 * then stale, then untried. A game may qualify for several categories; the
 * highest-priority category with any candidate wins, whichever game that is.
 *
 * Intra-category ordering (the deterministic tie-breaks behind FR-3):
 * - low accuracy: lowest accuracy ratio first, then the most answer taps
 *   (the firmer evidence), then registry order;
 * - rarely finished: lowest clamped finish share first, then the most
 *   plays, then registry order;
 * - stale: the most calendar days since last played first, then the most
 *   plays, then registry order;
 * - untried: registry order alone — every untried game has identical
 *   (zero) evidence by definition.
 */

/** Minimum scored answer taps before accuracy means anything (FR-2). */
export const GUIDANCE_LOW_ACCURACY_MIN_TAPS = 10;

/** Accuracy strictly below this percent is low; exactly this is not (FR-2). */
export const GUIDANCE_LOW_ACCURACY_MAX_PERCENT = 60;

/** Minimum plays before a finish share means anything (FR-2). */
export const GUIDANCE_RARELY_FINISHED_MIN_PLAYS = 3;

/** Clamped finish share strictly below this percent is rarely finished (FR-2). */
export const GUIDANCE_RARELY_FINISHED_MAX_PERCENT = 50;

/** A game is stale only when its last-played day is more than this many local calendar days ago (FR-2). */
export const GUIDANCE_STALE_AFTER_DAYS = 14;

/** Shown when no game qualifies for any category. Names no game (FR-5). */
export const GUIDANCE_FALLBACK_LINE =
  "Keep exploring together — not enough play yet to suggest a focus game.";

/** The four ways a game can become the suggested next step, in priority order. */
export type GuidanceCategory = "low-accuracy" | "rarely-finished" | "stale" | "untried";

/**
 * The normalised numbers behind one game's classification, exactly as the
 * suggestion describes them. `wins` is the stored count; `clampedWins` is
 * that count capped at `plays`, because a malformed record can claim more
 * finishes than plays and the finish share must never exceed 100%.
 * `accuracyPercent` and `finishPercent` are rounded whole percents, or null
 * when their denominator is zero. `daysSincePlayed` is a local-calendar-day
 * gap (negative for a future timestamp), or null when the stored timestamp
 * is missing or unparseable.
 */
export interface GuidanceEvidence {
  gameId: GameId;
  label: string;
  /** Position in the registry — the final tie-break, named so tests can pin it. */
  registryIndex: number;
  plays: number;
  wins: number;
  clampedWins: number;
  correct: number;
  wrong: number;
  /** Exploratory taps, counted for the record and never scored. */
  probes: number;
  /** Scored answer taps only: correct + wrong. Probes never enter this. */
  taps: number;
  accuracyPercent: number | null;
  finishPercent: number | null;
  daysSincePlayed: number | null;
}

/**
 * The derivation's single answer. When a game qualifies, `category`,
 * `gameId`, `label` and `evidence` all name it and `line` is its suggestion.
 * When nothing qualifies, the three names and the evidence are null and
 * `line` is the neutral fallback — the page can always print `line`.
 */
export interface InsightsGuidance {
  category: GuidanceCategory | null;
  gameId: GameId | null;
  label: string | null;
  line: string;
  evidence: GuidanceEvidence | null;
}

/** Category priority, highest first (FR-3). */
const CATEGORY_PRIORITY: readonly GuidanceCategory[] = [
  "low-accuracy",
  "rarely-finished",
  "stale",
  "untried",
];

/**
 * A game's evidence plus the exact ratios its category ordering sorts by.
 * The ratios stay internal: the page prints the rounded percents in the
 * evidence, but ties must break on the true shares, not their roundings.
 */
interface GuidanceCandidate {
  evidence: GuidanceEvidence;
  accuracyRatio: number | null;
  finishRatio: number | null;
}

/** Registry labels by game id, mirroring the summary module's lookup. */
const LABELS = new Map(GAME_REGISTRY.map((entry) => [entry.gameId, entry.label] as const));

/** `n` with its noun in the right number: the helper `insightsSummary` uses. */
function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

/**
 * The whole days since the local calendar day a date falls on, as an offset
 * from the epoch. Converting the local year/month/day through `Date.UTC`
 * counts calendar days, so a 23- or 25-hour daylight-saving day is still one
 * day — the same trick `playTimeLogic.relativeLastPlayed` uses.
 */
function localDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

/**
 * Local-calendar days from the played day to today, or null when the stored
 * timestamp is missing, unparseable, or `now` itself is invalid. A future
 * timestamp yields a negative gap: a real parseable day, but never stale.
 */
function calendarDayGap(lastPlayedAt: string | null, now: Date): number | null {
  if (lastPlayedAt === null) return null;
  const played = new Date(lastPlayedAt);
  if (Number.isNaN(played.getTime()) || Number.isNaN(now.getTime())) return null;
  return localDayNumber(now) - localDayNumber(played);
}

/** `part` as a whole percent of `whole`, or null when `whole` is zero. */
function percentOf(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/**
 * The suggestion line for a chosen game. The copy stays an invitation to try
 * the game together next and states the evidence plainly; it never calls a
 * game avoided, weak, or behind. Percentages are present by construction —
 * each category requires a non-zero denominator — and the `?? 0` fallbacks
 * only keep the function total if that construction ever changes.
 */
function lineFor(category: GuidanceCategory, evidence: GuidanceEvidence): string {
  const next = `Try ${evidence.label} together next`;
  switch (category) {
    case "low-accuracy":
      return `${next} · answers there have been trickier so far (${evidence.accuracyPercent ?? 0}% correct from ${plural(evidence.taps, "answer", "answers")})`;
    case "rarely-finished":
      return `${next} · started ${plural(evidence.plays, "time", "times")}, finished ${plural(evidence.clampedWins, "time", "times")} (${evidence.finishPercent ?? 0}% finished)`;
    case "stale":
      return `${next} · last played ${plural(evidence.daysSincePlayed ?? 0, "day", "days")} ago`;
    case "untried":
      return `${next} · not played yet`;
  }
}

/** Lowest accuracy first, then most taps, then registry order. */
function byLowestAccuracy(a: GuidanceCandidate, b: GuidanceCandidate): number {
  const accuracy = (a.accuracyRatio ?? 1) - (b.accuracyRatio ?? 1);
  if (accuracy !== 0) return accuracy;
  if (a.evidence.taps !== b.evidence.taps) return b.evidence.taps - a.evidence.taps;
  return a.evidence.registryIndex - b.evidence.registryIndex;
}

/** Lowest clamped finish share first, then most plays, then registry order. */
function byLowestFinishShare(a: GuidanceCandidate, b: GuidanceCandidate): number {
  const finish = (a.finishRatio ?? 1) - (b.finishRatio ?? 1);
  if (finish !== 0) return finish;
  if (a.evidence.plays !== b.evidence.plays) return b.evidence.plays - a.evidence.plays;
  return a.evidence.registryIndex - b.evidence.registryIndex;
}

/** Most days since played first, then most plays, then registry order. */
function byLongestUnplayed(a: GuidanceCandidate, b: GuidanceCandidate): number {
  const days = (b.evidence.daysSincePlayed ?? 0) - (a.evidence.daysSincePlayed ?? 0);
  if (days !== 0) return days;
  if (a.evidence.plays !== b.evidence.plays) return b.evidence.plays - a.evidence.plays;
  return a.evidence.registryIndex - b.evidence.registryIndex;
}

/** Registry order alone: untried evidence is identical by definition. */
function byRegistryOrder(a: GuidanceCandidate, b: GuidanceCandidate): number {
  return a.evidence.registryIndex - b.evidence.registryIndex;
}

/** The ordering a category's candidates compete under. */
function comparatorFor(
  category: GuidanceCategory,
): (a: GuidanceCandidate, b: GuidanceCandidate) => number {
  switch (category) {
    case "low-accuracy":
      return byLowestAccuracy;
    case "rarely-finished":
      return byLowestFinishShare;
    case "stale":
      return byLongestUnplayed;
    case "untried":
      return byRegistryOrder;
  }
}

/**
 * Derives the single guidance result for one profile's progress.
 *
 * Threshold comparisons cross-multiply (`correct * 100 < 60 * taps`) rather
 * than dividing, so the strict "below" boundaries of FR-2 are exact integer
 * arithmetic: 6 of 10 is never low accuracy, however the ratio rounds.
 * Probes are evidence about exploration only; only scored taps
 * (correct + wrong) can classify a game on accuracy, which is why games
 * with no scored answers (Pop & Freeze, Animal Trace, Fix-It's looks) can
 * still qualify through the plays-based categories but never through
 * low accuracy.
 */
export function deriveInsightsGuidance(
  progress: Partial<Record<GameId, GameProgress>> | null | undefined,
  now: Date = new Date(),
): InsightsGuidance {
  const normalised = normalizeProgressMap(progress);
  const buckets: Record<GuidanceCategory, GuidanceCandidate[]> = {
    "low-accuracy": [],
    "rarely-finished": [],
    stale: [],
    untried: [],
  };

  let registryIndex = 0;
  for (const { gameId } of GAME_REGISTRY) {
    const stats = normalised[gameId];
    const taps = stats.correct + stats.wrong;
    const clampedWins = Math.min(stats.wins, stats.plays);
    const daysSincePlayed = calendarDayGap(stats.lastPlayedAt, now);
    const evidence: GuidanceEvidence = {
      gameId,
      label: LABELS.get(gameId) ?? gameId,
      registryIndex,
      plays: stats.plays,
      wins: stats.wins,
      clampedWins,
      correct: stats.correct,
      wrong: stats.wrong,
      probes: stats.probes,
      taps,
      accuracyPercent: percentOf(stats.correct, taps),
      finishPercent: percentOf(clampedWins, stats.plays),
      daysSincePlayed,
    };
    const candidate: GuidanceCandidate = {
      evidence,
      accuracyRatio: taps > 0 ? stats.correct / taps : null,
      finishRatio: stats.plays > 0 ? clampedWins / stats.plays : null,
    };

    if (
      taps >= GUIDANCE_LOW_ACCURACY_MIN_TAPS &&
      stats.correct * 100 < GUIDANCE_LOW_ACCURACY_MAX_PERCENT * taps
    ) {
      buckets["low-accuracy"].push(candidate);
    }
    if (
      stats.plays >= GUIDANCE_RARELY_FINISHED_MIN_PLAYS &&
      clampedWins * 100 < GUIDANCE_RARELY_FINISHED_MAX_PERCENT * stats.plays
    ) {
      buckets["rarely-finished"].push(candidate);
    }
    if (daysSincePlayed !== null && daysSincePlayed > GUIDANCE_STALE_AFTER_DAYS) {
      buckets.stale.push(candidate);
    }
    // Untried requires no plays, wins, or scored answers and no valid played
    // day. A parseable timestamp is a valid played day even when it is not a
    // plausible one; an invalid one is not, so it cannot rescue a game from
    // untried. Probes alone are neither answers nor plays.
    if (stats.plays === 0 && stats.wins === 0 && taps === 0 && daysSincePlayed === null) {
      buckets.untried.push(candidate);
    }
    registryIndex += 1;
  }

  for (const category of CATEGORY_PRIORITY) {
    const bucket = buckets[category];
    if (bucket.length === 0) continue;
    const compare = comparatorFor(category);
    let best = bucket[0];
    for (const candidate of bucket) {
      if (compare(candidate, best) < 0) best = candidate;
    }
    return {
      category,
      gameId: best.evidence.gameId,
      label: best.evidence.label,
      line: lineFor(category, best.evidence),
      evidence: best.evidence,
    };
  }

  return {
    category: null,
    gameId: null,
    label: null,
    line: GUIDANCE_FALLBACK_LINE,
    evidence: null,
  };
}
