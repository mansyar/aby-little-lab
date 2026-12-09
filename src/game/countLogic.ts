import { BASE_LADDER, type BandShift, shiftLadder } from "./adaptiveLogic";
import { type Rng, shuffle } from "./random";

/**
 * Small, clearly countable item textures used to build counting groups.
 * All keys are registered in PreloadScene — zero new object assets.
 */
export const COUNT_ITEMS: readonly string[] = [
  "shape_star",
  "sm_ball",
  "food_apple",
  "food_fish",
  "food_carrot",
  "sm_sun",
  "sm_house",
  "sm_duck",
];

/**
 * The three progressive difficulty bands. Rounds 1-2 use band 1 (1-3),
 * rounds 3-4 band 2 (1-5), rounds 5-6 band 3 (1-10). `groupCount` is the
 * number of object groups shown in a round (3 for the gentle start, 4 after).
 */
export const ROUND_BANDS: readonly { max: number; groupCount: number }[] = [
  { max: 3, groupCount: 3 },
  { max: 5, groupCount: 4 },
  { max: 10, groupCount: 4 },
];

/** One group of objects: how many items it holds and which item texture. */
export interface CountGroup {
  /** Number of items in the group (1..band max). */
  count: number;
  /** PreloadScene texture key of the repeated item. */
  texture: string;
}

/** A single How Many? round: a target count and distinct object groups. */
export interface CountRound {
  /** The count the child must find. */
  target: number;
  /** 3 or 4 groups; counts all distinct; exactly one equals `target`. */
  groups: CountGroup[];
}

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
 * Wraps `rng` so generation survives a degenerate source: a compliant draw in
 * [0, 1) passes through untouched (seeded sequences are preserved exactly),
 * while a throwing, non-finite, or out-of-range draw collapses to a value
 * that keeps every shuffle index and target pick inside the band.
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
 * Resolves a round's target: an explicit in-band integer wins; anything else
 * (omitted, out of band, non-integer, non-finite) falls back to the seeded
 * draw this generator has always made — today's curated draw — so an
 * unsatisfiable target constraint can never yield an unsolvable round.
 */
function resolveTarget(max: number, target: number | undefined, rng: Rng): number {
  if (target !== undefined && Number.isInteger(target) && target >= 1 && target <= max) {
    return target;
  }
  return 1 + Math.floor(rng() * max);
}

/**
 * Builds one round for a band at runtime: a target count plus distinct
 * distractor counts and item textures, composed fresh from the band config
 * and `COUNT_ITEMS` on every call — no finite pool of prebuilt rounds.
 * An explicit in-band `target` bypasses the random pick (used by the
 * playthrough builder to avoid repeat targets); an unsatisfiable target
 * falls back to the seeded draw (see `resolveTarget`). Exactly one group
 * matches the target, so every generated round is solvable.
 *
 * `rng` must return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible. Degenerate band/target/rng values are normalized or
 * sanitized above rather than thrown.
 */
export function createRound(band: 1 | 2 | 3, target?: number, rng: Rng = Math.random): CountRound {
  const config = ROUND_BANDS[normalizeBand(band) - 1];
  const safeRng = sanitizeRng(rng);
  const chosen = resolveTarget(config.max, target, safeRng);
  // A band can never show more distinct counts than it has targets, nor more
  // groups than there are item textures; the shipped configs satisfy both.
  const groupCount = Math.min(config.groupCount, config.max, COUNT_ITEMS.length);
  const others = shuffle(
    Array.from({ length: config.max }, (_, i) => i + 1).filter((count) => count !== chosen),
    safeRng,
  ).slice(0, groupCount - 1);
  const counts = shuffle([chosen, ...others], safeRng);
  const textures = shuffle([...COUNT_ITEMS], safeRng).slice(0, groupCount);
  return {
    target: chosen,
    groups: counts.map((count, index) => ({ count, texture: textures[index] })),
  };
}

/**
 * Generates a playthrough of 6 rounds, easy-first. `shift` (-1 | 0 | 1, from
 * the child's recent performance — see adaptiveLogic) nudges the classic
 * [1,1,2,2,3,3] band ladder before rounds are drawn, clamped to bands 1..3.
 * The two rounds of each band get distinct targets whenever the band's target
 * pool allows; a shifted ladder can ask a band for more rounds than it has
 * targets (e.g. band 1 serves 4 rounds at shift -1 with a pool of 3), in
 * which case the per-band used set resets and reuse begins.
 *
 * `rng` must return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible. A degenerate shift or rng is normalized/sanitized
 * (see `normalizeShift`/`sanitizeRng`) instead of throwing.
 */
export function createPlaythrough(shift: BandShift = 0, rng: Rng = Math.random): CountRound[] {
  const ladder = shiftLadder(BASE_LADDER, normalizeShift(shift));
  const safeRng = sanitizeRng(rng);
  const usedTargets = new Map<1 | 2 | 3, number[]>();
  return ladder.map((band) => {
    const config = ROUND_BANDS[band - 1];
    const used = usedTargets.get(band) ?? [];
    const fullPool = Array.from({ length: config.max }, (_, i) => i + 1);
    const available = fullPool.filter((target) => !used.includes(target));
    // Reset the per-band used set when every target has been drawn: fall back
    // deterministically to the full band pool (today's curated draw) rather
    // than throwing or looping unboundedly for a fresh target.
    const pool = available.length > 0 ? available : fullPool;
    const nextUsed = available.length > 0 ? used : [];
    const target = shuffle(pool, safeRng)[0];
    usedTargets.set(band, [...nextUsed, target]);
    return createRound(band, target, safeRng);
  });
}

/** Returns whether the tapped group holds the round's target count. */
export function evaluateRound(round: CountRound, group: CountGroup): boolean {
  return group.count === round.target;
}
