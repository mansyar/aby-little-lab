import { describe, expect, it } from "vitest";
import { BASE_LADDER, type BandId, type BandShift, shiftLadder } from "../../game/adaptiveLogic";
import {
  buildPatternRow,
  generatePlaythrough,
  generateRound,
  getCorrectShape,
  type PatternRound,
  type PatternType,
} from "../../game/patternBuilderLogic";
import type { Rng } from "../../game/random";
import { ALL_SHAPES, type ShapeType } from "../../game/shapeSorterLogic";
import { mulberry32 } from "../helpers/randomHelper";

/** Number of rounds sampled to exercise randomized behavior without flaking. */
const VARIETY_SAMPLES = 200;

function pairForType(round: PatternRound): [ShapeType, ShapeType] {
  const a = round.row[0];
  let b: ShapeType;
  switch (round.patternType) {
    case "ABAB":
    case "ABB":
      b = round.row[1];
      break;
    case "AABB":
      b = round.row[2];
      break;
  }
  return [a, b];
}

function expectValidRound(round: PatternRound): void {
  expect(round.row).toHaveLength(4);
  expect(round.choices).toHaveLength(3);
  expect(round.gapIndex).toBeGreaterThanOrEqual(1);
  expect(round.gapIndex).toBeLessThanOrEqual(3);

  const [a, b] = pairForType(round);
  expect(a).not.toBe(b);
  expect(round.row).toEqual(buildPatternRow(round.patternType, a, b));

  const uniqueChoices = new Set(round.choices);
  expect(uniqueChoices.size).toBe(3);
  for (const choice of round.choices) {
    expect(ALL_SHAPES).toContain(choice);
  }
  expect(round.choices).toContain(getCorrectShape(round));
}

/** Deterministic seeds exercised by the procedural generation proofs. */
const SEEDS: readonly number[] = Array.from({ length: VARIETY_SAMPLES }, (_, seed) => seed);

/** Degenerate band ids cannot be expressed by the typed API, so cast at the boundary. */
function asBand(value: number): BandId {
  return value as BandId;
}

/** Degenerate shifts cannot be expressed by the typed API, so cast at the boundary. */
function asShift(value: number): BandShift {
  return value as BandShift;
}

/** Asserts today's per-band rules: band 1 is ABAB with an end gap, band 2 any type with an end gap, band 3 any type with any gap. */
function expectBandRules(round: PatternRound, band: BandId): void {
  if (band === 1) {
    expect(round.patternType).toBe("ABAB");
  }
  if (band < 3) {
    expect(round.gapIndex).toBe(3);
  } else {
    expect(round.gapIndex).toBeGreaterThanOrEqual(1);
    expect(round.gapIndex).toBeLessThanOrEqual(3);
  }
}

/**
 * Asserts the round is completable and unambiguous under today's rules: the
 * correct shape is offered exactly once, and no distractor completes the
 * visible row under any pattern type with two distinct elements.
 */
function expectCompletable(round: PatternRound): void {
  const correct = getCorrectShape(round);
  expect(round.choices.filter((choice) => choice === correct)).toHaveLength(1);
  for (const distractor of round.choices.filter((choice) => choice !== correct)) {
    const substituted = [...round.row];
    substituted[round.gapIndex] = distractor;
    const patternTypes: readonly PatternType[] = ["ABAB", "AABB", "ABB"];
    for (const patternType of patternTypes) {
      const candidate: PatternRound = { ...round, patternType, row: substituted };
      const [a, b] = pairForType(candidate);
      const expectedRow = buildPatternRow(patternType, a, b);
      const isAlternativeCompletion =
        a !== b && substituted.every((shape, index) => shape === expectedRow[index]);
      expect(isAlternativeCompletion).toBe(false);
    }
  }
}

describe("buildPatternRow", () => {
  it("builds ABAB as [a, b, a, b]", () => {
    expect(buildPatternRow("ABAB", "circle", "square")).toEqual([
      "circle",
      "square",
      "circle",
      "square",
    ]);
  });

  it("builds AABB as [a, a, b, b]", () => {
    expect(buildPatternRow("AABB", "circle", "square")).toEqual([
      "circle",
      "circle",
      "square",
      "square",
    ]);
  });

  it("builds ABB as [a, b, b, a]", () => {
    expect(buildPatternRow("ABB", "circle", "square")).toEqual([
      "circle",
      "square",
      "square",
      "circle",
    ]);
  });
});

describe("generateRound", () => {
  it("produces structurally valid rounds across many samples", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      expectValidRound(generateRound());
    }
  });

  it("uses only known pattern types", () => {
    const seen = new Set<PatternType>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      seen.add(generateRound().patternType);
    }
    for (const type of seen) {
      expect(["ABAB", "AABB", "ABB"]).toContain(type);
    }
  });

  it("mixes all three pattern types across samples", () => {
    const seen = new Set<PatternType>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      seen.add(generateRound().patternType);
    }
    expect(seen).toEqual(new Set(["ABAB", "AABB", "ABB"]));
  });

  it("never offers a confusable same-family distractor (hexagon with octagon, circle with ring)", () => {
    const FAMILIES: ReadonlyArray<readonly string[]> = [
      ["pentagon", "hexagon", "octagon"],
      ["circle", "oval", "ring", "semicircle"],
      ["square", "rectangle"],
    ];
    for (let sample = 0; sample < VARIETY_SAMPLES; sample++) {
      const round = generateRound();
      const correct = getCorrectShape(round);
      const distractors = round.choices.filter((choice) => choice !== correct);
      for (const family of FAMILIES) {
        if (!family.includes(correct)) continue;
        for (const familyShape of family) {
          if (familyShape !== correct) {
            expect(distractors).not.toContain(familyShape);
          }
        }
      }
    }
  });

  it("covers end and middle gap positions across samples", () => {
    const seen = new Set<number>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      seen.add(generateRound().gapIndex);
    }
    expect(seen).toEqual(new Set([1, 2, 3]));
  });

  it("never hides the first slot (gapIndex 0)", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      expect(generateRound().gapIndex).not.toBe(0);
    }
  });

  it("chooses a deterministic round under a fixed random sequence", () => {
    const steady = () => 0.5;
    const first = generateRound(3, steady);
    const second = generateRound(3, steady);
    expect(second).toEqual(first);
    expectValidRound(first);
  });
});

describe("getCorrectShape", () => {
  it("returns the shape at the gap position", () => {
    const round = generateRound();
    expect(getCorrectShape(round)).toBe(round.row[round.gapIndex]);
  });
});

describe("generatePlaythrough", () => {
  it("returns the requested number of valid rounds", () => {
    const playthrough = generatePlaythrough(5);
    expect(playthrough).toHaveLength(5);
    for (const round of playthrough) {
      expectValidRound(round);
    }
  });

  it("defaults to 6 rounds, matching the other mini-games", () => {
    expect(generatePlaythrough()).toHaveLength(6);
  });

  it("produces different rounds under different random sequences", () => {
    const first = generateRound(3, () => 0.1);
    const second = generateRound(3, () => 0.8);
    expect(first).not.toEqual(second);
  });

  it("mixes pattern types and gap positions across many playthroughs", () => {
    const patternTypes = new Set<PatternType>();
    const gapIndexes = new Set<number>();
    for (let i = 0; i < 30; i++) {
      for (const round of generatePlaythrough()) {
        patternTypes.add(round.patternType);
        gapIndexes.add(round.gapIndex);
      }
    }
    expect(patternTypes).toEqual(new Set(["ABAB", "AABB", "ABB"]));
    expect(gapIndexes).toEqual(new Set([1, 2, 3]));
  });

  it("keeps difficulty fixed: every round has one 4-slot pattern and 3 choices", () => {
    for (const round of generatePlaythrough()) {
      expect(round.row).toHaveLength(4);
      expect(round.choices).toHaveLength(3);
    }
  });

  it("produces different playthroughs under different random sequences", () => {
    const first = generatePlaythrough(5, 0, () => 0.05);
    const second = generatePlaythrough(5, 0, () => 0.95);
    expect(first).not.toEqual(second);
  });
});

describe("generatePlaythrough (adaptive shift)", () => {
  it("serves the classic easy-first ladder at shift 0", () => {
    const playthrough = generatePlaythrough(6, 0);
    expect(playthrough).toHaveLength(6);
    for (const round of playthrough) {
      expectValidRound(round);
    }
    // Ladder [1,1,2,2,3,3]: rounds 1-2 are the easiest (ABAB, end gap only).
    expect(playthrough[0].patternType).toBe("ABAB");
    expect(playthrough[0].gapIndex).toBe(3);
    expect(playthrough[1].patternType).toBe("ABAB");
    expect(playthrough[1].gapIndex).toBe(3);
    // Rounds 3-4 serve any pattern type with an end gap.
    expect(playthrough[2].gapIndex).toBe(3);
    expect(playthrough[3].gapIndex).toBe(3);
    // Rounds 5-6 serve any pattern type with any gap (today's draw).
  });

  it("serves end-gap rounds only while struggling (shift -1), easiest rounds first", () => {
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      const playthrough = generatePlaythrough(6, -1);
      // Ladder [1,1,1,1,2,2]: every round hides the end slot.
      for (const round of playthrough) {
        expect(round.gapIndex).toBe(3);
        expectValidRound(round);
      }
      // Rounds 1-4 are band 1: ABAB only.
      for (const round of playthrough.slice(0, 4)) {
        expect(round.patternType).toBe("ABAB");
      }
    }
  });

  it("keeps today's uniform draw while thriving (shift +1)", () => {
    const patternTypes = new Set<PatternType>();
    const gapIndexes = new Set<number>();
    for (let i = 0; i < VARIETY_SAMPLES; i++) {
      // Ladder [2,2,3,3,3,3] clamps band 2 to 3: every round uses today's draw.
      const playthrough = generatePlaythrough(6, 1);
      for (const round of playthrough) {
        expectValidRound(round);
        patternTypes.add(round.patternType);
        gapIndexes.add(round.gapIndex);
      }
    }
    expect(patternTypes).toEqual(new Set(["ABAB", "AABB", "ABB"]));
    expect(gapIndexes).toEqual(new Set([1, 2, 3]));
  });

  it("covers all pattern types and gap positions across many classic playthroughs", () => {
    const patternTypes = new Set<PatternType>();
    const gapIndexes = new Set<number>();
    for (let i = 0; i < 30; i++) {
      for (const round of generatePlaythrough(6, 0)) {
        patternTypes.add(round.patternType);
        gapIndexes.add(round.gapIndex);
      }
    }
    expect(patternTypes).toEqual(new Set(["ABAB", "AABB", "ABB"]));
    expect(gapIndexes).toEqual(new Set([1, 2, 3]));
  });

  it("produces different playthroughs per shift under the same random sequence", () => {
    const steady = () => 0.42;
    const struggling = generatePlaythrough(6, -1, steady);
    const thriving = generatePlaythrough(6, 1, steady);
    expect(struggling).not.toEqual(thriving);
  });
});

describe("runtime generation (seeded rng)", () => {
  it("respects per-band rules and is always completable across seeds", () => {
    for (const seed of SEEDS) {
      for (const band of [1, 2, 3] as const) {
        const round = generateRound(band, mulberry32(seed));
        expectValidRound(round);
        expectBandRules(round, band);
        expectCompletable(round);
      }
    }
  });

  it("covers every pattern type, gap position, and shape across seeds (band 3)", () => {
    const patternTypes = new Set<PatternType>();
    const gapIndexes = new Set<number>();
    const shapes = new Set<ShapeType>();
    for (const seed of SEEDS) {
      const round = generateRound(3, mulberry32(seed));
      patternTypes.add(round.patternType);
      gapIndexes.add(round.gapIndex);
      for (const shape of [...round.row, ...round.choices]) {
        shapes.add(shape);
      }
    }
    expect(patternTypes).toEqual(new Set(["ABAB", "AABB", "ABB"]));
    expect(gapIndexes).toEqual(new Set([1, 2, 3]));
    expect(shapes).toEqual(new Set(ALL_SHAPES));
  });

  it("serves band 1 ABAB/end-gap and band 2 end-gap across seeds", () => {
    const band1Types = new Set<PatternType>();
    const band1Gaps = new Set<number>();
    const band2Types = new Set<PatternType>();
    const band2Gaps = new Set<number>();
    for (const seed of SEEDS) {
      const band1 = generateRound(1, mulberry32(seed));
      band1Types.add(band1.patternType);
      band1Gaps.add(band1.gapIndex);
      const band2 = generateRound(2, mulberry32(seed));
      band2Types.add(band2.patternType);
      band2Gaps.add(band2.gapIndex);
    }
    expect(band1Types).toEqual(new Set(["ABAB"]));
    expect(band1Gaps).toEqual(new Set([3]));
    expect(band2Types).toEqual(new Set(["ABAB", "AABB", "ABB"]));
    expect(band2Gaps).toEqual(new Set([3]));
  });

  it("is deterministic per seed and varies across seeds", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const first = generateRound(3, mulberry32(seed));
      const second = generateRound(3, mulberry32(seed));
      expect(second).toEqual(first);
    }
    const distinct = new Set<string>();
    for (const seed of SEEDS.slice(0, 20)) {
      distinct.add(JSON.stringify(generateRound(3, mulberry32(seed))));
    }
    expect(distinct.size).toBeGreaterThan(1);
  });

  it("serves ladder-conforming completable playthroughs for every shift across seeds", () => {
    const shifts = [-1, 0, 1] as const;
    for (const shift of shifts) {
      const ladder = shiftLadder(BASE_LADDER, shift);
      for (const seed of SEEDS.slice(0, 20)) {
        const playthrough = generatePlaythrough(6, shift, mulberry32(seed));
        expect(playthrough).toHaveLength(6);
        playthrough.forEach((round, index) => {
          expectBandRules(round, ladder[index] ?? 3);
          expectValidRound(round);
          expectCompletable(round);
        });
      }
      const first = generatePlaythrough(6, shift, mulberry32(7));
      const second = generatePlaythrough(6, shift, mulberry32(7));
      expect(second).toEqual(first);
    }
  });
});

describe("fallback for unsatisfiable constraints", () => {
  it("clamps degenerate band ids to today's canonical draw, deterministically", () => {
    const bandCases: ReadonlyArray<readonly [number, BandId]> = [
      [-3, 1],
      [0, 1],
      [1, 1],
      [1.9, 1],
      [2, 2],
      [2.5, 2],
      [3, 3],
      [4, 3],
      [99, 3],
      [Number.NaN, 1],
      [Number.POSITIVE_INFINITY, 1],
      [Number.NEGATIVE_INFINITY, 1],
    ];
    for (const [input, expectedBand] of bandCases) {
      for (const seed of [7, 42]) {
        const round = generateRound(asBand(input), mulberry32(seed));
        expectBandRules(round, expectedBand);
        expectValidRound(round);
        expectCompletable(round);
        expect(round).toEqual(generateRound(expectedBand, mulberry32(seed)));
      }
    }
  });

  it("normalizes degenerate shifts to the shifted ladder's canonical draw", () => {
    const shiftCases: ReadonlyArray<readonly [number, BandShift]> = [
      [Number.NaN, 0],
      [Number.POSITIVE_INFINITY, 0],
      [Number.NEGATIVE_INFINITY, 0],
      [5, 1],
      [1.9, 1],
      [0.9, 0],
      [0, 0],
      [-1.9, -1],
      [-5, -1],
    ];
    for (const [input, expectedShift] of shiftCases) {
      const ladder = shiftLadder(BASE_LADDER, expectedShift);
      const playthrough = generatePlaythrough(6, asShift(input), mulberry32(7));
      expect(playthrough).toHaveLength(6);
      playthrough.forEach((round, index) => {
        expectBandRules(round, ladder[index] ?? 3);
        expectValidRound(round);
        expectCompletable(round);
      });
      expect(playthrough).toEqual(generatePlaythrough(6, expectedShift, mulberry32(7)));
    }
  });

  it("still returns valid completable rounds for degenerate rngs, never throwing", () => {
    const degenerateRngs: ReadonlyArray<readonly [string, Rng]> = [
      [
        "throwing",
        () => {
          throw new Error("rng failure");
        },
      ],
      ["nan", () => Number.NaN],
      ["infinity", () => Number.POSITIVE_INFINITY],
      ["one", () => 1],
      ["above one", () => 42],
      ["negative", () => -0.5],
      ["zero", () => 0],
    ];
    for (const [, rng] of degenerateRngs) {
      for (const band of [1, 2, 3] as const) {
        let round: PatternRound | undefined;
        expect(() => {
          round = generateRound(band, rng);
        }).not.toThrow();
        expect(round).toBeDefined();
        if (round) {
          expectValidRound(round);
          expectBandRules(round, band);
          expectCompletable(round);
        }
      }
      const ladder = shiftLadder(BASE_LADDER, 0);
      let playthrough: PatternRound[] | undefined;
      expect(() => {
        playthrough = generatePlaythrough(6, 0, rng);
      }).not.toThrow();
      expect(playthrough).toHaveLength(6);
      playthrough?.forEach((round, index) => {
        expectBandRules(round, ladder[index] ?? 3);
        expectValidRound(round);
        expectCompletable(round);
      });
    }
  });

  it("falls back deterministically for unsatisfiable round counts", () => {
    const canonical = generatePlaythrough(6, 0, mulberry32(7));
    for (const input of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1, -25]) {
      const playthrough = generatePlaythrough(input, 0, mulberry32(7));
      expect(playthrough).toHaveLength(6);
      for (const round of playthrough) {
        expectValidRound(round);
        expectCompletable(round);
      }
      expect(playthrough).toEqual(canonical);
    }
    expect(generatePlaythrough(2.5, 0, mulberry32(7))).toHaveLength(2);
    expect(generatePlaythrough(0, 0, mulberry32(7))).toEqual([]);
  });
});
