import { describe, expect, it } from "vitest";
import {
  deriveInsightsGuidance,
  GUIDANCE_FALLBACK_LINE,
  GUIDANCE_LOW_ACCURACY_MAX_PERCENT,
  GUIDANCE_LOW_ACCURACY_MIN_TAPS,
  GUIDANCE_RARELY_FINISHED_MAX_PERCENT,
  GUIDANCE_RARELY_FINISHED_MIN_PLAYS,
  GUIDANCE_STALE_AFTER_DAYS,
} from "../../game/insightsGuidance";
import { MASTERY_TIER_WORDS, masteryWordsForWins } from "../../game/insightsSummary";
import { MASTERY_TIER_THRESHOLDS } from "../../game/masteryTiers";
import { createDefaultProgressMap } from "../../game/progressLogic";
import type { GameId, GameProgress } from "../../types";
import { GAME_IDS } from "../../types";

/**
 * Every instant is derived from this fixed local noon, so calendar-day gaps
 * mean the same thing on every calendar day and in every timezone. No day key
 * or "days ago" offset is ever a wall-clock literal.
 */
const NOW = new Date(2026, 10, 8, 12, 0, 0);

/** The local noon `days` before `NOW`, for a `lastPlayedAt` timestamp. */
function daysAgo(days: number): Date {
  return new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - days, 12, 0, 0);
}

/** A game with enough recent, finished, accurate play to qualify for nothing. */
function settledGame(at: Date = NOW): GameProgress {
  return {
    plays: 1,
    wins: 1,
    correct: 9,
    wrong: 1,
    probes: 0,
    lastPlayedAt: at.toISOString(),
    recent: [],
  };
}

/** A game with no play of any kind and no played day: the untried shape. */
function untriedGame(): GameProgress {
  return {
    plays: 0,
    wins: 0,
    correct: 0,
    wrong: 0,
    probes: 0,
    lastPlayedAt: null,
    recent: [],
  };
}

/**
 * A progress map where every game is settled (qualifies for no category), with
 * the given per-game overrides applied. Settled fillers are what let a single
 * target game be judged alone: an untouched filler would itself be an untried
 * candidate and would mask the fallback and boundary assertions.
 */
function progressOf(
  entries: ReadonlyArray<readonly [GameId, Partial<GameProgress>]>,
  fillerAt: Date = NOW,
): Partial<Record<GameId, GameProgress>> {
  const progress = createDefaultProgressMap();
  for (const gameId of GAME_IDS) {
    progress[gameId] = settledGame(fillerAt);
  }
  for (const [gameId, stats] of entries) {
    progress[gameId] = { ...progress[gameId], ...stats };
  }
  return progress;
}

/**
 * Asserts that a value and everything under it is a finite number, a string
 * free of `NaN`/`Infinity`, or not a number at all. `toEqual` cannot catch
 * these on its own: `NaN` survives a structural comparison as itself, but a
 * page printing its string form is the failure being guarded against.
 */
function expectTotal(value: unknown, path = "guidance"): void {
  if (typeof value === "number") {
    expect(Number.isFinite(value), `${path} is ${String(value)}`).toBe(true);
    return;
  }
  if (typeof value === "string") {
    expect(value, path).not.toMatch(/NaN|Infinity/);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      expectTotal(item, `${path}[${index}]`);
    });
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) expectTotal(item, `${path}.${key}`);
  }
}

/** Freezes a value and everything under it, so a mutation throws. */
function deepFreeze(value: unknown): void {
  if (value === null || typeof value !== "object") return;
  for (const item of Object.values(value)) deepFreeze(item);
  Object.freeze(value);
}

describe("deriveInsightsGuidance — thresholds", () => {
  it("pins the FR-2 threshold values", () => {
    expect(GUIDANCE_LOW_ACCURACY_MIN_TAPS).toBe(10);
    expect(GUIDANCE_LOW_ACCURACY_MAX_PERCENT).toBe(60);
    expect(GUIDANCE_RARELY_FINISHED_MIN_PLAYS).toBe(3);
    expect(GUIDANCE_RARELY_FINISHED_MAX_PERCENT).toBe(50);
    expect(GUIDANCE_STALE_AFTER_DAYS).toBe(14);
    expect(GUIDANCE_FALLBACK_LINE).toBe(
      "Keep exploring together — not enough play yet to suggest a focus game.",
    );
  });
});

describe("deriveInsightsGuidance — priority order (AC-1, AC-4)", () => {
  it("selects low accuracy over rarely-finished, stale, and untried candidates (AC-1)", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        // Rarely finished: 1 of 3 finished, but 90% accurate and recent.
        [
          "shape-sorter",
          { plays: 3, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
        // Stale: played 30 days ago, otherwise settled.
        [
          "animal-trace",
          { plays: 2, wins: 2, correct: 9, wrong: 1, lastPlayedAt: daysAgo(30).toISOString() },
        ],
        // Untried: nothing at all.
        ["pop-freeze", untriedGame()],
        // Low accuracy: 4 of 10 answers correct, later in registry order than
        // every rival above, so only category priority can select it.
        [
          "color-match",
          { plays: 5, wins: 5, correct: 4, wrong: 6, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("low-accuracy");
    expect(guidance.gameId).toBe("color-match");
    expect(guidance.label).toBe("Color Match");
    expect(guidance.line).toContain("Color Match");
    expect(guidance.line).toContain("trickier");
    expect(guidance.line).toContain("40% correct from 10 answers");
    expect(guidance.evidence).toMatchObject({
      gameId: "color-match",
      plays: 5,
      taps: 10,
      accuracyPercent: 40,
    });
    expect(guidance.line).not.toMatch(/avoided|weak|behind|failing/i);
  });

  it("selects rarely-finished over stale and untried when no low-accuracy candidate exists", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "animal-trace",
          { plays: 2, wins: 2, correct: 9, wrong: 1, lastPlayedAt: daysAgo(30).toISOString() },
        ],
        ["pop-freeze", untriedGame()],
        [
          "color-match",
          { plays: 3, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("rarely-finished");
    expect(guidance.gameId).toBe("color-match");
    expect(guidance.line).toContain("33% finished");
    expect(guidance.evidence).toMatchObject({ plays: 3, clampedWins: 1, finishPercent: 33 });
  });

  it("selects stale over untried when no higher-priority candidate exists", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        ["pop-freeze", untriedGame()],
        [
          "animal-trace",
          { plays: 2, wins: 2, correct: 9, wrong: 1, lastPlayedAt: daysAgo(20).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("stale");
    expect(guidance.gameId).toBe("animal-trace");
    expect(guidance.line).toContain("last played 20 days ago");
    expect(guidance.evidence).toMatchObject({ daysSincePlayed: 20 });
  });

  it("selects untried only when no higher-priority candidate exists, in registry order (AC-4)", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        ["pop-freeze", untriedGame()],
        ["animal-trace", untriedGame()],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("untried");
    // Animal Trace (registry index 1) precedes Pop & Freeze (index 2).
    expect(guidance.gameId).toBe("animal-trace");
    expect(guidance.line).toContain("Animal Trace");
    expect(guidance.line).toContain("not played yet");
    expect(guidance.evidence).toMatchObject({ plays: 0, taps: 0, daysSincePlayed: null });
  });

  it("invites the first registry game for a brand-new profile", () => {
    for (const empty of [{}, null, undefined]) {
      const guidance = deriveInsightsGuidance(empty, NOW);

      expect(guidance.category).toBe("untried");
      expect(guidance.gameId).toBe("shape-sorter");
      expect(guidance.line).toContain("Shape Sorter");
    }
  });
});

describe("deriveInsightsGuidance — low-accuracy boundaries (AC-1)", () => {
  it("never classifies a game with fewer than 10 answer taps, however low its accuracy", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 0, wrong: 9, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
    expect(guidance.line).toBe(GUIDANCE_FALLBACK_LINE);
  });

  it("does not classify exactly 60% accuracy as low", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 6, wrong: 4, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
    expect(guidance.line).toBe(GUIDANCE_FALLBACK_LINE);
  });

  it("classifies 50% accuracy from 10 taps as low", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 5, wrong: 5, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("low-accuracy");
    expect(guidance.evidence).toMatchObject({ taps: 10, accuracyPercent: 50 });
  });

  it("classifies 59% accuracy from many taps as low", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 59, wrong: 41, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("low-accuracy");
    expect(guidance.evidence).toMatchObject({ taps: 100, accuracyPercent: 59 });
  });
});

describe("deriveInsightsGuidance — rarely-finished boundaries (AC-2)", () => {
  it("never qualifies a game with only 2 plays, however few finishes", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 2, wins: 0, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
    expect(guidance.line).toBe(GUIDANCE_FALLBACK_LINE);
  });

  it("qualifies 3 plays with 1 finish, naming the clamped share", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 3, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("rarely-finished");
    expect(guidance.evidence).toMatchObject({
      plays: 3,
      wins: 1,
      clampedWins: 1,
      finishPercent: 33,
    });
    expect(guidance.line).toContain("started 3 times");
    expect(guidance.line).toContain("finished 1 time");
  });

  it("does not qualify exactly 50% finished", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 4, wins: 2, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
    expect(guidance.line).toBe(GUIDANCE_FALLBACK_LINE);
  });
});

describe("deriveInsightsGuidance — stale boundaries (AC-3)", () => {
  it("does not treat exactly 14 calendar days as stale", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(14).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
    expect(guidance.line).toBe(GUIDANCE_FALLBACK_LINE);
  });

  it("treats 15 calendar days as stale", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(15).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("stale");
    expect(guidance.evidence).toMatchObject({ daysSincePlayed: 15 });
    expect(guidance.line).toContain("last played 15 days ago");
  });

  it("compares local calendar days, not elapsed hours", () => {
    // 00:30 on Nov 8 against 23:00 on Oct 25 is under 14×24 hours later, but
    // the calendar-day gap is exactly 14: not stale. Oct 24 is a gap of 15.
    const earlyNow = new Date(2026, 10, 8, 0, 30, 0);
    const fourteen = deriveInsightsGuidance(
      progressOf([
        ["color-match", { lastPlayedAt: new Date(2026, 9, 25, 23, 0, 0).toISOString() }],
      ]),
      earlyNow,
    );
    const fifteen = deriveInsightsGuidance(
      progressOf([
        ["color-match", { lastPlayedAt: new Date(2026, 9, 24, 23, 0, 0).toISOString() }],
      ]),
      earlyNow,
    );

    expect(fourteen.category).toBeNull();
    expect(fifteen.category).toBe("stale");
    expect(fifteen.evidence).toMatchObject({ daysSincePlayed: 15 });
  });

  it("counts calendar days across a year boundary", () => {
    const newYearNow = new Date(2027, 0, 2, 12, 0, 0);
    const guidance = deriveInsightsGuidance(
      progressOf(
        [["color-match", { lastPlayedAt: new Date(2026, 11, 18, 12, 0, 0).toISOString() }]],
        newYearNow,
      ),
      newYearNow,
    );

    expect(guidance.category).toBe("stale");
    expect(guidance.evidence).toMatchObject({ daysSincePlayed: 15 });
  });

  it("never treats a future timestamp as stale, and reports its negative gap", () => {
    const settled = deriveInsightsGuidance(
      progressOf([["color-match", { lastPlayedAt: daysAgo(-1).toISOString() }]]),
      NOW,
    );
    const selected = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 4, wrong: 6, lastPlayedAt: daysAgo(-1).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(settled.category).toBeNull();
    expect(selected.category).toBe("low-accuracy");
    expect(selected.evidence).toMatchObject({ daysSincePlayed: -1 });
  });

  it("never treats an invalid timestamp as stale", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([["color-match", { lastPlayedAt: "not-a-date" }]]),
      NOW,
    );

    expect(guidance.category).toBeNull();
    expect(guidance.line).toBe(GUIDANCE_FALLBACK_LINE);
  });
});

describe("deriveInsightsGuidance — untried definition (AC-4)", () => {
  it("does not call a zero-counter game with a valid played day untried", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 0, wins: 0, correct: 0, wrong: 0, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
  });

  it("calls a zero-counter game with an invalid timestamp untried (no valid played day)", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        ["color-match", { plays: 0, wins: 0, correct: 0, wrong: 0, lastPlayedAt: "not-a-date" }],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("untried");
    expect(guidance.gameId).toBe("color-match");
    expect(guidance.evidence).toMatchObject({ daysSincePlayed: null });
  });

  it("does not call a game with wins but no plays untried", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        ["color-match", { plays: 0, wins: 2, correct: 0, wrong: 0, lastPlayedAt: null }],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
  });

  it("does not call a game with answer taps but no plays untried", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        ["color-match", { plays: 0, wins: 0, correct: 3, wrong: 0, lastPlayedAt: null }],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
  });
});

describe("deriveInsightsGuidance — deterministic tie-breaks (AC-5)", () => {
  it("breaks a low-accuracy tie on equal accuracy by more answer taps", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        // Earlier in registry order, but only 10 taps at 50%.
        [
          "shape-sorter",
          { plays: 1, wins: 1, correct: 5, wrong: 5, lastPlayedAt: daysAgo(0).toISOString() },
        ],
        // Later in registry order, 20 taps at the same 50%: firmer evidence.
        [
          "color-match",
          { plays: 1, wins: 1, correct: 10, wrong: 10, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("low-accuracy");
    expect(guidance.gameId).toBe("color-match");
    expect(guidance.evidence).toMatchObject({ taps: 20, accuracyPercent: 50 });
  });

  it("breaks a full low-accuracy tie by registry order", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "animal-trace",
          { plays: 1, wins: 1, correct: 5, wrong: 5, lastPlayedAt: daysAgo(0).toISOString() },
        ],
        [
          "shape-sorter",
          { plays: 1, wins: 1, correct: 5, wrong: 5, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.gameId).toBe("shape-sorter");
  });

  it("breaks a rarely-finished tie on equal finish share by more plays", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "shape-sorter",
          { plays: 3, wins: 0, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
        [
          "color-match",
          { plays: 6, wins: 0, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("rarely-finished");
    expect(guidance.gameId).toBe("color-match");
    expect(guidance.evidence).toMatchObject({ plays: 6, finishPercent: 0 });
  });

  it("breaks a full rarely-finished tie by registry order", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "animal-trace",
          { plays: 3, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
        [
          "shape-sorter",
          { plays: 3, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.gameId).toBe("shape-sorter");
  });

  it("breaks a stale tie on equal days by more plays", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "shape-sorter",
          { plays: 1, wins: 1, correct: 9, wrong: 1, lastPlayedAt: daysAgo(20).toISOString() },
        ],
        [
          "color-match",
          { plays: 5, wins: 5, correct: 9, wrong: 1, lastPlayedAt: daysAgo(20).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("stale");
    expect(guidance.gameId).toBe("color-match");
    expect(guidance.evidence).toMatchObject({ daysSincePlayed: 20, plays: 5 });
  });

  it("breaks a full stale tie by registry order", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "animal-trace",
          { plays: 2, wins: 2, correct: 9, wrong: 1, lastPlayedAt: daysAgo(20).toISOString() },
        ],
        [
          "shape-sorter",
          { plays: 2, wins: 2, correct: 9, wrong: 1, lastPlayedAt: daysAgo(20).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.gameId).toBe("shape-sorter");
  });
});

describe("deriveInsightsGuidance — games with no scored answers and probes (AC-6)", () => {
  it("never puts a tap-free game in accuracy classification, but it can be rarely finished", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "pop-freeze",
          {
            plays: 3,
            wins: 0,
            correct: 0,
            wrong: 0,
            probes: 0,
            lastPlayedAt: daysAgo(0).toISOString(),
          },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("rarely-finished");
    expect(guidance.gameId).toBe("pop-freeze");
    expect(guidance.evidence).toMatchObject({ taps: 0, accuracyPercent: null, finishPercent: 0 });
    expect(guidance.line).not.toContain("correct from");
  });

  it("can qualify a tap-free game as stale through its plays", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "animal-trace",
          {
            plays: 4,
            wins: 4,
            correct: 0,
            wrong: 0,
            probes: 0,
            lastPlayedAt: daysAgo(20).toISOString(),
          },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("stale");
    expect(guidance.gameId).toBe("animal-trace");
    expect(guidance.evidence).toMatchObject({ taps: 0, accuracyPercent: null });
  });

  it("keeps Fix-It probes out of accuracy: probes alone never classify, scored taps do", () => {
    const probesOnly = deriveInsightsGuidance(
      progressOf([
        [
          "fix-it-machine",
          {
            plays: 3,
            wins: 0,
            correct: 0,
            wrong: 0,
            probes: 40,
            lastPlayedAt: daysAgo(0).toISOString(),
          },
        ],
      ]),
      NOW,
    );
    const withAnswers = deriveInsightsGuidance(
      progressOf([
        [
          "fix-it-machine",
          {
            plays: 1,
            wins: 1,
            correct: 5,
            wrong: 5,
            probes: 40,
            lastPlayedAt: daysAgo(0).toISOString(),
          },
        ],
      ]),
      NOW,
    );

    expect(probesOnly.category).toBe("rarely-finished");
    expect(probesOnly.evidence).toMatchObject({ probes: 40, taps: 0, accuracyPercent: null });
    expect(withAnswers.category).toBe("low-accuracy");
    // 10 scored taps, not 50: the 40 probes never enter the denominator.
    expect(withAnswers.evidence).toMatchObject({ probes: 40, taps: 10, accuracyPercent: 50 });
  });
});

describe("deriveInsightsGuidance — the neutral fallback (AC-7)", () => {
  it("returns the exact fallback, naming no game, when nothing qualifies", () => {
    const guidance = deriveInsightsGuidance(progressOf([]), NOW);

    expect(guidance).toEqual({
      category: null,
      gameId: null,
      label: null,
      line: "Keep exploring together — not enough play yet to suggest a focus game.",
      evidence: null,
    });
  });

  it("returns the fallback with a single highly accurate ranked game and settled others", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "shape-sorter",
          { plays: 5, wins: 5, correct: 29, wrong: 1, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBeNull();
    expect(guidance.gameId).toBeNull();
    expect(guidance.line).toBe(GUIDANCE_FALLBACK_LINE);
    expect(guidance.line).not.toContain("Shape Sorter");
  });
});

describe("deriveInsightsGuidance — malformed records, purity, and totality (AC-9)", () => {
  it("clamps wins to plays in the evidence and the finish share", () => {
    const guidance = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 3, wins: 99, correct: 4, wrong: 6, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(guidance.category).toBe("low-accuracy");
    expect(guidance.evidence).toMatchObject({
      plays: 3,
      wins: 99,
      clampedWins: 3,
      finishPercent: 100,
    });
  });

  it("reads a hostile record as zeros instead of throwing or producing NaN", () => {
    const progress = progressOf([]);
    // A record a hostile payload wrote: wrong types everywhere. The cast is
    // the point of the test, mirroring the summary suite's raw-payload helper.
    const hostile = {
      plays: Number.NaN,
      wins: Number.POSITIVE_INFINITY,
      correct: -4,
      wrong: 2.5,
      probes: "many",
      lastPlayedAt: 42,
      recent: "no",
    } as unknown as GameProgress;
    progress["shape-sorter"] = hostile;

    const guidance = deriveInsightsGuidance(progress, NOW);

    expect(guidance.category).toBe("untried");
    expect(guidance.gameId).toBe("shape-sorter");
    expect(guidance.evidence).toMatchObject({
      plays: 0,
      wins: 0,
      clampedWins: 0,
      taps: 0,
      accuracyPercent: null,
      finishPercent: null,
      daysSincePlayed: null,
    });
    expectTotal(guidance);
  });

  it("never emits NaN or Infinity for any category or the fallback", () => {
    const scenarios = [
      progressOf([]),
      progressOf([["color-match", { plays: 3, wins: 99, correct: 4, wrong: 6 }]]),
      progressOf([["color-match", { plays: 3, wins: 1, correct: 9, wrong: 1 }]]),
      progressOf([["color-match", { lastPlayedAt: daysAgo(15).toISOString() }]]),
      {},
      null,
    ];

    for (const scenario of scenarios) expectTotal(deriveInsightsGuidance(scenario, NOW));
  });

  it("returns equal output for equal arguments and does not mutate its input", () => {
    const progress = progressOf([
      [
        "color-match",
        { plays: 5, wins: 5, correct: 4, wrong: 6, lastPlayedAt: daysAgo(0).toISOString() },
      ],
    ]);
    const before = JSON.stringify(progress);
    deepFreeze(progress);

    const first = deriveInsightsGuidance(progress, NOW);
    const second = deriveInsightsGuidance(progress, NOW);

    expect(first).toEqual(second);
    expect(JSON.stringify(progress)).toBe(before);
  });

  it("derives different guidance from different progress, with no stored state", () => {
    const settled = deriveInsightsGuidance(progressOf([]), NOW);
    const struggling = deriveInsightsGuidance(
      progressOf([
        [
          "color-match",
          { plays: 1, wins: 1, correct: 4, wrong: 6, lastPlayedAt: daysAgo(0).toISOString() },
        ],
      ]),
      NOW,
    );

    expect(settled.category).toBeNull();
    expect(struggling.category).toBe("low-accuracy");
    expect(struggling.gameId).toBe("color-match");
  });

  it("keeps every category line free of deficit language", () => {
    const lines = [
      deriveInsightsGuidance(
        progressOf([["color-match", { plays: 1, wins: 1, correct: 4, wrong: 6 }]]),
        NOW,
      ).line,
      deriveInsightsGuidance(
        progressOf([["color-match", { plays: 3, wins: 1, correct: 9, wrong: 1 }]]),
        NOW,
      ).line,
      deriveInsightsGuidance(
        progressOf([["color-match", { lastPlayedAt: daysAgo(15).toISOString() }]]),
        NOW,
      ).line,
      deriveInsightsGuidance(progressOf([["color-match", untriedGame()]]), NOW).line,
    ];

    for (const line of lines) expect(line).not.toMatch(/avoided|weak|behind|failing/i);
  });
});

describe("mastery words for parents", () => {
  it("labels each tier in grown-up words, with no claim below the first win", () => {
    expect(masteryWordsForWins(0)).toBeNull();
    expect(masteryWordsForWins(1)).toBe("first win");
    expect(masteryWordsForWins(4)).toBe("first win");
    expect(masteryWordsForWins(5)).toBe("5 wins: getting steady");
    expect(masteryWordsForWins(14)).toBe("5 wins: getting steady");
    expect(masteryWordsForWins(15)).toBe("15 wins: a true master of this game");
    expect(masteryWordsForWins(99)).toBe("15 wins: a true master of this game");
  });

  it("names the tier thresholds themselves, so the words cannot drift from the tiers", () => {
    expect(MASTERY_TIER_WORDS[2]).toContain(`${MASTERY_TIER_THRESHOLDS[1]} wins`);
    expect(MASTERY_TIER_WORDS[3]).toContain(`${MASTERY_TIER_THRESHOLDS[2]} wins`);
    expect(MASTERY_TIER_WORDS[0]).toBeNull();
  });
});
