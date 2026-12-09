import { describe, expect, it } from "vitest";
import { WINDOW_SIZE } from "../../game/adaptiveLogic";
import { crossedTier, tierOf } from "../../game/masteryTiers";
import {
  addActivity,
  createDefaultProgress,
  createDefaultProgressMap,
  formatAccuracyPercent,
  getAccuracy,
  isMastered,
  MASTERY_WINS,
  normalizeProgress,
  normalizeProgressMap,
  pruneActivity,
  recordPlay,
  recordResult,
  recordResultWithTierCrossing,
  recordTaps,
  relativeLastPlayed,
} from "../../game/progressLogic";
import type { DayActivity, GameProgress } from "../../types";
import { GAME_IDS } from "../../types";

const DAY = new Date(2026, 7, 5, 10, 0, 0); // 2026-08-05 local
const NEXT_DAY = new Date(2026, 7, 6, 9, 0, 0); // 2026-08-06 local
const THREE_DAYS_LATER = new Date(2026, 7, 8, 18, 0, 0); // 2026-08-08 local

function gp(overrides: Partial<GameProgress> = {}): GameProgress {
  return {
    plays: 0,
    wins: 0,
    correct: 0,
    wrong: 0,
    probes: 0,
    lastPlayedAt: null,
    recent: [],
    ...overrides,
  };
}

describe("progressLogic", () => {
  describe("createDefaultProgress", () => {
    it("creates zeroed stats with no last-played timestamp", () => {
      expect(createDefaultProgress()).toEqual({
        plays: 0,
        wins: 0,
        correct: 0,
        wrong: 0,
        probes: 0,
        lastPlayedAt: null,
        recent: [],
      });
    });
  });

  describe("createDefaultProgressMap", () => {
    it("creates zeroed stats for every game id", () => {
      const map = createDefaultProgressMap();
      expect(Object.keys(map).sort()).toEqual([...GAME_IDS].sort());
      for (const gameId of GAME_IDS) {
        expect(map[gameId]).toEqual(gp());
      }
    });

    it("covers all 25 games, with Repeat Machine last in hub order", () => {
      const map = createDefaultProgressMap();
      expect(Object.keys(map)).toHaveLength(25);
      expect(GAME_IDS.at(-1)).toBe("repeat-machine");
      expect(map["repeat-machine"]).toEqual(gp());
      expect(map["fix-it-machine"]).toEqual(gp());
      expect(map["feelings-faces"]).toEqual(gp());
    });
  });

  describe("normalizeProgress", () => {
    it("keeps a valid progress unchanged", () => {
      const input = gp({
        plays: 4,
        wins: 3,
        correct: 20,
        wrong: 5,
        lastPlayedAt: "2026-08-05T10:00:00.000Z",
      });
      expect(normalizeProgress(input)).toEqual(input);
    });

    it("backfills missing fields with defaults", () => {
      const normalized = normalizeProgress({} as GameProgress);
      expect(normalized).toEqual(gp());
    });

    it("treats missing progress as a fresh default", () => {
      expect(normalizeProgress(undefined)).toEqual(gp());
    });

    it("ignores negative counts and coerces invalid numbers", () => {
      const normalized = normalizeProgress({
        plays: -3,
        wins: 1.5,
        correct: "12",
        wrong: 2,
        lastPlayedAt: 42,
      } as unknown as GameProgress);
      expect(normalized).toEqual(gp({ plays: 0, wins: 0, correct: 0, wrong: 2 }));
    });

    it("keeps a valid last-played timestamp", () => {
      const normalized = normalizeProgress({
        lastPlayedAt: "2026-08-05T10:00:00.000Z",
      } as GameProgress);
      expect(normalized.lastPlayedAt).toBe("2026-08-05T10:00:00.000Z");
    });

    it("backfills the recent window as empty for old saves", () => {
      const normalized = normalizeProgress({
        plays: 4,
        wins: 3,
        correct: 20,
        wrong: 5,
        lastPlayedAt: "2026-08-05T10:00:00.000Z",
      } as GameProgress);
      expect(normalized.recent).toEqual([]);
    });

    it("keeps a valid recent window unchanged", () => {
      const window = [true, false, true];
      expect(normalizeProgress({ recent: window } as GameProgress).recent).toEqual(window);
    });

    it("sanitizes invalid recent windows (non-array, non-boolean entries)", () => {
      expect(normalizeProgress({ recent: "nope" } as unknown as GameProgress).recent).toEqual([]);
      expect(
        normalizeProgress({ recent: [true, "yes", 1, false] } as unknown as GameProgress).recent,
      ).toEqual([true, false]);
    });

    it("trims oversized recent windows to the last WINDOW_SIZE taps", () => {
      const oversized = [...Array.from({ length: 14 }, () => true), false, false];
      const normalized = normalizeProgress({ recent: oversized } as GameProgress);
      expect(normalized.recent).toHaveLength(WINDOW_SIZE);
      expect(normalized.recent).toEqual([...Array.from({ length: 8 }, () => true), false, false]);
    });
  });

  describe("normalizeProgressMap", () => {
    it("backfills missing game ids over saved stats", () => {
      const map = normalizeProgressMap({ "color-match": gp({ plays: 3 }) });
      expect(map["color-match"].plays).toBe(3);
      expect(map["shape-sorter"]).toEqual(gp());
      expect(Object.keys(map).sort()).toEqual([...GAME_IDS].sort());
    });

    it("treats a missing map as all-defaults", () => {
      const map = normalizeProgressMap(undefined);
      expect(Object.keys(map).sort()).toEqual([...GAME_IDS].sort());
    });
  });

  describe("recordPlay", () => {
    it("increments plays and stamps last-played, leaving other stats untouched", () => {
      const next = recordPlay(gp({ plays: 2, wins: 1, correct: 8, wrong: 2, recent: [true] }), DAY);
      expect(next.plays).toBe(3);
      expect(next.wins).toBe(1);
      expect(next.correct).toBe(8);
      expect(next.wrong).toBe(2);
      expect(next.lastPlayedAt).toBe(DAY.toISOString());
      // Starting a session never folds taps into the window.
      expect(next.recent).toEqual([true]);
    });
  });

  describe("recordResult", () => {
    it("accumulates correct/wrong and increments wins on a win", () => {
      const next = recordResult(gp({ plays: 1, wins: 1, correct: 8, wrong: 2 }), {
        correct: 6,
        wrong: 1,
        win: true,
      });
      expect(next.wins).toBe(2);
      expect(next.correct).toBe(14);
      expect(next.wrong).toBe(3);
      expect(next.plays).toBe(1);
    });

    it("does not increment wins when win is false", () => {
      const next = recordResult(gp({ wins: 1 }), { correct: 4, wrong: 3, win: false });
      expect(next.wins).toBe(1);
      expect(next.correct).toBe(4);
      expect(next.wrong).toBe(3);
    });

    it("ignores negative counts", () => {
      const next = recordResult(gp(), { correct: -2, wrong: 5, win: true });
      expect(next.correct).toBe(0);
      expect(next.wrong).toBe(5);
    });

    it("folds the session aggregate into the rolling window", () => {
      const next = recordResult(gp({ recent: [true, false] }), {
        correct: 3,
        wrong: 2,
        win: true,
      });
      expect(next.recent).toEqual([true, false, true, true, true, false, false]);
    });

    it("folds into a fresh window for old saves without one", () => {
      const next = recordResult(gp(), { correct: 1, wrong: 1, win: false });
      expect(next.recent).toEqual([true, false]);
    });

    it("ignores negative counts when folding the window too", () => {
      const next = recordResult(gp({ recent: [true] }), { correct: -2, wrong: 1, win: true });
      expect(next.recent).toEqual([true, false]);
    });
  });

  describe("recordResultWithTierCrossing", () => {
    it("records exactly what recordResult records", () => {
      const base = gp({ plays: 2, wins: 4, correct: 8, wrong: 2, recent: [true] });
      const result = { correct: 6, wrong: 1, win: true, probes: 2 };
      const { progress } = recordResultWithTierCrossing(base, result);
      expect(progress).toEqual(recordResult(base, result));
    });

    it("reports tier 1 on the first completion (0 -> 1 win)", () => {
      const { progress, crossedTier: crossed } = recordResultWithTierCrossing(gp(), {
        correct: 3,
        wrong: 1,
        win: true,
      });
      expect(progress.wins).toBe(1);
      expect(crossed).toBe(1);
    });

    it("reports tier 2 when the fifth win crosses the threshold (4 -> 5)", () => {
      const { progress, crossedTier: crossed } = recordResultWithTierCrossing(gp({ wins: 4 }), {
        correct: 3,
        wrong: 1,
        win: true,
      });
      expect(progress.wins).toBe(5);
      expect(crossed).toBe(2);
    });

    it("reports tier 3 when the fifteenth win crosses the threshold (14 -> 15)", () => {
      const { progress, crossedTier: crossed } = recordResultWithTierCrossing(gp({ wins: 14 }), {
        correct: 3,
        wrong: 1,
        win: true,
      });
      expect(progress.wins).toBe(15);
      expect(crossed).toBe(3);
    });

    it("reports null for a win that does not cross a threshold", () => {
      const { crossedTier: crossed } = recordResultWithTierCrossing(gp({ wins: 1 }), {
        correct: 3,
        wrong: 1,
        win: true,
      });
      expect(crossed).toBeNull();
    });

    it("never reports a crossing when the session was not a win (abandoned session)", () => {
      const { progress, crossedTier: crossed } = recordResultWithTierCrossing(gp({ wins: 4 }), {
        correct: 4,
        wrong: 3,
        win: false,
      });
      expect(progress.wins).toBe(4);
      expect(crossed).toBeNull();
    });

    it("derives a restored profile silently: tier 3 at load, no crossing on the next win", () => {
      // A backup restored with 20 lifetime wins derives tier 3 through
      // tierOf alone (FR-5); the session-end helper must not re-report the
      // jump as a crossing when play resumes.
      const restored = normalizeProgress(gp({ wins: 20 }));
      expect(tierOf(restored.wins)).toBe(3);
      const { crossedTier: crossed } = recordResultWithTierCrossing(restored, {
        correct: 2,
        wrong: 0,
        win: true,
      });
      expect(crossed).toBeNull();
    });

    it("derives a reset profile silently: tier 0 after reset, decrease reports no crossing", () => {
      const reset = normalizeProgress(gp({ wins: 0 }));
      expect(tierOf(reset.wins)).toBe(0);
      expect(crossedTier(15, reset.wins)).toBeNull();
    });
  });

  describe("probes", () => {
    it("backfills an old save that has no probe count", () => {
      const legacy = {
        plays: 2,
        wins: 1,
        correct: 7,
        wrong: 3,
        lastPlayedAt: null,
        recent: [true],
      };
      const normalized = normalizeProgress(legacy);
      expect(normalized.probes).toBe(0);
      expect(normalized.correct).toBe(7);
      expect(normalized.wrong).toBe(3);
    });

    it("normalises a negative, fractional or non-numeric probe count to zero", () => {
      expect(normalizeProgress({ probes: -4 }).probes).toBe(0);
      expect(normalizeProgress({ probes: 2.5 }).probes).toBe(0);
      expect(normalizeProgress({ probes: "3" as unknown as number }).probes).toBe(0);
    });

    it("accumulates probes without moving accuracy or the adaptive window", () => {
      const base = gp({ correct: 4, wrong: 1, recent: [true, false] });
      const withoutProbes = recordResult(base, { correct: 2, wrong: 1, win: true });
      const withProbes = recordResult(base, { correct: 2, wrong: 1, win: true, probes: 5 });
      expect(withProbes.probes).toBe(5);
      expect(withProbes.correct).toBe(withoutProbes.correct);
      expect(withProbes.wrong).toBe(withoutProbes.wrong);
      expect(withProbes.wins).toBe(withoutProbes.wins);
      expect(withProbes.recent).toEqual(withoutProbes.recent);
      expect(getAccuracy(withProbes)).toBe(getAccuracy(withoutProbes));
    });

    it("treats an omitted probe count as zero", () => {
      expect(recordResult(gp({ probes: 2 }), { correct: 1, wrong: 0, win: false }).probes).toBe(2);
      expect(recordTaps(gp({ probes: 2 }), { correct: 1, wrong: 1 }).probes).toBe(2);
    });

    it("counts probes on the abandoned-session path without touching counters", () => {
      const next = recordTaps(gp({ correct: 6, wrong: 2 }), { correct: 2, wrong: 1, probes: 3 });
      expect(next.probes).toBe(3);
      expect(next.correct).toBe(6);
      expect(next.wrong).toBe(2);
      expect(next.recent).toEqual([true, true, false]);
    });
  });

  describe("recordTaps", () => {
    it("folds the taps into the rolling window, correct taps first", () => {
      const next = recordTaps(gp({ recent: [true, false] }), { correct: 3, wrong: 2 });
      expect(next.recent).toEqual([true, false, true, true, true, false, false]);
    });

    it("folds into a fresh window for old saves without one", () => {
      const next = recordTaps(gp(), { correct: 1, wrong: 1 });
      expect(next.recent).toEqual([true, false]);
    });

    it("caps the window at the last WINDOW_SIZE taps", () => {
      const next = recordTaps(gp({ recent: Array.from({ length: WINDOW_SIZE }, () => true) }), {
        correct: 2,
        wrong: 1,
      });
      expect(next.recent).toHaveLength(WINDOW_SIZE);
      expect(next.recent).toEqual([...Array.from({ length: WINDOW_SIZE - 1 }, () => true), false]);
    });

    it("leaves the cumulative counters, wins, plays and last-played untouched", () => {
      const next = recordTaps(
        gp({ plays: 2, wins: 1, correct: 8, wrong: 2, lastPlayedAt: "2026-08-05T10:00:00.000Z" }),
        { correct: 3, wrong: 1 },
      );
      expect(next.wins).toBe(1);
      expect(next.correct).toBe(8);
      expect(next.wrong).toBe(2);
      expect(next.plays).toBe(2);
      expect(next.lastPlayedAt).toBe("2026-08-05T10:00:00.000Z");
    });

    it("ignores negative counts", () => {
      const next = recordTaps(gp({ recent: [true] }), { correct: -2, wrong: 1 });
      expect(next.recent).toEqual([true, false]);
      expect(next.correct).toBe(0);
      expect(next.wrong).toBe(0);
    });

    it("does not mutate the input", () => {
      const input = gp({ correct: 8, recent: [true] });

      const next = recordTaps(input, { correct: 1, wrong: 1 });

      expect(input.recent).toEqual([true]);
      expect(input.correct).toBe(8);
      expect(next.recent).toEqual([true, true, false]);
      expect(next).not.toBe(input);
    });
  });

  describe("getAccuracy", () => {
    it("returns the correct ratio", () => {
      expect(getAccuracy(gp({ correct: 18, wrong: 6 }))).toBe(0.75);
    });

    it("returns null when there are no taps", () => {
      expect(getAccuracy(gp())).toBeNull();
    });
  });

  describe("formatAccuracyPercent", () => {
    it("formats the ratio as a rounded percent", () => {
      expect(formatAccuracyPercent(gp({ correct: 18, wrong: 6 }))).toBe("75%");
    });

    it("returns an em dash when there are no taps", () => {
      expect(formatAccuracyPercent(gp())).toBe("—");
    });
  });

  describe("MASTERY_WINS", () => {
    it("is three wins", () => {
      expect(MASTERY_WINS).toBe(3);
    });
  });

  describe("isMastered", () => {
    it("is false below the mastery threshold", () => {
      expect(isMastered(gp({ wins: 2 }))).toBe(false);
    });

    it("is true at the threshold", () => {
      expect(isMastered(gp({ wins: 3 }))).toBe(true);
    });

    it("is true beyond the threshold", () => {
      expect(isMastered(gp({ wins: 7 }))).toBe(true);
    });
  });

  describe("addActivity", () => {
    it("creates today's entry when the day is new", () => {
      const next = addActivity([], DAY);
      expect(next).toEqual([{ day: "2026-08-05", plays: 1 }]);
    });

    it("increments an existing entry for the same day", () => {
      const existing: DayActivity[] = [{ day: "2026-08-05", plays: 2 }];
      const next = addActivity(existing, DAY);
      expect(next).toEqual([{ day: "2026-08-05", plays: 3 }]);
    });

    it("appends a new day and keeps prior entries", () => {
      const existing: DayActivity[] = [{ day: "2026-08-05", plays: 2 }];
      const next = addActivity(existing, NEXT_DAY);
      expect(next).toEqual([
        { day: "2026-08-05", plays: 2 },
        { day: "2026-08-06", plays: 1 },
      ]);
    });
  });

  describe("pruneActivity", () => {
    it("keeps entries from the last 7 days (today + 6 prior)", () => {
      const activity: DayActivity[] = [
        { day: "2026-07-29", plays: 1 }, // 7 days before 08-05 -> pruned
        { day: "2026-07-30", plays: 2 }, // 6 days before -> kept
        { day: "2026-08-02", plays: 3 },
        { day: "2026-08-05", plays: 4 },
      ];
      const next = pruneActivity(activity, DAY);
      expect(next).toEqual([
        { day: "2026-07-30", plays: 2 },
        { day: "2026-08-02", plays: 3 },
        { day: "2026-08-05", plays: 4 },
      ]);
    });

    it("sorts entries chronologically", () => {
      const next = pruneActivity(
        [
          { day: "2026-08-05", plays: 1 },
          { day: "2026-08-01", plays: 2 },
        ],
        DAY,
      );
      expect(next.map((a) => a.day)).toEqual(["2026-08-01", "2026-08-05"]);
    });

    it("returns an empty array for no activity", () => {
      expect(pruneActivity([], DAY)).toEqual([]);
      expect(pruneActivity(undefined, DAY)).toEqual([]);
    });
  });

  describe("relativeLastPlayed", () => {
    it("returns an em dash when never played", () => {
      expect(relativeLastPlayed(null, DAY)).toBe("—");
    });

    it("returns Today for the same calendar day", () => {
      expect(relativeLastPlayed(new Date(2026, 7, 5, 7).toISOString(), DAY)).toBe("Today");
    });

    it("returns Yesterday for the previous calendar day", () => {
      expect(relativeLastPlayed(new Date(2026, 7, 4, 22).toISOString(), DAY)).toBe("Yesterday");
    });

    it("returns N days ago beyond yesterday", () => {
      expect(relativeLastPlayed(new Date(2026, 7, 2, 10).toISOString(), DAY)).toBe("3d ago");
    });
  });

  describe("integration", () => {
    it("records a full play + result lifecycle across days", () => {
      let progress = gp();
      let activity: DayActivity[] = [];

      progress = recordPlay(progress, DAY);
      progress = recordResult(progress, { correct: 5, wrong: 1, win: true });
      activity = pruneActivity(addActivity(activity, DAY), DAY);

      progress = recordPlay(progress, NEXT_DAY);
      progress = recordResult(progress, { correct: 4, wrong: 2, win: true });
      activity = pruneActivity(addActivity(activity, NEXT_DAY), NEXT_DAY);

      progress = recordPlay(progress, THREE_DAYS_LATER);
      progress = recordResult(progress, { correct: 6, wrong: 0, win: true });
      activity = pruneActivity(addActivity(activity, THREE_DAYS_LATER), THREE_DAYS_LATER);

      expect(progress).toEqual(
        gp({
          plays: 3,
          wins: 3,
          correct: 15,
          wrong: 3,
          lastPlayedAt: THREE_DAYS_LATER.toISOString(),
          // Last 10 taps across the three sessions (5+1, 4+2, 6+0).
          recent: [true, true, false, false, true, true, true, true, true, true],
        }),
      );
      expect(isMastered(progress)).toBe(true);
      expect(getAccuracy(progress)).toBeCloseTo(15 / 18);
      expect(activity).toEqual([
        { day: "2026-08-05", plays: 1 },
        { day: "2026-08-06", plays: 1 },
        { day: "2026-08-08", plays: 1 },
      ]);
    });
  });
});
