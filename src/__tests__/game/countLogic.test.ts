import { describe, expect, it } from "vitest";
import { BASE_LADDER, type BandShift, shiftLadder } from "../../game/adaptiveLogic";
import {
  COUNT_ITEMS,
  type CountGroup,
  type CountRound,
  createPlaythrough,
  createRound,
  evaluateRound,
  ROUND_BANDS,
} from "../../game/countLogic";
import type { Rng } from "../../game/random";
import { mulberry32 } from "../helpers/randomHelper";

/** Casts a runtime-degenerate band id past the static 1|2|3 gate (fallback proofs). */
function asBand(value: number): 1 | 2 | 3 {
  return value as 1 | 2 | 3;
}

/** Casts a runtime-degenerate shift past the static -1|0|1 gate (fallback proofs). */
function asShift(value: number): BandShift {
  return value as BandShift;
}

/** Number of rounds sampled to exercise randomized behavior without flaking. */
const VARIETY_SAMPLES = 200;

function expectValidRound(round: CountRound, bandIndex: 0 | 1 | 2): void {
  const band = ROUND_BANDS[bandIndex];
  expect(round.groups).toHaveLength(band.groupCount);
  // Target falls inside the band's counting range.
  expect(round.target).toBeGreaterThanOrEqual(1);
  expect(round.target).toBeLessThanOrEqual(band.max);
  // All group counts distinct.
  const counts = round.groups.map((group) => group.count);
  expect(new Set(counts).size).toBe(counts.length);
  // Every group count within the band's range (and never zero).
  for (const count of counts) {
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(band.max);
  }
  // Exactly one group matches the target.
  const matching = round.groups.filter((group) => group.count === round.target);
  expect(matching).toHaveLength(1);
  // Solvable through the public evaluator: that one group, and no other, wins.
  const correct = round.groups.filter((group) => evaluateRound(round, group));
  expect(correct).toHaveLength(1);
  expect(correct[0]).toBe(matching[0]);
  // Item textures distinct across the round's groups and from the pool.
  const textures = round.groups.map((group) => group.texture);
  expect(new Set(textures).size).toBe(textures.length);
  for (const texture of textures) {
    expect(COUNT_ITEMS).toContain(texture);
  }
}

describe("COUNT_ITEMS", () => {
  it("provides at least 4 clearly countable item textures", () => {
    expect(COUNT_ITEMS.length).toBeGreaterThanOrEqual(4);
  });

  it("has no duplicate texture keys", () => {
    expect(new Set(COUNT_ITEMS).size).toBe(COUNT_ITEMS.length);
  });

  it("uses only PreloadScene-registered texture keys", () => {
    const KNOWN_TEXTURE_KEYS = new Set([
      "shape_star",
      "sm_ball",
      "food_apple",
      "food_fish",
      "food_carrot",
      "sm_sun",
      "sm_house",
      "sm_duck",
    ]);
    for (const texture of COUNT_ITEMS) {
      expect(KNOWN_TEXTURE_KEYS.has(texture)).toBe(true);
    }
    // Bijection guard: no stale entries may linger in the known-key list.
    expect(new Set(COUNT_ITEMS).size).toBe(KNOWN_TEXTURE_KEYS.size);
  });
});

describe("ROUND_BANDS", () => {
  it("defines the three progressive bands", () => {
    expect(ROUND_BANDS).toHaveLength(3);
    expect(ROUND_BANDS[0].max).toBe(3);
    expect(ROUND_BANDS[0].groupCount).toBe(3);
    expect(ROUND_BANDS[1].max).toBe(5);
    expect(ROUND_BANDS[1].groupCount).toBe(4);
    expect(ROUND_BANDS[2].max).toBe(10);
    expect(ROUND_BANDS[2].groupCount).toBe(4);
  });
});

describe("createRound", () => {
  it("produces structurally valid rounds for every band across many samples", () => {
    for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
      for (let i = 0; i < VARIETY_SAMPLES; i++) {
        expectValidRound(createRound((bandIndex + 1) as 1 | 2 | 3), bandIndex as 0 | 1 | 2);
      }
    }
  });

  it("never draws a group count outside the band's range", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = createRound(1);
      for (const group of round.groups) {
        expect(group.count).toBeGreaterThanOrEqual(1);
        expect(group.count).toBeLessThanOrEqual(3);
      }
    }
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = createRound(3);
      for (const group of round.groups) {
        expect(group.count).toBeGreaterThanOrEqual(1);
        expect(group.count).toBeLessThanOrEqual(10);
      }
    }
  });

  it("varies target counts and item types across samples", () => {
    const seenTargets = new Set<number>();
    const seenTextures = new Set<string>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = createRound(2);
      seenTargets.add(round.target);
      for (const group of round.groups) {
        seenTextures.add(group.texture);
      }
    }
    expect(seenTargets.size).toBeGreaterThan(1);
    expect(seenTextures.size).toBeGreaterThan(1);
  });

  it("is deterministic under a seeded rng injection", () => {
    const first = createRound(2, undefined, mulberry32(1234));
    const second = createRound(2, undefined, mulberry32(1234));
    expect(second).toEqual(first);
    expectValidRound(first, 1);
  });
});

describe("createPlaythrough", () => {
  it("returns exactly 6 rounds", () => {
    expect(createPlaythrough()).toHaveLength(6);
  });

  it("keeps the two rounds of each band at distinct targets", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = createPlaythrough();
      // Band pairs: (0,1) = 1-3, (2,3) = 1-5, (4,5) = 1-10.
      expect(playthrough[0].target).not.toBe(playthrough[1].target);
      expect(playthrough[2].target).not.toBe(playthrough[3].target);
      expect(playthrough[4].target).not.toBe(playthrough[5].target);
    }
  });

  it("proceeds easy-first through the bands (2 rounds each)", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = createPlaythrough();
      // Rounds 1-2: band 1 (3 groups, targets 1-3).
      for (const round of playthrough.slice(0, 2)) {
        expectValidRound(round, 0);
      }
      // Rounds 3-4: band 2 (4 groups, targets 1-5).
      for (const round of playthrough.slice(2, 4)) {
        expectValidRound(round, 1);
      }
      // Rounds 5-6: band 3 (4 groups, targets 1-10).
      for (const round of playthrough.slice(4)) {
        expectValidRound(round, 2);
      }
    }
  });

  it("is deterministic under a seeded rng injection", () => {
    const first = createPlaythrough(0, mulberry32(1234));
    const second = createPlaythrough(0, mulberry32(1234));
    expect(second).toEqual(first);
  });
});

describe("createPlaythrough(shift)", () => {
  /** All shifts the facade can produce. */
  const SHIFTS: readonly BandShift[] = [-1, 0, 1];

  it("keeps the shifted band ladder across many samples", { timeout: 120_000 }, () => {
    for (const shift of SHIFTS) {
      const ladder = shiftLadder(BASE_LADDER, shift);
      for (let i = 0; i < VARIETY_SAMPLES; i++) {
        const playthrough = createPlaythrough(shift);
        expect(playthrough).toHaveLength(ladder.length);
        ladder.forEach((band, roundIndex) => {
          const bandIndex = (band - 1) as 0 | 1 | 2;
          expectValidRound(playthrough[roundIndex], bandIndex);
        });
      }
    }
  });

  it("keeps per-band targets distinct until the band's target pool runs out", {
    timeout: 20_000,
  }, () => {
    for (const shift of SHIFTS) {
      const ladder = shiftLadder(BASE_LADDER, shift);
      for (let i = 0; i < VARIETY_SAMPLES; i++) {
        const playthrough = createPlaythrough(shift);
        for (const band of [1, 2, 3] as const) {
          const targets = playthrough
            .filter((_, index) => ladder[index] === band)
            .map((r) => r.target);
          const max = ROUND_BANDS[band - 1].max;
          // The first min(rounds, max) draws of a band never repeat a target;
          // beyond that the used-target set resets (shift -1 asks band 1 for
          // 4 rounds from a pool of 3).
          const limit = Math.min(targets.length, max);
          const seen = new Set<number>();
          for (let k = 0; k < limit; k++) {
            expect(seen.has(targets[k])).toBe(false);
            seen.add(targets[k]);
          }
        }
      }
    }
  });

  it("falls back to reuse when band 1 must serve more rounds than it has targets", () => {
    // shift -1 ladder [1,1,1,1,2,2]: band 1 (pool of 3) serves 4 rounds.
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = createPlaythrough(-1);
      const bandOneTargets = playthrough.slice(0, 4).map((round) => round.target);
      expect(new Set(bandOneTargets).size).toBeLessThanOrEqual(3);
      // The reset still draws only from the band's range.
      for (const target of bandOneTargets) {
        expect(target).toBeGreaterThanOrEqual(1);
        expect(target).toBeLessThanOrEqual(3);
      }
    }
  });

  it("is deterministic under a seeded rng injection", () => {
    const first = createPlaythrough(1, mulberry32(1234));
    const second = createPlaythrough(1, mulberry32(1234));
    expect(second).toEqual(first);
  });
});

describe("evaluateRound", () => {
  it("returns true only for the group matching the target count", () => {
    const round: CountRound = {
      target: 3,
      groups: [
        { count: 1, texture: "shape_star" },
        { count: 3, texture: "sm_ball" },
        { count: 5, texture: "food_apple" },
        { count: 7, texture: "food_fish" },
      ],
    };
    const targetGroup = round.groups.find((group) => group.count === round.target) as CountGroup;
    expect(evaluateRound(round, targetGroup)).toBe(true);
    for (const group of round.groups) {
      if (group !== targetGroup) {
        expect(evaluateRound(round, group)).toBe(false);
      }
    }
  });
});

describe("runtime generation under seeded rng (procedural proofs)", () => {
  const SEEDS = [0, 1, 7, 42, 1234, 2026, 987654321];

  it("respects band configs and stays solvable across seeds", () => {
    for (const seed of SEEDS) {
      for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
        const round = createRound((bandIndex + 1) as 1 | 2 | 3, undefined, mulberry32(seed));
        expectValidRound(round, bandIndex as 0 | 1 | 2);
      }
    }
  });

  it("covers every target in each band across seeds", () => {
    for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
      const band = (bandIndex + 1) as 1 | 2 | 3;
      const seenTargets = new Set<number>();
      for (let seed = 0; seed < 200; seed++) {
        seenTargets.add(createRound(band, undefined, mulberry32(seed)).target);
      }
      expect(seenTargets.size).toBe(ROUND_BANDS[bandIndex].max);
      for (let target = 1; target <= ROUND_BANDS[bandIndex].max; target++) {
        expect(seenTargets.has(target)).toBe(true);
      }
    }
  });

  it("honours every explicit in-band target and stays solvable", () => {
    for (const seed of SEEDS) {
      for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
        const band = (bandIndex + 1) as 1 | 2 | 3;
        for (let target = 1; target <= ROUND_BANDS[bandIndex].max; target++) {
          const round = createRound(band, target, mulberry32(seed));
          expect(round.target).toBe(target);
          expectValidRound(round, bandIndex as 0 | 1 | 2);
        }
      }
    }
  });

  it("is deterministic per seed and varies across seeds", () => {
    const playthroughs = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const first = createPlaythrough(0, mulberry32(seed));
      const second = createPlaythrough(0, mulberry32(seed));
      expect(second).toEqual(first);
      playthroughs.add(JSON.stringify(first));
    }
    expect(playthroughs.size).toBeGreaterThan(1);
  });
});

describe("createPlaythrough no-repeat exclusion under seeded rng", () => {
  const SHIFTS: readonly BandShift[] = [-1, 0, 1];

  it("keeps per-band targets distinct until the pool is exhausted, across seeds", () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const shift of SHIFTS) {
        const ladder = shiftLadder(BASE_LADDER, shift);
        const playthrough = createPlaythrough(shift, mulberry32(seed));
        expect(playthrough).toHaveLength(ladder.length);
        ladder.forEach((band, roundIndex) => {
          expectValidRound(playthrough[roundIndex], (band - 1) as 0 | 1 | 2);
        });
        for (const band of [1, 2, 3] as const) {
          const targets = playthrough
            .filter((_, index) => ladder[index] === band)
            .map((round) => round.target);
          const limit = Math.min(targets.length, ROUND_BANDS[band - 1].max);
          expect(new Set(targets.slice(0, limit)).size).toBe(limit);
        }
      }
    }
  });

  it("falls back deterministically when band 1 must repeat after exhaustion", () => {
    // Shift -1 ladder [1,1,1,1,2,2]: band 1 (pool of 3) serves 4 rounds, so the
    // no-repeat pool exhausts mid-playthrough and generation reuses the full
    // band pool instead of throwing or looping.
    for (let seed = 0; seed < 30; seed++) {
      const first = createPlaythrough(-1, mulberry32(seed));
      const second = createPlaythrough(-1, mulberry32(seed));
      expect(second).toEqual(first);
      const bandOneTargets = first.slice(0, 4).map((round) => round.target);
      expect(new Set(bandOneTargets.slice(0, 3)).size).toBe(3);
      for (const target of bandOneTargets) {
        expect(target).toBeGreaterThanOrEqual(1);
        expect(target).toBeLessThanOrEqual(3);
      }
      first.forEach((round, roundIndex) => {
        const bandIndex = (shiftLadder(BASE_LADDER, -1)[roundIndex] - 1) as 0 | 1 | 2;
        expectValidRound(round, bandIndex);
      });
    }
  });
});

describe("fallback for unsatisfiable constraints", () => {
  it("falls back to the seeded draw for out-of-band or non-integer targets", () => {
    for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
      const band = (bandIndex + 1) as 1 | 2 | 3;
      const max = ROUND_BANDS[bandIndex].max;
      const invalidTargets = [0, -2, max + 1, 2.5, Number.NaN, Number.POSITIVE_INFINITY];
      for (const invalidTarget of invalidTargets) {
        const round = createRound(band, invalidTarget, mulberry32(99));
        expect(() => round).not.toThrow();
        expectValidRound(round, bandIndex as 0 | 1 | 2);
        // The fallback is today's draw: identical to omitting the target.
        expect(round).toEqual(createRound(band, undefined, mulberry32(99)));
        // Deterministic: the same seed reproduces the same fallback round.
        expect(createRound(band, invalidTarget, mulberry32(99))).toEqual(round);
      }
    }
  });

  it("clamps degenerate band ids instead of throwing", () => {
    const cases: ReadonlyArray<{ band: number; expectedIndex: 0 | 1 | 2 }> = [
      { band: 0, expectedIndex: 0 },
      { band: -3, expectedIndex: 0 },
      { band: 4, expectedIndex: 2 },
      { band: 99, expectedIndex: 2 },
      { band: 2.5, expectedIndex: 1 },
      { band: Number.NaN, expectedIndex: 0 },
      { band: Number.POSITIVE_INFINITY, expectedIndex: 0 },
    ];
    for (const { band, expectedIndex } of cases) {
      const round = createRound(asBand(band), undefined, mulberry32(7));
      expectValidRound(round, expectedIndex);
      expect(createRound(asBand(band), undefined, mulberry32(7))).toEqual(round);
    }
  });

  it("normalizes degenerate shifts instead of throwing", () => {
    const cases: ReadonlyArray<{ shift: number; expected: BandShift }> = [
      { shift: Number.NaN, expected: 0 },
      { shift: Number.POSITIVE_INFINITY, expected: 0 },
      { shift: 5, expected: 1 },
      { shift: 1.9, expected: 1 },
      { shift: -5, expected: -1 },
      { shift: -1.9, expected: -1 },
      { shift: 0.9, expected: 0 },
    ];
    for (const { shift, expected } of cases) {
      const ladder = shiftLadder(BASE_LADDER, expected);
      const playthrough = createPlaythrough(asShift(shift), mulberry32(2026));
      expect(playthrough).toHaveLength(ladder.length);
      ladder.forEach((band, roundIndex) => {
        expectValidRound(playthrough[roundIndex], (band - 1) as 0 | 1 | 2);
      });
      expect(createPlaythrough(asShift(shift), mulberry32(2026))).toEqual(playthrough);
    }
  });

  it("still returns valid rounds for degenerate rng sources", () => {
    const degenerateRngs: ReadonlyArray<{ name: string; rng: Rng }> = [
      {
        name: "throwing rng",
        rng: () => {
          throw new Error("degenerate rng");
        },
      },
      { name: "NaN rng", rng: () => Number.NaN },
      { name: "infinite rng", rng: () => Number.POSITIVE_INFINITY },
      { name: "rng returning 1", rng: () => 1 },
      { name: "rng returning 42", rng: () => 42 },
      { name: "negative rng", rng: () => -0.5 },
      { name: "zero rng", rng: () => 0 },
    ];
    const classicLadder = shiftLadder(BASE_LADDER, 0);
    for (const { rng } of degenerateRngs) {
      for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
        const round = createRound((bandIndex + 1) as 1 | 2 | 3, undefined, rng);
        expectValidRound(round, bandIndex as 0 | 1 | 2);
      }
      const playthrough = createPlaythrough(0, rng);
      expect(playthrough).toHaveLength(classicLadder.length);
      classicLadder.forEach((band, roundIndex) => {
        expectValidRound(playthrough[roundIndex], (band - 1) as 0 | 1 | 2);
      });
    }
  });
});
