import { describe, expect, it } from "vitest";

import {
  ALL_PAIRS,
  type AnimalFoodPair,
  advancePath,
  createPathProgress,
  generatePathPoints,
  isPathComplete,
  isRoundComplete,
  nextWaypointIndex,
  selectThreePairs,
  TRACE_TOLERANCE,
  tryAdvancePath,
  waypointsFor,
} from "../../game/animalTraceLogic";
import { animals, food } from "../../game/art";
import { shuffle } from "../../game/random";
import { mulberry32 } from "../helpers/randomHelper";

describe("selectThreePairs", () => {
  it("returns exactly 3 pairs", () => {
    const result = selectThreePairs();
    expect(result).toHaveLength(3);
  });

  it("returns pairs from the valid set of 8", () => {
    const result = selectThreePairs();
    for (const pair of result) {
      expect(ALL_PAIRS).toContainEqual(pair);
    }
  });

  it("pool floor: at least 8 pairs with distinct animals and foods", () => {
    expect(ALL_PAIRS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(ALL_PAIRS.map((pair) => pair.animal)).size).toBe(ALL_PAIRS.length);
    expect(new Set(ALL_PAIRS.map((pair) => pair.food)).size).toBe(ALL_PAIRS.length);
  });

  it("expanded pool includes elephant->peanut, pig->apple, bear->honey and mouse->cheese", () => {
    expect(ALL_PAIRS).toHaveLength(8);
    expect(ALL_PAIRS).toContainEqual({ animal: "elephant", food: "peanut" });
    expect(ALL_PAIRS).toContainEqual({ animal: "pig", food: "apple" });
    expect(ALL_PAIRS).toContainEqual({ animal: "bear", food: "honey" });
    expect(ALL_PAIRS).toContainEqual({ animal: "mouse", food: "cheese" });
  });

  it("returns no duplicate pairs", () => {
    const result = selectThreePairs();
    const unique = new Set(result.map((p) => `${p.animal}-${p.food}`));
    expect(unique.size).toBe(3);
  });
});

describe("shuffle", () => {
  it("returns an array with the same elements", () => {
    const input: AnimalFoodPair[] = [...ALL_PAIRS];
    const result = shuffle(input);
    const sortByAnimal = (a: AnimalFoodPair, b: AnimalFoodPair) => a.animal.localeCompare(b.animal);
    expect(result.sort(sortByAnimal)).toEqual(input.sort(sortByAnimal));
  });

  it("returns a new array (does not mutate input)", () => {
    const input: AnimalFoodPair[] = [...ALL_PAIRS];
    const inputCopy = [...input];
    shuffle(input);
    expect(input).toEqual(inputCopy);
  });

  it("returns the same length array", () => {
    const input: AnimalFoodPair[] = [...ALL_PAIRS];
    const result = shuffle(input);
    expect(result).toHaveLength(input.length);
  });

  it("produces independent results when called twice with different random values", () => {
    const input: AnimalFoodPair[] = [...ALL_PAIRS];

    // An 8-element pool takes 7 Fisher-Yates draws per call, so two calls need
    // 14 draws. The script cycles instead of running dry: an under-scripted rng
    // would return `undefined`, write it into the result, and let a mere
    // inequality assertion pass on corrupted output.
    let draw = 0;
    const draws = [0.5, 0.2, 0.8, 0.1];
    const rng = () => draws[draw++ % draws.length];
    const result1 = shuffle(input, rng);
    const result2 = shuffle(input, rng);

    // Concrete permutations re-derived from the cycled draws above.
    expect(result1.map((pair) => pair.animal)).toEqual([
      "dog",
      "bear",
      "pig",
      "cat",
      "monkey",
      "mouse",
      "rabbit",
      "elephant",
    ]);
    expect(result2.map((pair) => pair.animal)).toEqual([
      "cat",
      "bear",
      "pig",
      "mouse",
      "elephant",
      "rabbit",
      "dog",
      "monkey",
    ]);
    expect(result1).not.toEqual(result2);
  });
});

describe("createPathProgress", () => {
  it("creates progress starting at point 0", () => {
    const progress = createPathProgress(5);
    expect(progress.currentPoint).toBe(0);
  });

  it("creates progress with correct total points", () => {
    const progress = createPathProgress(5);
    expect(progress.totalPoints).toBe(5);
  });
});

describe("advancePath", () => {
  it("advances to the next point", () => {
    const progress = createPathProgress(5);
    const advanced = advancePath(progress);
    expect(advanced.currentPoint).toBe(1);
  });

  it("does not advance past the last point", () => {
    const progress = { currentPoint: 4, totalPoints: 5 };
    const advanced = advancePath(progress);
    expect(advanced.currentPoint).toBe(4);
  });

  it("returns a new object (does not mutate input)", () => {
    const progress = createPathProgress(5);
    const advanced = advancePath(progress);
    expect(advanced).not.toBe(progress);
    expect(progress.currentPoint).toBe(0);
  });
});

describe("isPathComplete", () => {
  it("returns false when not at the last point", () => {
    const progress = createPathProgress(5);
    expect(isPathComplete(progress)).toBe(false);
  });

  it("returns true when at the last point", () => {
    const progress = { currentPoint: 4, totalPoints: 5 };
    expect(isPathComplete(progress)).toBe(true);
  });
});

describe("nextWaypointIndex", () => {
  it("points at the first unvisited waypoint on a fresh path", () => {
    expect(nextWaypointIndex(createPathProgress(4))).toBe(1);
  });

  it("points one past the current waypoint mid-path", () => {
    expect(nextWaypointIndex({ currentPoint: 2, totalPoints: 4 })).toBe(3);
  });

  it("returns null once the final waypoint is reached", () => {
    expect(nextWaypointIndex({ currentPoint: 3, totalPoints: 4 })).toBeNull();
  });

  it("returns null for a single-point path", () => {
    expect(nextWaypointIndex(createPathProgress(1))).toBeNull();
  });
});

describe("tryAdvancePath tap-next-ring progression", () => {
  // Straight-line waypoints 100px apart — farther apart than the 60px tolerance,
  // so visited / next / future rings are unambiguous tap targets.
  const points = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 200, y: 0 },
    { x: 300, y: 0 },
  ];

  it("shares the generous 60px tolerance with pointer tracing", () => {
    expect(TRACE_TOLERANCE).toBe(60);
  });

  it("a tap on the next ring advances exactly one waypoint", () => {
    const progress = createPathProgress(4);
    const advanced = tryAdvancePath(progress, points, 100, 0);
    expect(advanced.currentPoint).toBe(1);
    expect(advanced).not.toBe(progress);
    expect(progress.currentPoint).toBe(0);
  });

  it("a tap within tolerance of the next ring also advances", () => {
    const advanced = tryAdvancePath(createPathProgress(4), points, 60, 0);
    expect(advanced.currentPoint).toBe(1);
  });

  it("a tap exactly at the tolerance boundary advances, one pixel beyond does not", () => {
    const progress = createPathProgress(4);
    expect(tryAdvancePath(progress, points, 100 - TRACE_TOLERANCE, 0).currentPoint).toBe(1);
    const beyond = tryAdvancePath(progress, points, 100 - TRACE_TOLERANCE - 1, 0);
    expect(beyond).toBe(progress);
    expect(beyond.currentPoint).toBe(0);
  });

  it("an off-ring tap is ignored with no progression change", () => {
    const progress = createPathProgress(4);
    const result = tryAdvancePath(progress, points, 500, 384);
    expect(result).toBe(progress);
    expect(result.currentPoint).toBe(0);
  });

  it("a tap on a visited ring is ignored", () => {
    const progress = { currentPoint: 1, totalPoints: 4 };
    expect(tryAdvancePath(progress, points, 100, 0)).toBe(progress);
  });

  it("a tap on a future ring beyond the next is ignored", () => {
    const progress = { currentPoint: 1, totalPoints: 4 };
    expect(tryAdvancePath(progress, points, 300, 0)).toBe(progress);
  });

  it("honours a caller-supplied narrower tolerance", () => {
    const progress = createPathProgress(4);
    expect(tryAdvancePath(progress, points, 60, 0, 10)).toBe(progress);
    expect(tryAdvancePath(progress, points, 100, 0, 10).currentPoint).toBe(1);
  });

  it("tap-fed progression completes the path exactly like pointer approach", () => {
    // Tap-fed: one tap centred on each successive ring.
    let tapped = createPathProgress(4);
    for (let i = 1; i < points.length; i++) {
      tapped = tryAdvancePath(tapped, points, points[i].x, points[i].y);
    }
    expect(isPathComplete(tapped)).toBe(true);

    // Pointer-fed: the finger enters tolerance just before each ring centre.
    let traced = createPathProgress(4);
    for (let i = 1; i < points.length; i++) {
      traced = tryAdvancePath(traced, points, points[i].x - 40, points[i].y);
    }
    expect(traced).toEqual(tapped);

    // And both land where plain advancePath stepping lands.
    let stepped = createPathProgress(4);
    for (let i = 1; i < points.length; i++) {
      stepped = advancePath(stepped);
    }
    expect(stepped).toEqual(tapped);
  });

  it("interleaved off-ring taps do not disturb a tap-fed completion", () => {
    let progress = createPathProgress(4);
    progress = tryAdvancePath(progress, points, 500, 384);
    progress = tryAdvancePath(progress, points, 100, 0);
    progress = tryAdvancePath(progress, points, 300, 0);
    progress = tryAdvancePath(progress, points, 200, 0);
    progress = tryAdvancePath(progress, points, 300, 0);
    expect(progress.currentPoint).toBe(3);
    expect(isPathComplete(progress)).toBe(true);
  });

  it("does not advance past the final waypoint on further taps", () => {
    const complete = { currentPoint: 3, totalPoints: 4 };
    expect(tryAdvancePath(complete, points, 300, 0)).toBe(complete);
  });
});

describe("isRoundComplete", () => {
  it("returns false when fewer than 3 paths completed", () => {
    expect(isRoundComplete(0)).toBe(false);
    expect(isRoundComplete(1)).toBe(false);
    expect(isRoundComplete(2)).toBe(false);
  });

  it("returns true when 3 paths completed", () => {
    expect(isRoundComplete(3)).toBe(true);
  });
});

describe("generatePathPoints", () => {
  it("returns the requested number of points", () => {
    const points = generatePathPoints(200, 384, 824, 384, 6);
    expect(points).toHaveLength(6);
  });

  it("first point is at the start position", () => {
    const points = generatePathPoints(200, 384, 824, 384, 6);
    expect(points[0].x).toBe(200);
    expect(points[0].y).toBe(384);
  });

  it("last point is at the end position", () => {
    const points = generatePathPoints(200, 384, 824, 384, 6);
    expect(points[5].x).toBe(824);
    expect(points[5].y).toBe(384);
  });

  it("points are evenly spaced in x", () => {
    const points = generatePathPoints(200, 384, 824, 384, 6);
    const xStep = (824 - 200) / 5;
    for (let i = 0; i < points.length; i++) {
      expect(points[i].x).toBeCloseTo(200 + xStep * i);
    }
  });

  it("intermediate points have a gentle curve (y varies from base line)", () => {
    const points = generatePathPoints(200, 384, 824, 384, 6);
    // Curve is randomized but always deviates from the base line at midpoints
    expect(points[2].y).not.toBe(384);
    expect(points[3].y).not.toBe(384);
  });

  it("produces different curves on successive calls (randomized)", () => {
    // Each call consumes exactly 4 draws (arch amplitude, arch direction,
    // S-curve amplitude, S-curve direction), so two calls need 8. The explicit
    // budget means an under-scripted rng surfaces as a non-finite coordinate
    // instead of silently passing on `undefined`-derived `NaN`s.
    let draw = 0;
    const draws = [0.5, 0.2, 0.8, 0.9, 0.3, 0.6, 0.1, 0.7];
    const rng = () => draws[draw++];
    const result1 = generatePathPoints(200, 384, 824, 384, 6, rng);
    const result2 = generatePathPoints(200, 384, 824, 384, 6, rng);
    expect(draw).toBe(8);

    expect(Number.isFinite(result1[1].y)).toBe(true);
    expect(Number.isFinite(result2[1].y)).toBe(true);

    // At least one intermediate point should differ between the two curves
    const midDiffer = result1.slice(1, -1).some((p, i) => p.y !== result2[i + 1].y);
    expect(midDiffer).toBe(true);
  });

  it("produces different curves at other waypoint counts too", () => {
    let draw = 0;
    const draws = [0.4, 0.7, 0.2, 0.3, 0.9, 0.1, 0.6, 0.4];
    const rng = () => draws[draw++];
    const result1 = generatePathPoints(200, 384, 824, 384, 8, rng);
    const result2 = generatePathPoints(200, 384, 824, 384, 8, rng);
    expect(draw).toBe(8);

    expect(Number.isFinite(result1[1].y)).toBe(true);
    expect(Number.isFinite(result2[1].y)).toBe(true);

    const midDiffer = result1.slice(1, -1).some((p, i) => p.y !== result2[i + 1].y);
    expect(midDiffer).toBe(true);
  });

  it("is deterministic under a seeded rng (AC-3)", () => {
    expect(generatePathPoints(200, 384, 824, 384, 6, mulberry32(1234))).toEqual(
      generatePathPoints(200, 384, 824, 384, 6, mulberry32(1234)),
    );
  });
});

describe("waypointsFor", () => {
  it("classic band traces 6 waypoints per path", () => {
    expect(waypointsFor(0)).toBe(6);
  });

  it("easy band shortens the trace to 4 waypoints", () => {
    expect(waypointsFor(-1)).toBe(4);
  });

  it("hard band lengthens the trace to 8 waypoints", () => {
    expect(waypointsFor(1)).toBe(8);
  });

  it("band-shifted waypoint counts differ observably from classic", () => {
    expect(new Set([waypointsFor(-1), waypointsFor(0), waypointsFor(1)]).size).toBe(3);
  });

  it("every band's path keeps endpoints pinned and completes after all waypoints", () => {
    for (const waypoints of [4, 6, 8]) {
      const points = generatePathPoints(200, 384, 824, 384, waypoints);
      expect(points).toHaveLength(waypoints);
      const xStep = (824 - 200) / (waypoints - 1);
      points.forEach((p, i) => {
        expect(p.x).toBeCloseTo(200 + xStep * i);
      });
      expect(points[0]).toEqual({ x: 200, y: 384 });
      expect(points[waypoints - 1]).toEqual({ x: 824, y: 384 });

      let progress = createPathProgress(waypoints);
      expect(isPathComplete(progress)).toBe(false);
      for (let i = 1; i < waypoints; i++) {
        progress = advancePath(progress);
      }
      expect(progress.currentPoint).toBe(waypoints - 1);
      expect(isPathComplete(progress)).toBe(true);
    }
  });
});

describe("every pair in the pool", () => {
  it("has animal and food textures registered in the groups the scene preloads", () => {
    const animalKeys = new Set(animals.assets.map((asset) => asset.key));
    const foodKeys = new Set(food.assets.map((asset) => asset.key));
    for (const pair of ALL_PAIRS) {
      expect(animalKeys.has(`animal_${pair.animal}`)).toBe(true);
      expect(foodKeys.has(`food_${pair.food}`)).toBe(true);
    }
  });

  it("completes a generated trace path at every band", () => {
    // Paths are generated per round (not authored per pair), so this pins the
    // contract the scene relies on: whichever pair is dealt, the generated
    // waypoints form a completable trace with pinned endpoints.
    const shifts = [-1, 0, 1] as const;
    for (const pair of ALL_PAIRS) {
      for (const shift of shifts) {
        const count = waypointsFor(shift);
        const points = generatePathPoints(200, 384, 824, 384, count, mulberry32(42));
        expect(points).toHaveLength(count);
        expect(points[0]).toEqual({ x: 200, y: 384 });
        expect(points[count - 1]).toEqual({ x: 824, y: 384 });
        for (const point of points) {
          expect(Number.isFinite(point.x)).toBe(true);
          expect(Number.isFinite(point.y)).toBe(true);
        }
        let progress = createPathProgress(count);
        for (let i = 1; i < points.length; i++) {
          progress = tryAdvancePath(progress, points, points[i].x, points[i].y);
        }
        expect(isPathComplete(progress)).toBe(true);
        void pair;
      }
    }
  });
});
