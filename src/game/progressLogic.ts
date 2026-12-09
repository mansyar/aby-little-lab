import type { DayActivity, GameId, GameProgress } from "../types";
import { GAME_IDS } from "../types";
import { updateRecentWindow, WINDOW_SIZE } from "./adaptiveLogic";
import type { MasteryTier } from "./masteryTiers";
import { crossedTier } from "./masteryTiers";
import { todayKey } from "./playTimeLogic";

/**
 * Pure logic for per-profile learning progress. Each profile tracks, per
 * game: how many sessions were started (plays), how many were completed
 * (wins — every completed session is a win by design), correct/wrong answer
 * taps, the last time the game was played, and a rolling window of recent
 * tap results driving adaptive difficulty. A separate activity list
 * aggregates plays per day (pruned to the last 7 days) for the report's
 * activity strip.
 */

/** Wins required for a game to count as "mastered". */
export const MASTERY_WINS = 3;

/** Number of days kept in the activity strip (today + 6 prior). */
export const ACTIVITY_DAYS = 7;

/** Fresh per-game progress: zeroed stats and no last-played timestamp. */
export function createDefaultProgress(): GameProgress {
  return { plays: 0, wins: 0, correct: 0, wrong: 0, probes: 0, lastPlayedAt: null, recent: [] };
}

/** Fresh progress map: zeroed stats for every game id. */
export function createDefaultProgressMap(): Record<GameId, GameProgress> {
  return Object.fromEntries(GAME_IDS.map((id) => [id, createDefaultProgress()])) as Record<
    GameId,
    GameProgress
  >;
}

/** Backfills a raw progress entry: invalid counts become 0, timestamps must be strings. */
export function normalizeProgress(raw: Partial<GameProgress> | null | undefined): GameProgress {
  const count = (value: unknown): number =>
    typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0;
  const stamp = (value: unknown): string | null =>
    typeof value === "string" && value !== "" ? value : null;
  const window = (value: unknown): boolean[] =>
    Array.isArray(value) ? value.filter((tap) => typeof tap === "boolean").slice(-WINDOW_SIZE) : [];
  return {
    plays: count(raw?.plays),
    wins: count(raw?.wins),
    correct: count(raw?.correct),
    wrong: count(raw?.wrong),
    // Absent in saves written before probes existed: an old save reads as zero.
    probes: count(raw?.probes),
    lastPlayedAt: stamp(raw?.lastPlayedAt),
    recent: window(raw?.recent),
  };
}

/** Merges raw saved progress over defaults, backfilling any missing game ids. */
export function normalizeProgressMap(
  raw: Partial<Record<GameId, GameProgress>> | null | undefined,
): Record<GameId, GameProgress> {
  const merged = { ...createDefaultProgressMap(), ...raw };
  return Object.fromEntries(GAME_IDS.map((id) => [id, normalizeProgress(merged[id])])) as Record<
    GameId,
    GameProgress
  >;
}

/** Records a started play: increments plays and stamps the last-played time. */
export function recordPlay(
  progress: Partial<GameProgress> | null | undefined,
  now = new Date(),
): GameProgress {
  const p = normalizeProgress(progress);
  return { ...p, plays: p.plays + 1, lastPlayedAt: now.toISOString() };
}

/**
 * Records a completed session result: accumulates correct/wrong taps and
 * increments wins when the session was a win. Negative counts are ignored.
 * The per-session aggregate is also folded into the rolling recent-tap
 * window (correct taps first) that drives adaptive band shifts.
 *
 * Probes are the third kind of tap: an exploratory look that answered no
 * question. They are accumulated and nothing else — not the accuracy ratio,
 * not the win count, and not the adaptive window, which describes answers.
 */
export function recordResult(
  progress: Partial<GameProgress> | null | undefined,
  result: { correct: number; wrong: number; win: boolean; probes?: number },
): GameProgress {
  const p = normalizeProgress(progress);
  const correct = Math.max(0, result.correct);
  const wrong = Math.max(0, result.wrong);
  return {
    ...p,
    wins: p.wins + (result.win ? 1 : 0),
    correct: p.correct + correct,
    wrong: p.wrong + wrong,
    probes: p.probes + Math.max(0, result.probes ?? 0),
    recent: updateRecentWindow(p.recent, { correct, wrong }),
  };
}

/**
 * `recordResult` plus the mastery tier this session newly crossed, for the
 * session-end celebration: the tier reached by this win, or null when the
 * win stayed within the current tier. A result that is not a win (an
 * abandoned session) never reports a crossing. Restore and reset jumps are
 * not sessions — they derive through `tierOf` silently (see masteryTiers)
 * and never pass through here, so a restored profile does not re-celebrate
 * tiers it already holds.
 *
 * Production session-end recording stays in the scene layer, which persists
 * through storage (`recordGameResult`) and computes the same
 * `win ? crossedTier(before, after) : null` around it; this pure-map wrapper
 * exists so the crossing semantics are unit-testable without a scene. Keep
 * the two computations identical — the parity test in progressLogic.test.ts
 * pins this wrapper to `recordResult`, and gameSceneBase.test.ts pins the
 * scene path.
 */
export function recordResultWithTierCrossing(
  progress: Partial<GameProgress> | null | undefined,
  result: { correct: number; wrong: number; win: boolean; probes?: number },
): { progress: GameProgress; crossedTier: MasteryTier | null } {
  const beforeWins = normalizeProgress(progress).wins;
  const next = recordResult(progress, result);
  return {
    progress: next,
    crossedTier: result.win ? crossedTier(beforeWins, next.wins) : null,
  };
}

/**
 * Folds a session's taps into the rolling window and nothing else.
 *
 * A session the child abandons still happened, so its taps still inform
 * adaptive difficulty — but they must not touch the cumulative counters or the
 * win count: those describe completed sessions only. The play count is not
 * touched either: it counts every game the child starts, abandoned or not.
 */
export function recordTaps(
  progress: Partial<GameProgress> | null | undefined,
  taps: { correct: number; wrong: number; probes?: number },
): GameProgress {
  const p = normalizeProgress(progress);
  const correct = Math.max(0, taps.correct);
  const wrong = Math.max(0, taps.wrong);
  return {
    ...p,
    probes: p.probes + Math.max(0, taps.probes ?? 0),
    recent: updateRecentWindow(p.recent, { correct, wrong }),
  };
}

/** Correct-answer ratio (0..1), or null when no taps have been recorded. */
export function getAccuracy(progress: Partial<GameProgress> | null | undefined): number | null {
  const p = normalizeProgress(progress);
  const taps = p.correct + p.wrong;
  if (taps === 0) return null;
  return p.correct / taps;
}

/** Accuracy as a rounded percent label, or an em dash when there are no taps. */
export function formatAccuracyPercent(progress: Partial<GameProgress> | null | undefined): string {
  const accuracy = getAccuracy(progress);
  return accuracy === null ? "—" : `${Math.round(accuracy * 100)}%`;
}

/** True when the game has been completed at least `MASTERY_WINS` times. */
export function isMastered(progress: Partial<GameProgress> | null | undefined): boolean {
  return normalizeProgress(progress).wins >= MASTERY_WINS;
}

/** Adds one play to today's activity entry, creating it when missing. */
export function addActivity(
  activity: DayActivity[] | null | undefined,
  now = new Date(),
): DayActivity[] {
  const day = todayKey(now);
  const existing = (activity ?? []).map((a) => ({
    day: typeof a?.day === "string" ? a.day : "",
    plays: typeof a?.plays === "number" && a.plays > 0 ? a.plays : 0,
  }));
  const todayEntry = existing.find((a) => a.day === day);
  if (todayEntry) {
    return existing.map((a) => (a.day === day ? { ...a, plays: a.plays + 1 } : a));
  }
  return [...existing, { day, plays: 1 }];
}

/** Keeps only the last `ACTIVITY_DAYS` entries (today + 6 prior), sorted by day. */
export function pruneActivity(
  activity: DayActivity[] | null | undefined,
  now = new Date(),
): DayActivity[] {
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (ACTIVITY_DAYS - 1));
  const cutoffKey = todayKey(cutoff);
  return (activity ?? [])
    .filter((a) => typeof a?.day === "string" && a.day >= cutoffKey)
    .map((a) => ({
      day: a.day,
      plays: typeof a?.plays === "number" && a.plays > 0 ? a.plays : 0,
    }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Human-friendly "last played" label: "—" when never played, "Today",
 * "Yesterday", or "N d ago" for older dates (calendar-day based).
 */
export function relativeLastPlayed(
  lastPlayedAt: string | null | undefined,
  now = new Date(),
): string {
  if (typeof lastPlayedAt !== "string" || lastPlayedAt === "") return "—";
  const played = new Date(lastPlayedAt);
  if (Number.isNaN(played.getTime())) return "—";
  const key = todayKey(now);
  const playedKey = todayKey(played);
  const days =
    (Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) -
      Date.UTC(
        Number(playedKey.slice(0, 4)),
        Number(playedKey.slice(5, 7)) - 1,
        Number(playedKey.slice(8, 10)),
      )) /
    86_400_000;
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}
