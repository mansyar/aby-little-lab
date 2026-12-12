import { expect, test } from "@playwright/test";
import {
  collectErrors,
  launchGame,
  openHub,
  roundGeometry,
  roundIndex,
  seedVoicedEngine,
  tapTarget,
  waitForPlayableRound,
  waitForRoundIndex,
} from "../fixtures/game";
import { tapCurrentPathByRings } from "../fixtures/trace";

/**
 * Tap-only journeys (AC-3 / AC-4): a round completed with no drag at all.
 *
 * Every gesture below is `tapTarget`/`tapCanvas` — a press and release at one
 * point, with no pointer movement between them — so a pass can only have come
 * through the tap-select/tap-place and tap-next-ring inputs, never through a
 * drag or a sustained trace that happens to end where a tap would.
 */

test("Shape Sorter completes a round by tapping alone", async ({ page }) => {
  test.setTimeout(180_000);

  const errors = collectErrors(page);
  await seedVoicedEngine(page);
  await openHub(page);
  await launchGame(page, 0, "ShapeSorter");
  expect(await roundIndex(page)).toBe(0);

  const opening = await waitForPlayableRound(page, 0);
  expect(opening.targets.length, "the round should place more than one shape").toBeGreaterThan(1);
  expect(
    new Set(opening.targets.map((target) => target.id)).size,
    "ids pair pieces with slots, so they must be unique within a round",
  ).toBe(opening.targets.length);

  const placed = new Set<string>();
  while (placed.size < opening.targets.length) {
    // Re-read before every pair: a placed shape reports its slot position,
    // and the next tap must aim at the piece where it still sits in the tray.
    const live = await roundGeometry(page);
    const target = live?.targets.find((candidate) => !placed.has(candidate.id));
    const slot = live?.slots?.find((candidate) => candidate.id === target?.id);
    if (!target || !slot) {
      throw new Error(`round 0 lost the pair for ${placed.size} placed shape(s)`);
    }

    // Tap-select, then tap-place: two stationary presses, no drag between.
    await tapTarget(page, target);
    await tapTarget(page, slot);
    placed.add(target.id);
  }

  await waitForRoundIndex(page, 1);
  expect(errors, "tapping one round through should log no page or console errors").toEqual([]);
});

test("Animal Trace completes its paths by tapping the next ring alone", async ({ page }) => {
  test.setTimeout(180_000);

  const errors = collectErrors(page);
  await seedVoicedEngine(page);
  await openHub(page);
  await launchGame(page, 1, "AnimalTrace");
  expect(await roundIndex(page)).toBe(0);

  for (let round = 0; round < 3; round += 1) {
    await waitForPlayableRound(page, round);
    await tapCurrentPathByRings(page, round);
    await waitForRoundIndex(page, round + 1);
  }

  expect(errors, "tapping three paths through should log no page or console errors").toEqual([]);
});
