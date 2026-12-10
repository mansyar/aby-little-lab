import type { BandShift } from "./adaptiveLogic";

import { type Rng, shuffle } from "./random";

/** The eight animal types used in the Animal Trace game. */
export type AnimalType =
  | "monkey"
  | "rabbit"
  | "cat"
  | "dog"
  | "elephant"
  | "pig"
  | "bear"
  | "mouse";

/** The eight food types matching each animal. */
export type FoodType =
  | "banana"
  | "carrot"
  | "fish"
  | "bone"
  | "peanut"
  | "apple"
  | "honey"
  | "cheese";

/** A paired animal and its corresponding food. */
export interface AnimalFoodPair {
  animal: AnimalType;
  food: FoodType;
}

/** All eight animal-food pairs, in canonical order. */
export const ALL_PAIRS: readonly AnimalFoodPair[] = [
  { animal: "monkey", food: "banana" },
  { animal: "rabbit", food: "carrot" },
  { animal: "cat", food: "fish" },
  { animal: "dog", food: "bone" },
  { animal: "elephant", food: "peanut" },
  { animal: "pig", food: "apple" },
  { animal: "bear", food: "honey" },
  { animal: "mouse", food: "cheese" },
];

/**
 * Randomly selects 3 of the 8 animal-food pairs for a round.
 *
 * `rng` must return a number in [0, 1); tests pass a seeded generator so a
 * draw is reproducible.
 */
export function selectThreePairs(rng: Rng = Math.random): AnimalFoodPair[] {
  return shuffle(ALL_PAIRS, rng).slice(0, 3);
}

/** Tracks progress along a path with discrete waypoints. */
export interface PathProgress {
  currentPoint: number;
  totalPoints: number;
}

/** Creates a new PathProgress starting at point 0. */
export function createPathProgress(totalPoints: number): PathProgress {
  return { currentPoint: 0, totalPoints };
}

/** Advances the path progress to the next point. Does not advance past the last point. */
export function advancePath(progress: PathProgress): PathProgress {
  if (progress.currentPoint >= progress.totalPoints - 1) {
    return progress;
  }
  return { ...progress, currentPoint: progress.currentPoint + 1 };
}

/** Proximity tolerance (px) for reaching a waypoint — generous, per touch ergonomics.
 *
 *  Shared by held-pointer tracing and tap-on-ring input so both routes accept
 *  a waypoint with the same hit area.
 */
export const TRACE_TOLERANCE = 60;

/**
 * Index of the next unvisited waypoint, or null when the final waypoint has
 * been reached (there is no next ring left to trace or tap).
 */
export function nextWaypointIndex(progress: PathProgress): number | null {
  const next = progress.currentPoint + 1;
  return next < progress.totalPoints ? next : null;
}

/**
 * Shared waypoint-advance check behind both tracing and tapping.
 *
 * When (x, y) lies within `tolerance` of the next unvisited waypoint, returns
 * the progress advanced by one waypoint via {@link advancePath}. Otherwise —
 * an off-ring point, a visited ring, or a future ring beyond the next — the
 * input progress is returned unchanged (same reference), so the caller can
 * detect "no advance" without a mutation or penalty side effect.
 */
export function tryAdvancePath(
  progress: PathProgress,
  pathPoints: Array<{ x: number; y: number }>,
  x: number,
  y: number,
  tolerance: number = TRACE_TOLERANCE,
): PathProgress {
  const next = nextWaypointIndex(progress);
  if (next === null) return progress;
  const target = pathPoints[next];
  if (!target) return progress;
  if (Math.hypot(x - target.x, y - target.y) <= tolerance) {
    return advancePath(progress);
  }
  return progress;
}

/** Checks whether the animal has reached the final point of the path. */
export function isPathComplete(progress: PathProgress): boolean {
  return progress.currentPoint >= progress.totalPoints - 1;
}

/** Checks whether all 3 paths in the round have been completed. */
export function isRoundComplete(completedPaths: number): boolean {
  return completedPaths >= 3;
}

/** Waypoints per traced path: 4 (easy) / 6 (classic) / 8 (hard).
 *
 *  The classic value matches the shipped path constant, and the curve
 *  generator is waypoint-count agnostic, so every band produces a smooth,
 *  traceable path while keeping the endpoints fixed.
 */
export function waypointsFor(shift: BandShift = 0): number {
  if (shift < 0) return 4;
  if (shift > 0) return 8;
  return 6;
}

/** Generates evenly-spaced waypoints from start to end with a randomized gentle curve.
 *
 *  The curve is composed of two sine harmonics that both vanish at the
 *  endpoints (t=0 and t=1), so the animal and food positions are always
 *  preserved. The primary arch and optional S-curve components are
 *  randomized per call, giving each playthrough a visually distinct path
 *  while staying smooth and traceable for a toddler.
 *
 *  `rng` must return a number in [0, 1); tests pass a seeded generator so a
 *  draw is reproducible.
 */
export function generatePathPoints(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  numPoints: number,
  rng: Rng = Math.random,
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [];
  const archAmplitude = 40 + rng() * 50; // 40–90px hump
  const archDirection = rng() < 0.5 ? 1 : -1; // arch up or down
  const sAmplitude = rng() * 30; // 0–30px secondary wave
  const sDirection = rng() < 0.5 ? 1 : -1;

  for (let i = 0; i < numPoints; i++) {
    const t = i / (numPoints - 1);
    const x = startX + (endX - startX) * t;
    const baseY = startY + (endY - startY) * t;
    // sin(0) = 0 and sin(π) = 0 → endpoints preserved exactly
    const archY = Math.sin(t * Math.PI) * archAmplitude * archDirection;
    const sCurveY = Math.sin(t * Math.PI * 2) * sAmplitude * sDirection;
    points.push({ x, y: baseY + archY + sCurveY });
  }
  return points;
}
