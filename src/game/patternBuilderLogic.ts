import { BASE_LADDER, type BandId, type BandShift, shiftLadder } from "./adaptiveLogic";
import { type Rng, shuffle } from "./random";
import { ALL_SHAPES, type ShapeType } from "./shapeSorterLogic";

/** The three repeating pattern types used in the Pattern Builder game. */
export type PatternType = "ABAB" | "AABB" | "ABB";

/** Where the missing piece sits in the row: the end (index 3) or a middle slot (1 or 2). */
export type GapPosition = "end" | "middle";

/** A single Pattern Builder round: a 4-shape pattern, one hidden slot, and 3 answer choices. */
export interface PatternRound {
  patternType: PatternType;
  /** Full 4-shape row. The hidden slot is `gapIndex`, not a null entry. */
  row: ShapeType[];
  /** Index of the missing piece (1–3; the first slot is never hidden). */
  gapIndex: number;
  /** Three unique choices; exactly one matches the shape at `gapIndex`. */
  choices: ShapeType[];
}

const PATTERN_TYPES: readonly PatternType[] = ["ABAB", "AABB", "ABB"];

/** Band ids in ladder order, for narrowing a clamped index without an assertion. */
const BAND_IDS = [1, 2, 3] as const;

/** Shift values in ascending order, for narrowing a clamped index without an assertion. */
const BAND_SHIFTS = [-1, 0, 1] as const;

/** Round count served when a playthrough request is unsatisfiable (the default draw). */
const DEFAULT_ROUND_COUNT = 6;

/**
 * Narrows a band id to 1..3: truncates fractions, clamps the range, and maps
 * non-finite values to the gentlest band. Valid band ids pass through
 * unchanged, so generation never throws on a degenerate config.
 */
function normalizeBand(band: number): BandId {
  if (!Number.isFinite(band)) {
    return 1;
  }
  const clamped = Math.min(3, Math.max(1, Math.trunc(band)));
  return BAND_IDS[clamped - 1];
}

/**
 * Narrows a band shift to -1..1 the same way (non-finite means no shift), so a
 * degenerate shift can never push the ladder outside bands 1..3.
 */
function normalizeShift(shift: number): BandShift {
  if (!Number.isFinite(shift)) {
    return 0;
  }
  const clamped = Math.min(1, Math.max(-1, Math.trunc(shift)));
  return BAND_SHIFTS[clamped + 1];
}

/**
 * Wraps `rng` so generation survives a degenerate source: a compliant draw in
 * [0, 1) passes through untouched (seeded sequences are preserved exactly),
 * while a throwing, non-finite, or out-of-range draw collapses to a value
 * that keeps every shuffle index and pattern pick inside the band rules.
 */
function sanitizeRng(rng: Rng): Rng {
  return () => {
    try {
      const value = rng();
      if (!Number.isFinite(value) || value <= 0) {
        return 0;
      }
      return value >= 1 ? 1 - Number.EPSILON : value;
    } catch {
      return 0;
    }
  };
}

/**
 * Narrows a playthrough length to a finite, non-negative integer: fractions
 * truncate, and an unsatisfiable request (negative or non-finite) falls back
 * deterministically to today's default draw of 6 rounds instead of throwing
 * or looping unboundedly.
 */
function normalizeRoundCount(roundCount: number): number {
  if (!Number.isFinite(roundCount) || roundCount < 0) {
    return DEFAULT_ROUND_COUNT;
  }
  return Math.trunc(roundCount);
}

/** Builds the full 4-shape row for a pattern type from two distinct elements. */
export function buildPatternRow(type: PatternType, a: ShapeType, b: ShapeType): ShapeType[] {
  switch (type) {
    case "ABAB":
      return [a, b, a, b];
    case "AABB":
      return [a, a, b, b];
    case "ABB":
      return [a, b, b, a];
  }
}

function pickFrom<T>(array: readonly T[], rng: Rng): T {
  return array[Math.floor(rng() * array.length)];
}

/**
 * Shape families that look alike to a toddler (e.g. hexagon vs octagon, or
 * circle vs ring). A round's choices never include a shape from the correct
 * shape's own family, so the answer stays distinguishable.
 */
const CONFUSABLE_SHAPE_FAMILIES: ReadonlyArray<readonly ShapeType[]> = [
  ["pentagon", "hexagon", "octagon"],
  ["circle", "oval", "ring", "semicircle"],
  ["square", "rectangle"],
];

/** True when `shape` and `other` belong to the same confusable family. */
function isConfusableWith(shape: ShapeType, other: ShapeType): boolean {
  return CONFUSABLE_SHAPE_FAMILIES.some(
    (family) => family.includes(shape) && family.includes(other),
  );
}

/** Picks a gap index per band: bands 1–2 always hide the end (3); band 3 ends 50% / middle 50%. */
function pickGapIndex(band: BandId, rng: Rng): number {
  if (band < 3) {
    return 3;
  }
  if (rng() < 0.5) {
    return 3;
  }
  return 1 + Math.floor(rng() * 2);
}

/**
 * Generates a single valid Pattern Builder round at the given band. Band 1
 * serves only the simplest question (an `ABAB` row with the end slot hidden);
 * band 2 widens to every pattern type while keeping the end gap; band 3
 * matches today's draw — any type, end or middle gap. The confusable-family
 * distractor guard holds in every band: it is an ambiguity guard, not a
 * difficulty knob.
 *
 * `rng` should return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible. A degenerate band or rng never throws: the band is
 * truncated and clamped to 1..3 (non-finite serves band 1), and each draw is
 * sanitized so it stays inside [0, 1) while compliant draws pass through
 * untouched.
 */
export function generateRound(band: BandId = 3, rng: Rng = Math.random): PatternRound {
  const safeBand = normalizeBand(band);
  const safeRng = sanitizeRng(rng);
  const patternType = safeBand === 1 ? "ABAB" : pickFrom(PATTERN_TYPES, safeRng);
  const [a, b] = shuffle(ALL_SHAPES, safeRng).slice(0, 2);
  const row = buildPatternRow(patternType, a, b);
  const gapIndex = pickGapIndex(safeBand, safeRng);
  const correct = row[gapIndex];
  const distractors = shuffle(
    ALL_SHAPES.filter((shape) => shape !== correct && !isConfusableWith(correct, shape)),
    safeRng,
  ).slice(0, 2);
  const choices = shuffle([correct, ...distractors], safeRng);
  return { patternType, row, gapIndex, choices };
}

/**
 * Generates a full playthrough of rounds (6 by default, matching the other
 * games), walking the classic easy-first ladder `BASE_LADDER` shifted by the
 * profile's adaptive band shift: −1 eases every round one band down (clamped),
 * +1 steps one band up. Shift 0 serves the documented easy-first classic
 * ladder `[1,1,2,2,3,3]` — two band-1 rounds (ABAB, end gap), two band-2
 * rounds (any type, end gap), then two band-3 rounds (any type, any gap) —
 * matching the shape of every other band-based mini-game. The shift is chosen
 * by the caller once per playthrough and never changes mid-game.
 *
 * `rng` should return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible. A degenerate request never throws: `roundCount` is
 * truncated (an unsatisfiable count falls back to the default 6) and `shift`
 * is clamped to −1..1 before the ladder is served.
 */
export function generatePlaythrough(
  roundCount: number = DEFAULT_ROUND_COUNT,
  shift: BandShift = 0,
  rng: Rng = Math.random,
): PatternRound[] {
  const count = normalizeRoundCount(roundCount);
  const ladder = shiftLadder(BASE_LADDER, normalizeShift(shift));
  const safeRng = sanitizeRng(rng);
  return Array.from({ length: count }, (_, round) => generateRound(ladder[round] ?? 3, safeRng));
}

/** Returns the shape that fills the round's gap. */
export function getCorrectShape(round: PatternRound): ShapeType {
  return round.row[round.gapIndex];
}
