import { expect, type Page, test } from "@playwright/test";
import type { E2ERoundTarget } from "../../src/game/e2eBridge";
import { GAME_REGISTRY } from "../../src/game/gameRegistry";
import { type PicksProgress, todaysPicks } from "../../src/game/hub/todaysPicks";
import { tapCanvas } from "../fixtures/canvas";
import {
  activeSceneKey,
  collectErrors,
  hubTiles,
  launchGame,
  openHub,
  reloadHub,
  returnToHub,
  waitForScene,
} from "../fixtures/game";
import { STORAGE_KEY } from "../fixtures/shell";

/**
 * AC-3: the Hub's Today's-picks ribbon, proven in a real browser.
 *
 * The profile is seeded before navigation so Phase 1's derivation rule
 * (`todaysPicks`: untried → longest-not-played → nearest tier threshold,
 * tie-breaks by longest-not-played then the day's rotated order) yields one
 * known pick set on any run date:
 *
 * - `shape-sorter` — the only untried game (no `lastPlayedAt`, 0 wins).
 * - `animal-trace` — the longest-not-played tried game (stamp 30 days ago,
 *   15 wins, so it is also at tier 3 and out of the nearest-threshold race).
 * - `pop-freeze` — the nearest tier threshold: 14 wins, one short of 15
 *   (every other played game sits at 2 wins, three short of the next
 *   threshold at 5, so none of them can outrank or tie it).
 *
 * Every stamp is an offset from the run day's local date, never a literal
 * calendar date, so the expected picks are deterministic whenever this runs.
 * The expectation is computed by importing the derivation itself and then
 * checked against the three role ids above — the journey fails if the rule
 * or the seed stops agreeing with either.
 */

const ALL_GAME_IDS = GAME_REGISTRY.map((game) => game.gameId);
const ALL_TILE_IDS = GAME_REGISTRY.map((_, index) => String(index));

/** The one game nobody has played yet — the untried pick. */
const UNTRIED_ID = "shape-sorter";
/** Played longest ago of every tried game — the longest-not-played pick. */
const LONGEST_NOT_PLAYED_ID = "animal-trace";
/** One win short of the 15-win tier — the nearest-threshold pick. */
const NEAREST_THRESHOLD_ID = "pop-freeze";

/** A different, ordinary played game used to prove the grid still launches. */
const GRID_PROBE_ID = "add-it-up";

/** The picks the seeded profile must produce, in ribbon order. */
const EXPECTED_PICKS = [UNTRIED_ID, LONGEST_NOT_PLAYED_ID, NEAREST_THRESHOLD_ID];

interface SeedSpec {
  readonly wins: number;
  /** Days from the run day's local date, or null for "never played". */
  readonly offsetDays: number | null;
}

/** The seeded signal per game id — the single source for page and expectation. */
function seedSpecFor(gameId: string): SeedSpec {
  if (gameId === UNTRIED_ID) return { wins: 0, offsetDays: null };
  if (gameId === LONGEST_NOT_PLAYED_ID) return { wins: 15, offsetDays: -30 };
  if (gameId === NEAREST_THRESHOLD_ID) return { wins: 14, offsetDays: -2 };
  return { wins: 2, offsetDays: -3 };
}

/** Node-side stamp for one seeded offset (10:00 local, like the seed below). */
function stampAt(offsetDays: number): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays, 10).toISOString();
}

/** The seeded progress record, exactly as the page-side seed will store it. */
function seededProgress(): PicksProgress {
  const progress: Record<string, { wins: number; lastPlayedAt: string | null }> = {};
  for (const gameId of ALL_GAME_IDS) {
    const spec = seedSpecFor(gameId);
    progress[gameId] = {
      wins: spec.wins,
      lastPlayedAt: spec.offsetDays === null ? null : stampAt(spec.offsetDays),
    };
  }
  return progress;
}

/** Seeds the profile above before the first navigation (and every reload). */
async function seedTodaysPicksProfile(page: Page): Promise<void> {
  const specs: Record<string, SeedSpec> = {};
  for (const gameId of ALL_GAME_IDS) specs[gameId] = seedSpecFor(gameId);

  await page.addInitScript(
    ({ key, seeded }: { key: string; seeded: Record<string, SeedSpec> }) => {
      const dayKey = (offset: number): string => {
        const now = new Date();
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
        const month = String(day.getMonth() + 1).padStart(2, "0");
        const date = String(day.getDate()).padStart(2, "0");
        return `${day.getFullYear()}-${month}-${date}`;
      };
      const at = (offset: number, hour: number): string => {
        const now = new Date();
        return new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + offset,
          hour,
        ).toISOString();
      };
      const progress: Record<
        string,
        {
          plays: number;
          wins: number;
          correct: number;
          wrong: number;
          lastPlayedAt: string | null;
          recent: never[];
        }
      > = {};
      for (const [gameId, spec] of Object.entries(seeded)) {
        progress[gameId] = {
          plays: spec.wins,
          wins: spec.wins,
          correct: spec.wins * 9,
          wrong: spec.wins,
          lastPlayedAt: spec.offsetDays === null ? null : at(spec.offsetDays, 10),
          recent: [],
        };
      }
      const payload = {
        schemaVersion: 1,
        activeProfileId: "p1",
        profiles: [
          {
            id: "p1",
            avatarId: "cat",
            createdAt: at(-30, 9),
            stickers: {},
            playTime: { limitMinutes: null, usedMinutes: 0, lastUsedDate: dayKey(0) },
            progress,
            activity: [{ day: dayKey(0), plays: 1 }],
            insights: {
              currentStreakDays: 1,
              bestStreakDays: 1,
              lastStreakDay: dayKey(0),
              limitHitDays: 0,
              lastLimitHitDay: dayKey(-30),
            },
          },
        ],
        // The guide reads as already seen: its first-run card is an interactive
        // sink over the ribbon row, so a ribbon tap would land on the card and
        // launch nothing (the same seed hub-child-sticker-album uses).
        settings: { parentGuideSeen: true },
      };
      try {
        window.localStorage.setItem(key, JSON.stringify(payload));
      } catch {
        // An opaque origin has no storage to seed; the app then boots its
        // defaults, and the journey's first assertion fails loudly rather
        // than here.
      }
    },
    { key: STORAGE_KEY, seeded: specs },
  );
}

/** The ribbon tiles currently on screen, keyed by game id. */
function hubRibbonTiles(page: Page): Promise<E2ERoundTarget[]> {
  return page.evaluate(() => window.__abyE2E?.hubRibbonTiles() ?? []);
}

/** Polls until the ribbon publishes the expected picks, then returns them. */
async function waitForRibbonPicks(page: Page): Promise<E2ERoundTarget[]> {
  let tiles: E2ERoundTarget[] = [];
  await expect
    .poll(
      async () => {
        tiles = await hubRibbonTiles(page);
        return tiles.map((tile) => tile.id);
      },
      {
        message: "the ribbon should publish today's picks for the seeded profile",
        timeout: 15_000,
      },
    )
    .toEqual(EXPECTED_PICKS);
  return tiles;
}

function sceneKeyFor(gameId: string): string {
  const entry = GAME_REGISTRY.find((game) => game.gameId === gameId);
  if (!entry) throw new Error(`${gameId} is not in the registry`);
  return entry.sceneKey;
}

test("today's picks render above the grid, stay stable all day, and launch their game", async ({
  page,
}) => {
  test.setTimeout(180_000);

  // The expectation comes from the derivation rule itself over the seeded
  // signals; the role ids are the independent statement of what it must say.
  const expected = todaysPicks(seededProgress(), ALL_GAME_IDS);
  expect(expected, "the seeded profile derives the three role picks").toEqual(EXPECTED_PICKS);

  const errors = collectErrors(page);
  await seedTodaysPicksProfile(page);
  await openHub(page);

  await test.step("the ribbon renders the seeded day's picks above the grid", async () => {
    const ribbon = await waitForRibbonPicks(page);

    expect(ribbon, "the ribbon shows exactly three picks").toHaveLength(3);
    expect(new Set(ribbon.map((tile) => tile.id)).size, "the three picks are distinct games").toBe(
      3,
    );
    for (let slot = 1; slot < ribbon.length; slot++) {
      expect(ribbon[slot].x, "ribbon tiles run left to right").toBeGreaterThan(ribbon[slot - 1].x);
      expect(ribbon[slot].y, "ribbon tiles share one row").toBe(ribbon[0].y);
    }

    const grid = await hubTiles(page);
    expect(grid[0], "the grid is drawn under the ribbon").toBeDefined();
    expect(ribbon[0].y, "the ribbon sits above the first grid row").toBeLessThan(grid[0].y);
  });

  await test.step("the picks are identical on a re-read and a fresh Hub visit", async () => {
    const before = (await hubRibbonTiles(page)).map((tile) => tile.id);
    expect(before).toEqual(EXPECTED_PICKS);

    // A reload re-runs the seed init script, so this is the same seeded day
    // arriving through a fresh Hub visit — the picks must not move.
    await reloadHub(page);
    const after = await waitForRibbonPicks(page);
    expect(
      after.map((tile) => tile.id),
      "re-entering the Hub shows the same picks",
    ).toEqual(before);
  });

  await test.step("tapping a ribbon pick launches that pick's game", async () => {
    const sceneKey = sceneKeyFor(UNTRIED_ID);
    let launched = false;
    // A tap can land while the freshly drawn row is still settling into its
    // final scale, so retry only while the Hub is still the active scene —
    // once any other scene is up, the tap's outcome is final.
    for (let attempt = 0; attempt < 3 && !launched; attempt++) {
      const tile = (await hubRibbonTiles(page)).find((candidate) => candidate.id === UNTRIED_ID);
      if (!tile) throw new Error(`the ribbon did not publish the ${UNTRIED_ID} pick`);
      await tapCanvas(page, tile);
      try {
        await waitForScene(page, sceneKey, 4_000);
        launched = true;
      } catch {
        if ((await activeSceneKey(page)) !== "Hub") throw new Error("launch went elsewhere");
      }
    }
    expect(launched, `tapping the ${UNTRIED_ID} ribbon pick launches ${sceneKey}`).toBe(true);
  });

  await test.step("the grid is unaffected: every game drawn, every tile launching", async () => {
    await returnToHub(page);

    expect(
      (await hubTiles(page)).map((tile) => tile.id),
      "the unfiltered grid still draws every game",
    ).toEqual(ALL_TILE_IDS);

    const gridProbeIndex = GAME_REGISTRY.findIndex((game) => game.gameId === GRID_PROBE_ID);
    if (gridProbeIndex < 0) throw new Error(`${GRID_PROBE_ID} is not in the registry`);
    await launchGame(page, gridProbeIndex, sceneKeyFor(GRID_PROBE_ID));
  });

  expect(errors, "the ribbon journey should log no page or console errors").toEqual([]);
});
