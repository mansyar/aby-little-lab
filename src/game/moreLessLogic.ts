import { BASE_LADDER, type BandShift, shiftLadder } from "./adaptiveLogic";
import { COUNT_ITEMS } from "./countLogic";
import { type Rng, shuffle } from "./random";

/** The comparison a round asks for: "which group has MORE?" or "...LESS?". */
export type ComparisonMode = "more" | "less";

/** Which of the round's two cards the child tapped. */
export type GroupSide = "left" | "right";

/** One group of objects: how many items it holds and which item texture. */
export interface MoreLessGroup {
  /** Number of items in the group (1..band max). */
  count: number;
  /** PreloadScene texture key of the repeated item. */
  texture: string;
}

/** A single More or Less round: a comparison and two distinct groups. */
export interface MoreLessRound {
  /** Whether the child must find the bigger ("more") or smaller ("less") group. */
  mode: ComparisonMode;
  /** Left group card. */
  left: MoreLessGroup;
  /** Right group card. */
  right: MoreLessGroup;
}

/**
 * The three progressive difficulty bands. Rounds 1-2 use band 1 (1-3),
 * rounds 3-4 band 2 (1-5), rounds 5-6 band 3 (1-10). Each round always
 * shows exactly two cards.
 */
export const ROUND_BANDS: readonly { max: number }[] = [{ max: 3 }, { max: 5 }, { max: 10 }];

/** Band ids in ladder order, for narrowing a clamped index without an assertion. */
const BAND_IDS = [1, 2, 3] as const;

/** Shift values in ascending order, for narrowing a clamped index without an assertion. */
const BAND_SHIFTS = [-1, 0, 1] as const;

/**
 * Narrows a band id to 1..3: truncates fractions, clamps the range, and maps
 * non-finite values to the gentlest band. Valid band ids pass through
 * unchanged, so generation never throws on a degenerate config.
 */
function normalizeBand(band: number): 1 | 2 | 3 {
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
 * Narrows a comparison mode to "more" | "less": only an exact "less" asks
 * for the smaller group; anything else (including the canonical "more")
 * falls back to "more" — today's draw for a "more" round under the same
 * seed — so an unsatisfiable mode constraint can never yield a round
 * without a determinable correct answer.
 */
function normalizeMode(mode: ComparisonMode): ComparisonMode {
  return mode === "less" ? "less" : "more";
}

/**
 * Wraps `rng` so generation survives a degenerate source: a compliant draw in
 * [0, 1) passes through untouched (seeded sequences are preserved exactly),
 * while a throwing, non-finite, or out-of-range draw collapses to a value
 * that keeps every shuffle index inside the band counts.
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
 * Builds one round for a band and mode at runtime: two distinct counts within
 * the band's range and two distinct item textures, composed fresh from the
 * band config and `COUNT_ITEMS` on every call — no finite pool of prebuilt
 * rounds. Distinct counts mean exactly one side satisfies the comparison
 * under `evaluateRound`, so every generated round is solvable.
 *
 * `rng` must return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible. Degenerate band/mode/rng values are normalized or
 * sanitized above rather than thrown.
 */
export function createRound(
  band: 1 | 2 | 3,
  mode: ComparisonMode,
  rng: Rng = Math.random,
): MoreLessRound {
  const config = ROUND_BANDS[normalizeBand(band) - 1];
  const safeRng = sanitizeRng(rng);
  const counts = shuffle(
    Array.from({ length: config.max }, (_, i) => i + 1),
    safeRng,
  ).slice(0, 2);
  const textures = shuffle([...COUNT_ITEMS], safeRng).slice(0, 2);
  return {
    mode: normalizeMode(mode),
    left: { count: counts[0], texture: textures[0] },
    right: { count: counts[1], texture: textures[1] },
  };
}

/**
 * Generates a playthrough of 6 rounds, easy-first. `shift` (-1 | 0 | 1, from
 * the child's recent performance — see adaptiveLogic) nudges the classic
 * [1,1,2,2,3,3] band ladder before rounds are built, clamped to bands 1..3.
 * The comparison modes are shuffled so every playthrough asks exactly 3
 * "more" and 3 "less" questions.
 *
 * `rng` must return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible. A degenerate shift or rng is normalized/sanitized
 * (see `normalizeShift`/`sanitizeRng`) instead of throwing.
 */
export function createPlaythrough(shift: BandShift = 0, rng: Rng = Math.random): MoreLessRound[] {
  const bands = shiftLadder(BASE_LADDER, normalizeShift(shift));
  const safeRng = sanitizeRng(rng);
  const modes = shuffle(
    ["more", "more", "more", "less", "less", "less"],
    safeRng,
  ) as ComparisonMode[];
  return bands.map((band, index) => createRound(band, modes[index], safeRng));
}

/** Returns whether the tapped side satisfies the round's comparison. */
export function evaluateRound(round: MoreLessRound, side: GroupSide): boolean {
  const group = round[side];
  const other = round[side === "left" ? "right" : "left"];
  return round.mode === "more" ? group.count > other.count : group.count < other.count;
}
