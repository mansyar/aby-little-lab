import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { moveCanvas, pressCanvas, releasePointer, tapCanvas } from "./canvas";
import { roundGeometry, waitForPlayableRound } from "./game";

/**
 * Traces one Animal Trace path as a single continuous gesture.
 *
 * The bridge publishes only the waypoints still ahead, in order, and the tail
 * shrinks as the trail advances — so the gesture is re-aimed after every move
 * instead of replaying a path remembered from the start.
 */
export async function traceCurrentPath(page: Page, round: number): Promise<void> {
  const opening = await waitForPlayableRound(page, round);

  // One press for the whole trail: the trace is a gesture, not a series of
  // taps, and releasing mid-path would be a different input.
  await pressCanvas(page, opening.targets[0]);

  let lastLength = Number.POSITIVE_INFINITY;
  for (;;) {
    const live = await roundGeometry(page);
    const next = live?.targets[0];
    if (!next) break;
    expect(live?.targets.length, "the tail shrinks on every accepted waypoint").toBeLessThan(
      lastLength,
    );
    lastLength = live?.targets.length ?? 0;
    await moveCanvas(page, next);
  }

  await releasePointer(page);
}

/**
 * Advances one Animal Trace path by tapping each next ring in turn.
 *
 * The tap counterpart of `traceCurrentPath`: every gesture is a press and
 * release at one ring's centre with no pointer movement between, and the
 * bridge tail is re-read after each tap. The tail must shrink on every tap —
 * a tap that advances nothing fails here instead of looping — and it is empty
 * only when the path has completed, which is what makes the following
 * round-index wait meaningful.
 */
export async function tapCurrentPathByRings(page: Page, round: number): Promise<void> {
  const opening = await waitForPlayableRound(page, round);
  expect(opening.targets.length, "the path should have rings ahead of the animal").toBeGreaterThan(
    0,
  );

  let lastLength = Number.POSITIVE_INFINITY;
  for (;;) {
    const live = await roundGeometry(page);
    const next = live?.targets[0];
    if (!next) break;
    expect(live?.targets.length, "each tapped ring advances the trail by one").toBeLessThan(
      lastLength,
    );
    lastLength = live?.targets.length ?? 0;
    await tapCanvas(page, next);
  }
}
