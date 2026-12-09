import { describe, expect, it } from "vitest";
import { BASE_LADDER, type BandShift, shiftLadder } from "../../game/adaptiveLogic";
import { COUNT_ITEMS } from "../../game/countLogic";
import {
  type ComparisonMode,
  createPlaythrough,
  createRound,
  evaluateRound,
  type GroupSide,
  type MoreLessRound,
  ROUND_BANDS,
} from "../../game/moreLessLogic";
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

/** Casts a runtime-degenerate mode past the static "more"|"less" gate (fallback proofs). */
function asMode(value: string): ComparisonMode {
  return value as ComparisonMode;
}

/** Number of rounds sampled to exercise randomized behavior without flaking. */
const VARIETY_SAMPLES = 200;

function expectValidRound(round: MoreLessRound, bandIndex: 0 | 1 | 2): void {
  const band = ROUND_BANDS[bandIndex];
  // Both group counts fall inside the band's counting range (never zero).
  for (const group of [round.left, round.right]) {
    expect(group.count).toBeGreaterThanOrEqual(1);
    expect(group.count).toBeLessThanOrEqual(band.max);
  }
  // The two counts are always distinct so exactly one card is correct.
  expect(round.left.count).not.toBe(round.right.count);
  // Item textures distinct across the round's two cards and from the pool.
  expect(round.left.texture).not.toBe(round.right.texture);
  for (const group of [round.left, round.right]) {
    expect(COUNT_ITEMS).toContain(group.texture);
  }
  // Solvable with a determinable correct answer: exactly one side satisfies
  // the comparison, and it is the larger group for "more", smaller for "less".
  const sides: GroupSide[] = ["left", "right"];
  const correct = sides.filter((side) => evaluateRound(round, side));
  expect(correct).toHaveLength(1);
  const expectedCount =
    round.mode === "more"
      ? Math.max(round.left.count, round.right.count)
      : Math.min(round.left.count, round.right.count);
  expect(round[correct[0]].count).toBe(expectedCount);
}

describe("ROUND_BANDS", () => {
  it("defines the three progressive bands", () => {
    expect(ROUND_BANDS).toHaveLength(3);
    expect(ROUND_BANDS[0].max).toBe(3);
    expect(ROUND_BANDS[1].max).toBe(5);
    expect(ROUND_BANDS[2].max).toBe(10);
  });
});

describe("createRound", () => {
  it("produces structurally valid rounds for every band and mode across many samples", () => {
    for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
      for (const mode of ["more", "less"] as const) {
        for (let i = 0; i < VARIETY_SAMPLES; i++) {
          expectValidRound(createRound((bandIndex + 1) as 1 | 2 | 3, mode), bandIndex as 0 | 1 | 2);
        }
      }
    }
  });

  it("keeps the round's mode as requested", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      expect(createRound(2, "more").mode).toBe("more");
      expect(createRound(2, "less").mode).toBe("less");
    }
  });

  it("never draws a group count outside the band's range", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = createRound(1, "more");
      expect(round.left.count).toBeGreaterThanOrEqual(1);
      expect(round.left.count).toBeLessThanOrEqual(3);
      expect(round.right.count).toBeGreaterThanOrEqual(1);
      expect(round.right.count).toBeLessThanOrEqual(3);
    }
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = createRound(3, "less");
      expect(round.left.count).toBeGreaterThanOrEqual(1);
      expect(round.left.count).toBeLessThanOrEqual(10);
      expect(round.right.count).toBeGreaterThanOrEqual(1);
      expect(round.right.count).toBeLessThanOrEqual(10);
    }
  });

  it("varies counts and item types across samples", () => {
    const seenPairs = new Set<string>();
    const seenTextures = new Set<string>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const round = createRound(2, "more");
      seenPairs.add(`${round.left.count}|${round.right.count}`);
      seenTextures.add(round.left.texture);
      seenTextures.add(round.right.texture);
    }
    expect(seenPairs.size).toBeGreaterThan(1);
    expect(seenTextures.size).toBeGreaterThan(1);
  });

  it("is deterministic under a seeded rng injection", () => {
    const first = createRound(2, "more", mulberry32(1234));
    const second = createRound(2, "more", mulberry32(1234));
    expect(second).toEqual(first);
    expectValidRound(first, 1);
  });
});

describe("createPlaythrough", () => {
  it("returns exactly 6 rounds", () => {
    expect(createPlaythrough()).toHaveLength(6);
  });

  it("proceeds easy-first through the bands (2 rounds each)", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = createPlaythrough();
      // Rounds 1-2: band 1 (counts 1-3).
      for (const round of playthrough.slice(0, 2)) {
        expectValidRound(round, 0);
      }
      // Rounds 3-4: band 2 (counts 1-5).
      for (const round of playthrough.slice(2, 4)) {
        expectValidRound(round, 1);
      }
      // Rounds 5-6: band 3 (counts 1-10).
      for (const round of playthrough.slice(4)) {
        expectValidRound(round, 2);
      }
    }
  });

  it("mixes exactly 3 'more' and 3 'less' rounds per playthrough", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const modes = createPlaythrough().map((round) => round.mode);
      expect(modes.filter((mode) => mode === "more")).toHaveLength(3);
      expect(modes.filter((mode) => mode === "less")).toHaveLength(3);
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

  it("keeps the shifted band ladder and the 3/3 mode mix across many samples", {
    timeout: 20_000,
  }, () => {
    for (const shift of SHIFTS) {
      const ladder = shiftLadder(BASE_LADDER, shift);
      for (let i = 0; i < VARIETY_SAMPLES; i++) {
        const playthrough = createPlaythrough(shift);
        expect(playthrough).toHaveLength(ladder.length);
        ladder.forEach((band, roundIndex) => {
          expectValidRound(playthrough[roundIndex], (band - 1) as 0 | 1 | 2);
        });
        const modes = playthrough.map((round) => round.mode);
        expect(modes.filter((mode) => mode === "more")).toHaveLength(3);
        expect(modes.filter((mode) => mode === "less")).toHaveLength(3);
      }
    }
  });

  it("keeps exactly one correct side in every shifted round", { timeout: 20_000 }, () => {
    for (const shift of SHIFTS) {
      for (let i = 0; i < VARIETY_SAMPLES; i++) {
        for (const round of createPlaythrough(shift)) {
          const sides: GroupSide[] = ["left", "right"];
          expect(sides.filter((side) => evaluateRound(round, side))).toHaveLength(1);
        }
      }
    }
  });

  it("is deterministic under a seeded rng injection", () => {
    const first = createPlaythrough(-1, mulberry32(1234));
    const second = createPlaythrough(-1, mulberry32(1234));
    expect(second).toEqual(first);
  });
});

describe("evaluateRound", () => {
  function makeRound(mode: ComparisonMode, leftCount: number, rightCount: number): MoreLessRound {
    return {
      mode,
      left: { count: leftCount, texture: "shape_star" },
      right: { count: rightCount, texture: "sm_ball" },
    };
  }

  it("returns true for the side with more objects in a 'more' round", () => {
    const round = makeRound("more", 2, 5);
    expect(evaluateRound(round, "left")).toBe(false);
    expect(evaluateRound(round, "right")).toBe(true);
  });

  it("returns true for the side with fewer objects in a 'less' round", () => {
    const round = makeRound("less", 7, 4);
    expect(evaluateRound(round, "left")).toBe(false);
    expect(evaluateRound(round, "right")).toBe(true);
  });

  it("flips the correct side when the higher count moves sides", () => {
    const round = makeRound("more", 8, 3);
    expect(evaluateRound(round, "left")).toBe(true);
    expect(evaluateRound(round, "right")).toBe(false);
  });

  it("never accepts both sides (counts are guaranteed distinct)", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = createPlaythrough();
      for (const round of playthrough) {
        const sides: GroupSide[] = ["left", "right"];
        expect(sides.filter((side) => evaluateRound(round, side))).toHaveLength(1);
      }
    }
  });
});

describe("runtime generation under seeded rng (procedural proofs)", () => {
  const SEEDS = [0, 1, 7, 42, 1234, 2026, 987654321];

  it("respects band rules and is always solvable across seeds", () => {
    for (const seed of SEEDS) {
      for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
        for (const mode of ["more", "less"] as const) {
          const round = createRound((bandIndex + 1) as 1 | 2 | 3, mode, mulberry32(seed));
          expectValidRound(round, bandIndex as 0 | 1 | 2);
        }
      }
    }
  });

  it("covers every band count and both answer sides across seeds", () => {
    for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
      const band = (bandIndex + 1) as 1 | 2 | 3;
      const seenCounts = new Set<number>();
      const seenTextures = new Set<string>();
      const seenCorrectSides = new Set<GroupSide>();
      for (let seed = 0; seed < 200; seed++) {
        const mode: ComparisonMode = seed % 2 === 0 ? "more" : "less";
        const round = createRound(band, mode, mulberry32(seed));
        seenCounts.add(round.left.count);
        seenCounts.add(round.right.count);
        seenTextures.add(round.left.texture);
        seenTextures.add(round.right.texture);
        const sides: GroupSide[] = ["left", "right"];
        const correct = sides.filter((side) => evaluateRound(round, side));
        expect(correct).toHaveLength(1);
        seenCorrectSides.add(correct[0]);
      }
      expect(seenCounts.size).toBe(ROUND_BANDS[bandIndex].max);
      for (let count = 1; count <= ROUND_BANDS[bandIndex].max; count++) {
        expect(seenCounts.has(count)).toBe(true);
      }
      expect(seenCorrectSides).toEqual(new Set(["left", "right"]));
      expect(seenTextures.size).toBeGreaterThan(1);
      for (const texture of seenTextures) {
        expect(COUNT_ITEMS).toContain(texture);
      }
    }
  });

  it("is deterministic per seed and varies across seeds", () => {
    const SHIFTS: readonly BandShift[] = [-1, 0, 1];
    const playthroughs = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      for (const shift of SHIFTS) {
        const first = createPlaythrough(shift, mulberry32(seed));
        const second = createPlaythrough(shift, mulberry32(seed));
        expect(second).toEqual(first);
        if (shift === 0) {
          playthroughs.add(JSON.stringify(first));
        }
      }
    }
    expect(playthroughs.size).toBeGreaterThan(1);
  });
});

describe("fallback for unsatisfiable constraints", () => {
  it("clamps degenerate band ids instead of throwing", () => {
    const cases: ReadonlyArray<{ band: number; expectedIndex: 0 | 1 | 2 }> = [
      { band: 0, expectedIndex: 0 },
      { band: -3, expectedIndex: 0 },
      { band: 4, expectedIndex: 2 },
      { band: 99, expectedIndex: 2 },
      { band: 2.5, expectedIndex: 1 },
      { band: Number.NaN, expectedIndex: 0 },
      { band: Number.POSITIVE_INFINITY, expectedIndex: 0 },
      { band: Number.NEGATIVE_INFINITY, expectedIndex: 0 },
    ];
    cases.forEach(({ band, expectedIndex }, index) => {
      const mode: ComparisonMode = index % 2 === 0 ? "more" : "less";
      const round = createRound(asBand(band), mode, mulberry32(7));
      expectValidRound(round, expectedIndex);
      expect(createRound(asBand(band), mode, mulberry32(7))).toEqual(round);
    });
  });

  it("normalizes degenerate shifts instead of throwing", () => {
    const cases: ReadonlyArray<{ shift: number; expected: BandShift }> = [
      { shift: Number.NaN, expected: 0 },
      { shift: Number.POSITIVE_INFINITY, expected: 0 },
      { shift: Number.NEGATIVE_INFINITY, expected: 0 },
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

  it("falls back to the 'more' draw for invalid modes", () => {
    const invalidModes = ["", "MORE", "banana", "up"];
    for (let bandIndex = 0; bandIndex < ROUND_BANDS.length; bandIndex++) {
      const band = (bandIndex + 1) as 1 | 2 | 3;
      for (const invalidMode of invalidModes) {
        const round = createRound(band, asMode(invalidMode), mulberry32(99));
        expectValidRound(round, bandIndex as 0 | 1 | 2);
        expect(round.mode).toBe("more");
        // The fallback is today's draw for a "more" round under the same seed.
        expect(round).toEqual(createRound(band, "more", mulberry32(99)));
        // Deterministic: the same seed reproduces the same fallback round.
        expect(createRound(band, asMode(invalidMode), mulberry32(99))).toEqual(round);
      }
    }
  });

  it("still returns valid, solvable rounds for degenerate rng sources", () => {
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
        for (const mode of ["more", "less"] as const) {
          const round = createRound((bandIndex + 1) as 1 | 2 | 3, mode, rng);
          expectValidRound(round, bandIndex as 0 | 1 | 2);
        }
      }
      const playthrough = createPlaythrough(0, rng);
      expect(playthrough).toHaveLength(classicLadder.length);
      classicLadder.forEach((band, roundIndex) => {
        expectValidRound(playthrough[roundIndex], (band - 1) as 0 | 1 | 2);
      });
      const modes = playthrough.map((round) => round.mode);
      expect(modes.filter((mode) => mode === "more")).toHaveLength(3);
      expect(modes.filter((mode) => mode === "less")).toHaveLength(3);
    }
  });
});
