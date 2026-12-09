import { expect, test, type Page } from "@playwright/test";
import type { GamePoint } from "../fixtures/canvas";
import {
  collectErrors,
  goldSampleFraction,
  hubTiles,
  launchGame,
  openHub,
  seedWinsProfile,
  stickerCount,
  storedWins,
  waitForHubReady,
  waitForPlayableRound,
  waitForScene,
} from "../fixtures/game";
import { traceCurrentPath } from "../fixtures/trace";

/**
 * FR-3 / AC-7: mastery tiers survive the whole browser round-trip.
 *
 * Tier state arrives only through the real saved payload (`seedWinsProfile`
 * writes the same v2 shape the app itself persists), so what the journey
 * proves is the load-path derivation a returning child gets — not a fixture
 * the bridge was told about. Animal Trace is the session vehicle again: it
 * is the shortest whole game, three traced paths to a recorded win.
 *
 * The shelf and celebration treatments are wordless by design, so they are
 * asserted on their pixels: the gold frame ring around the shelf plaque
 * (radius 13 game px at the wide plaque's centre) and around the rescued
 * celebration sticker (radius 142 game px at the canvas centre). Fractions,
 * not single pixels — frames antialias and the hub settles over a second.
 */

/** Animal Trace: registry index, hub-scene key, and stored game id. */
const TRACE_INDEX = 1;
const TRACE_SCENE = "AnimalTrace";
const TRACE_GAME_ID = "animal-trace";

/** Canvas centre, where the completion celebration draws its sticker. */
const CELEBRATION_CENTRE: GamePoint = { x: 512, y: 384 };

/** Points on `radii` around `centre`, `count` angles per radius. */
function ringPoints(centre: GamePoint, radii: number[], count: number): GamePoint[] {
  const points: GamePoint[] = [];
  for (const radius of radii) {
    for (let step = 0; step < count; step += 1) {
      const angle = (step / count) * Math.PI * 2;
      points.push({
        x: centre.x + Math.cos(angle) * radius,
        y: centre.y + Math.sin(angle) * radius,
      });
    }
  }
  return points;
}

/**
 * The shelf plaque centre for Animal Trace's tile: the tile centre the
 * bridge publishes, dropped 44 game px to the plaque the shelf hangs at the
 * tile's bottom edge on the wide grid (spans tile-centre +33..+55).
 */
async function shelfCentre(page: Page): Promise<GamePoint> {
  const tile = (await hubTiles(page)).find((candidate) => candidate.id === String(TRACE_INDEX));
  if (!tile) throw new Error("Animal Trace's hub tile is not on screen");
  return { x: tile.x, y: tile.y + 44 };
}

/** Gold share on the celebration frame's ring, thick stroke sampled wide. */
async function celebrationGold(page: Page): Promise<number> {
  return goldSampleFraction(page, ringPoints(CELEBRATION_CENTRE, [134, 142, 150], 24));
}

/** Gold share on the shelf plaque's frame ring (2 px stroke, sampled ±1). */
async function shelfGold(page: Page): Promise<number> {
  return goldSampleFraction(page, ringPoints(await shelfCentre(page), [12, 13, 14], 16));
}

/** Gold share on tier 3's four side dots (centres at ±17, ±5.5 from plaque). */
async function tier3DotsGold(page: Page): Promise<number> {
  const centre = await shelfCentre(page);
  const points: GamePoint[] = [];
  for (const signX of [-1, 1]) {
    for (const signY of [-1, 1]) {
      const dot: GamePoint = { x: centre.x + signX * 17, y: centre.y + signY * 5.5 };
      for (const dx of [-1.5, 0, 1.5]) {
        for (const dy of [-1.5, 0, 1.5]) {
          points.push({ x: dot.x + dx, y: dot.y + dy });
        }
      }
    }
  }
  return goldSampleFraction(page, points);
}

test("a win that reaches five wins replays the tier-2 celebration gold-framed", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const errors = collectErrors(page);
  await seedWinsProfile(page, TRACE_GAME_ID, 4);
  await openHub(page);

  expect(await stickerCount(page), "the seeded sticker shelves on load").toBe(1);
  expect(await storedWins(page, TRACE_GAME_ID), "the seed the app booted with").toBe(4);

  await launchGame(page, TRACE_INDEX, TRACE_SCENE);
  for (let round = 0; round < 3; round += 1) {
    await waitForPlayableRound(page, round);
    await traceCurrentPath(page, round);
  }

  // The fifth win is recorded at completion, in the same step that draws the
  // tier-up celebration — so the ring is already up when the count lands.
  await expect
    .poll(() => storedWins(page, TRACE_GAME_ID), {
      message: "the crossing win should be recorded",
      timeout: 10_000,
    })
    .toBe(5);
  await expect
    .poll(() => celebrationGold(page), {
      message: "the tier-up celebration should draw its gold frame ring",
      timeout: 9_000,
    })
    .toBeGreaterThan(0.5);

  // Unaided return, and no second earn: a tier-up replay celebrates the tier,
  // it does not award the sticker again.
  await waitForScene(page, "Hub", 10_000);
  await waitForHubReady(page);
  expect(await stickerCount(page), "the replay earns no duplicate sticker").toBe(1);
  expect(await storedWins(page, TRACE_GAME_ID)).toBe(5);

  await expect
    .poll(() => shelfGold(page), {
      message: "the returned-to shelf should show the tier-2 gold frame",
      timeout: 10_000,
    })
    .toBeGreaterThan(0.35);

  expect(errors, "the tier-up journey should log no page or console errors").toEqual([]);
});

test("a profile already past fifteen wins shelves tier 3 silently on hub load", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const errors = collectErrors(page);
  await seedWinsProfile(page, TRACE_GAME_ID, 20);
  await openHub(page);

  expect(await stickerCount(page), "the seeded sticker shelves on load").toBe(1);
  expect(await storedWins(page, TRACE_GAME_ID), "loading must not record a win").toBe(20);

  // Tier 3 derives silently at launch: gold frame and side dots on the
  // plaque, and no celebration replayed over the hub.
  await expect
    .poll(() => shelfGold(page), {
      message: "the loaded shelf should show the tier-3 gold frame",
      timeout: 10_000,
    })
    .toBeGreaterThan(0.35);
  await expect
    .poll(() => tier3DotsGold(page), {
      message: "the loaded shelf should show tier 3's side dots",
      timeout: 10_000,
    })
    .toBeGreaterThan(0.12);
  expect(
    await celebrationGold(page),
    "a hub load must not replay a celebration at the canvas centre",
  ).toBeLessThan(0.25);
  expect(await storedWins(page, TRACE_GAME_ID), "no win was recorded by loading").toBe(20);

  expect(errors, "the silent-derivation journey should log no errors").toEqual([]);
});
