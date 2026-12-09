import { describe, expect, it } from "vitest";
import {
  type PicksProgress,
  TODAYS_PICKS_COUNT,
  todaysPicks,
  todaysPicksDayKey,
} from "../../../game/hub/todaysPicks";
import type { GameId } from "../../../types";

/**
 * Seeded proofs for Today's picks derivation (FR-1, FR-2, AC-1, AC-2, AC-4).
 *
 * Every "now" is an injected fixed local instant and every last-played stamp
 * is derived from one, so no assertion depends on the wall clock, the
 * run date, or the machine timezone (typescript style guide §6).
 */

const A: GameId = "shape-sorter";
const B: GameId = "animal-trace";
const C: GameId = "pop-freeze";
const D: GameId = "shadow-match";
const E: GameId = "musical-memory";
const F: GameId = "big-small";

const GAMES: readonly GameId[] = [A, B, C, D, E, F];

/** Fixed local instants: one morning, the same day's evening, and next day. */
const DAY_ONE = new Date(2026, 0, 15, 9, 0, 0);
const DAY_ONE_LATE = new Date(2026, 0, 15, 21, 0, 0);
const DAY_TWO = new Date(2026, 0, 16, 9, 0, 0);

/** ISO stamp for a fixed local moment `dayOffset` days from DAY_ONE. */
function stampOn(dayOffset: number, hour = 10): string {
  return new Date(2026, 0, 15 + dayOffset, hour, 0, 0).toISOString();
}

describe("todaysPicksDayKey — FR-2", () => {
  it("is the injected instant's local calendar date", () => {
    expect(todaysPicksDayKey(DAY_ONE)).toBe("2026-01-15");
    expect(todaysPicksDayKey(DAY_ONE_LATE)).toBe("2026-01-15");
    expect(todaysPicksDayKey(DAY_TWO)).toBe("2026-01-16");
  });
});

describe("balanced mix — FR-1 / AC-1", () => {
  it("picks one untried, one longest-not-played, one nearest its next tier", () => {
    const progress: PicksProgress = {
      // Untried: never played, no wins — bucket 1, and its next tier (1 win)
      // is also the joint-nearest threshold, so it must not double as bucket 3.
      [A]: { wins: 0, lastPlayedAt: null },
      // Longest not played (30 days ago) and already tier 3 — bucket 2 only.
      [B]: { wins: 15, lastPlayedAt: stampOn(-30) },
      // One win from tier 3 (14 of 15), played 2 days ago — bucket 3.
      [C]: { wins: 14, lastPlayedAt: stampOn(-2) },
      [D]: { wins: 2, lastPlayedAt: stampOn(-10) },
      [E]: { wins: 1, lastPlayedAt: stampOn(-5) },
      [F]: { wins: 20, lastPlayedAt: stampOn(-20) },
    };

    expect(todaysPicks(progress, GAMES, DAY_ONE)).toEqual([A, B, C]);
  });

  it("fills remaining slots from the longest-not-played order when a bucket is empty", () => {
    const progress: PicksProgress = {
      [A]: { wins: 14, lastPlayedAt: stampOn(-1) },
      [B]: { wins: 16, lastPlayedAt: stampOn(-30) },
      [C]: { wins: 2, lastPlayedAt: stampOn(-20) },
      [D]: { wins: 1, lastPlayedAt: stampOn(-10) },
      [E]: { wins: 9, lastPlayedAt: stampOn(-5) },
      [F]: { wins: 5, lastPlayedAt: stampOn(-2) },
    };

    // No untried game: longest-not-played (B) leads, nearest tier is A
    // (one win from 15), and the fill repeats the longest-not-played order.
    expect(todaysPicks(progress, GAMES, DAY_ONE)).toEqual([B, A, C]);
  });

  it("ranks nearest tier by wins-to-next-threshold (1/5/15), ahead of recency", () => {
    const progress: PicksProgress = {
      // Tier 3 already: longest-not-played, never the nearest-tier pick.
      [A]: { wins: 15, lastPlayedAt: stampOn(-40) },
      // 4 wins: one short of tier 2 — the nearest threshold, even though
      // this is also the most recently played game in the set.
      [B]: { wins: 4, lastPlayedAt: stampOn(-1) },
      // 13 wins: two short of tier 3.
      [C]: { wins: 13, lastPlayedAt: stampOn(-2) },
      [D]: { wins: 1, lastPlayedAt: stampOn(-3) },
      [E]: { wins: 2, lastPlayedAt: stampOn(-4) },
    };

    // Longest-not-played A, nearest-threshold B, then the fill takes the
    // next-longest-not-played remaining game, E.
    expect(todaysPicks(progress, [A, B, C, D, E], DAY_ONE)).toEqual([A, B, E]);
  });

  it("never mutates the progress record or the games list", () => {
    const progress: PicksProgress = {
      [A]: { wins: 0, lastPlayedAt: null },
      [B]: { wins: 15, lastPlayedAt: stampOn(-30) },
      [C]: { wins: 14, lastPlayedAt: stampOn(-2) },
    };
    const games: GameId[] = [A, B, C, D];
    const progressBefore = JSON.parse(JSON.stringify(progress)) as PicksProgress;
    const gamesBefore = [...games];

    todaysPicks(progress, games, DAY_ONE);

    expect(progress).toEqual(progressBefore);
    expect(games).toEqual(gamesBefore);
  });
});

describe("edge profiles — AC-4", () => {
  it("brand-new profile (no signals anywhere) still yields 3 unique picks", () => {
    const picks = todaysPicks({}, GAMES, DAY_ONE);

    expect(picks).toHaveLength(TODAYS_PICKS_COUNT);
    expect(new Set(picks).size).toBe(picks.length);
    for (const pick of picks) expect(GAMES).toContain(pick);
  });

  it("treats explicit null entries exactly like missing entries", () => {
    const explicit: PicksProgress = {
      [A]: { wins: 0, lastPlayedAt: null },
      [B]: null,
      [C]: { wins: null, lastPlayedAt: null },
      [D]: undefined,
      [E]: {},
      [F]: { wins: 0, lastPlayedAt: null },
    };

    expect(todaysPicks(explicit, GAMES, DAY_ONE)).toEqual(todaysPicks({}, GAMES, DAY_ONE));
  });

  it("all games played today still yield exactly 3 unique picks", () => {
    const progress: PicksProgress = {
      [A]: { wins: 30, lastPlayedAt: stampOn(0, 6) },
      [B]: { wins: 2, lastPlayedAt: stampOn(0, 7) },
      [C]: { wins: 4, lastPlayedAt: stampOn(0, 8) },
      [D]: { wins: 1, lastPlayedAt: stampOn(0, 9) },
    };

    const picks = todaysPicks(progress, [A, B, C, D], DAY_ONE);

    // Earliest today is longest-not-played; C (4 wins) is one from tier 2.
    expect(picks).toEqual([A, C, B]);
    expect(new Set(picks).size).toBe(3);
  });

  it("null/degenerate signals never throw and never duplicate a pick", () => {
    // Runtime-degenerate shapes the type forbids but a hand-edited or
    // restored save could carry: a numeric stamp and a string win count.
    // The one cast here builds that deliberately-invalid fixture.
    const degenerate = Object.fromEntries([
      [A, { wins: Number.NaN, lastPlayedAt: "not-a-date" }],
      [B, null],
      [C, { wins: -3, lastPlayedAt: "" }],
      [D, { wins: "many", lastPlayedAt: 42 }],
      [E, { wins: Number.POSITIVE_INFINITY, lastPlayedAt: stampOn(-3) }],
      [F, { wins: 2, lastPlayedAt: stampOn(-1) }],
    ]) as PicksProgress;

    let picks: GameId[] = [];
    expect(() => {
      picks = todaysPicks(degenerate, GAMES, DAY_ONE);
    }).not.toThrow();
    expect(picks).toHaveLength(3);
    expect(new Set(picks).size).toBe(3);

    expect(() => todaysPicks(null, GAMES, DAY_ONE)).not.toThrow();
    expect(todaysPicks(null, GAMES, DAY_ONE)).toHaveLength(3);
    expect(() => todaysPicks(undefined, GAMES, DAY_ONE)).not.toThrow();
    expect(todaysPicks(undefined, GAMES, DAY_ONE)).toHaveLength(3);
  });

  it("an invalid injected date still derives picks instead of throwing", () => {
    const picks = todaysPicks({}, GAMES, new Date(Number.NaN));

    expect(picks).toHaveLength(3);
    expect(new Set(picks).size).toBe(3);
  });

  it("duplicate ids in the games list never duplicate a pick", () => {
    const picks = todaysPicks({}, [A, B, A, C, B, D], DAY_ONE);

    expect(picks).toHaveLength(3);
    expect(new Set(picks).size).toBe(3);
  });

  it("returns fewer than 3 picks only when fewer unique games exist", () => {
    expect(todaysPicks({}, [], DAY_ONE)).toEqual([]);
    expect(todaysPicks({}, [A], DAY_ONE)).toEqual([A]);
    expect(new Set(todaysPicks({}, [A, B], DAY_ONE))).toEqual(new Set([A, B]));
    // A null games list (runtime-degenerate) derives to no picks, not a throw.
    expect(todaysPicks(null, null as unknown as GameId[], DAY_ONE)).toEqual([]);
  });
});

describe("determinism — AC-1 / AC-2", () => {
  const distinctProgress: PicksProgress = {
    [A]: { wins: 0, lastPlayedAt: null },
    [B]: { wins: 15, lastPlayedAt: stampOn(-30) },
    [C]: { wins: 14, lastPlayedAt: stampOn(-2) },
    [D]: { wins: 2, lastPlayedAt: stampOn(-10) },
    [E]: { wins: 1, lastPlayedAt: stampOn(-5) },
    [F]: { wins: 20, lastPlayedAt: stampOn(-20) },
  };

  it("same date + same signals → identical picks, morning or evening", () => {
    const morning = todaysPicks(distinctProgress, GAMES, DAY_ONE);
    expect(todaysPicks(distinctProgress, GAMES, DAY_ONE_LATE)).toEqual(morning);
    expect(todaysPicks(distinctProgress, GAMES, DAY_ONE)).toEqual(morning);
  });

  it("key order in the progress record does not change the picks", () => {
    const reversed: PicksProgress = {
      [F]: { wins: 20, lastPlayedAt: stampOn(-20) },
      [E]: { wins: 1, lastPlayedAt: stampOn(-5) },
      [D]: { wins: 2, lastPlayedAt: stampOn(-10) },
      [C]: { wins: 14, lastPlayedAt: stampOn(-2) },
      [B]: { wins: 15, lastPlayedAt: stampOn(-30) },
      [A]: { wins: 0, lastPlayedAt: null },
    };

    expect(todaysPicks(reversed, GAMES, DAY_ONE)).toEqual(
      todaysPicks(distinctProgress, GAMES, DAY_ONE),
    );
  });

  it("signal priority dominates the date: distinct signals pick the same next day", () => {
    expect(todaysPicks(distinctProgress, GAMES, DAY_TWO)).toEqual([A, B, C]);
  });

  it("next day re-derives tied picks: the date rotates exact ties by one place", () => {
    // Every signal identical — stamps and wins all equal — so the local
    // date's tie-break rotation is the only thing that can move the picks.
    const tied: PicksProgress = Object.fromEntries(
      GAMES.map((gameId) => [gameId, { wins: 2, lastPlayedAt: stampOn(-5) }]),
    ) as PicksProgress;

    const dayOne = todaysPicks(tied, GAMES, DAY_ONE);
    const dayTwo = todaysPicks(tied, GAMES, DAY_TWO);

    expect(dayOne).toHaveLength(3);
    expect(new Set(dayOne).size).toBe(3);
    expect(dayTwo).not.toEqual(dayOne);
    const afterLast = GAMES[(GAMES.indexOf(dayOne[dayOne.length - 1]) + 1) % GAMES.length];
    expect(dayTwo).toEqual([dayOne[1], dayOne[2], afterLast]);
  });

  it("next day re-derives a brand-new profile's untried picks", () => {
    const dayOne = todaysPicks({}, GAMES, DAY_ONE);
    const dayTwo = todaysPicks({}, GAMES, DAY_TWO);

    expect(dayTwo).not.toEqual(dayOne);
    expect(new Set(dayTwo).size).toBe(3);
  });
});
