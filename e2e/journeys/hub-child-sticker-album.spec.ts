import { expect, type Page, test } from "@playwright/test";
import { type ChildStickerAlbumProfile, deriveAlbumSlots } from "../../src/game/childStickerAlbum";
import { GAME_REGISTRY } from "../../src/game/gameRegistry";
import type { GameId, GameProgress, StickerData } from "../../src/types";
import { canvasBox, type GamePoint, tapCanvas, toPagePoint } from "../fixtures/canvas";
import {
  activeSceneKey,
  collectErrors,
  dismissHubToast,
  hubTiles,
  hubToast,
  openHub,
  returnToHub,
  stickerCount,
  waitForScene,
} from "../fixtures/game";
import { STORAGE_KEY } from "../fixtures/shell";

/**
 * AC-3: the child-facing sticker album, proven in a real browser.
 *
 * The profile is seeded before navigation through the real v2 payload, so
 * the album the child sees is the app's own derivation
 * (`deriveAlbumSlots`) over stored sticker flags and lifetime wins:
 *
 * - `shape-sorter` (slot 0) — earned, 1 win: tier 1, one star.
 * - `animal-trace` (slot 1) — earned, 5 wins: tier 2, two stars.
 * - `pop-freeze` (slot 2) — earned, 15 wins: tier 3, three stars.
 * - every other game — no sticker flag, 0 wins: an unearned silhouette.
 *
 * The album publishes no bridge surface, and its treatments are wordless by
 * design, so they are asserted on their pixels (the precedent set by
 * `mastery-tiers.spec.ts`): an earned sticker carries saturated colour
 * pixels, a silhouette's tinted-and-faded texture compresses every channel
 * spread far below that, and the dark-gold star row (`#b7791f`) under an
 * earned slot is warm where the paper backdrop is not. Slot centres are the
 * album's own layout arithmetic over the 1024x768 canvas: a 5x5 grid
 * centred on (512, 384) at 176x122 pitch, stars 54 px below each centre
 * (`src/components/ChildStickerAlbum.ts`).
 */

/** Centre of the 1024x768 game canvas, where the album grid is centred. */
const CENTRE: GamePoint = { x: 512, y: 384 };
/** Album grid pitch, mirroring `CHILD_ALBUM_COLUMN_PITCH` / `CHILD_ALBUM_ROW_PITCH`. */
const COLUMN_PITCH = 176;
const ROW_PITCH = 122;
/** Star-row offset below a slot centre, mirroring `CHILD_ALBUM_STAR_OFFSET_Y`. */
const STAR_OFFSET_Y = 54;
/** The top-left album tile's centre: inset 20 + half of its 96 px hit box. */
const ALBUM_TILE_CENTRE: GamePoint = { x: 68, y: 68 };

/** The seeded signal per game id: lifetime wins, and whether the sticker is earned. */
const SEED_WINS: Partial<Record<GameId, number>> = {
  "shape-sorter": 1,
  "animal-trace": 5,
  "pop-freeze": 15,
};

/** Earned slots in album (registry) order — the first three games, at tiers 1/2/3. */
const EARNED_IDS: GameId[] = ["shape-sorter", "animal-trace", "pop-freeze"];

/** A silhouette slot tapped to prove it wiggles in place and never launches. */
const SILHOUETTE_ID: GameId = "shadow-match";

/** The earned slot tapped to prove the pop-then-launch path. */
const LAUNCH_ID: GameId = "pop-freeze";

function winsFor(gameId: GameId): number {
  return SEED_WINS[gameId] ?? 0;
}

function isEarned(gameId: GameId): boolean {
  return EARNED_IDS.includes(gameId);
}

/** The seeded profile record, exactly as the page-side seed will store it. */
function seededProfile(): ChildStickerAlbumProfile {
  const stickers = {} as Record<GameId, StickerData>;
  const progress = {} as Record<GameId, GameProgress>;
  for (const game of GAME_REGISTRY) {
    const wins = winsFor(game.gameId);
    stickers[game.gameId] = isEarned(game.gameId)
      ? { earned: true, earnedAt: "2026-01-01T10:00:00.000Z" }
      : { earned: false, earnedAt: null };
    progress[game.gameId] = {
      plays: wins,
      wins,
      correct: wins * 9,
      wrong: wins,
      probes: 0,
      lastPlayedAt: wins > 0 ? "2026-01-01T10:00:00.000Z" : null,
      recent: [],
    };
  }
  return { stickers, progress };
}

/** Seeds the profile above before the first navigation. */
async function seedAlbumProfile(page: Page): Promise<void> {
  const specs: Record<string, { wins: number; earned: boolean }> = {};
  for (const game of GAME_REGISTRY) {
    specs[game.gameId] = { wins: winsFor(game.gameId), earned: isEarned(game.gameId) };
  }

  await page.addInitScript(
    ({
      key,
      seeded,
    }: {
      key: string;
      seeded: Record<string, { wins: number; earned: boolean }>;
    }) => {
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
      const stickers: Record<string, { earned: boolean; earnedAt: string | null }> = {};
      const progress: Record<
        string,
        {
          plays: number;
          wins: number;
          correct: number;
          wrong: number;
          probes: number;
          lastPlayedAt: string | null;
          recent: never[];
        }
      > = {};
      for (const [gameId, spec] of Object.entries(seeded)) {
        if (spec.earned) stickers[gameId] = { earned: true, earnedAt: at(-12, 10) };
        progress[gameId] = {
          plays: spec.wins,
          wins: spec.wins,
          correct: spec.wins * 9,
          wrong: spec.wins,
          probes: 0,
          lastPlayedAt: spec.wins > 0 ? at(-1, 10) : null,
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
            stickers,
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
        // The guide reads as already seen: its first-run card would draw
        // over the board's top rows, and dismissing it by tap risks the
        // release falling through to a group chip underneath.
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

/** The album slot centre for a registry index, in game pixels. */
function slotCentre(index: number): GamePoint {
  const column = index % 5;
  const row = Math.floor(index / 5);
  return {
    x: CENTRE.x + (column - 2) * COLUMN_PITCH,
    y: CENTRE.y + (row - 2) * ROW_PITCH,
  };
}

function indexFor(gameId: GameId): number {
  const index = GAME_REGISTRY.findIndex((game) => game.gameId === gameId);
  if (index < 0) throw new Error(`${gameId} is not in the registry`);
  return index;
}

function sceneKeyFor(gameId: GameId): string {
  const entry = GAME_REGISTRY.find((game) => game.gameId === gameId);
  if (!entry) throw new Error(`${gameId} is not in the registry`);
  return entry.sceneKey;
}

interface SlotPixels {
  /** Sampled sticker-box points whose channels spread wide (saturated colour). */
  readonly colourful: number;
  /** Sampled star-row points reading as warm dark gold. */
  readonly gold: number;
}

interface PixelSample {
  readonly slot: number;
  readonly kind: "colour" | "gold";
  readonly x: number;
  readonly y: number;
}

/** Every sampled point for all 25 slots, in page space. */
async function albumSamples(page: Page): Promise<PixelSample[]> {
  const box = await canvasBox(page);
  const samples: PixelSample[] = [];
  for (let slot = 0; slot < GAME_REGISTRY.length; slot++) {
    const centre = slotCentre(slot);
    for (let dx = -36; dx <= 36; dx += 6) {
      for (let dy = -36; dy <= 36; dy += 6) {
        const at = toPagePoint(box, { x: centre.x + dx, y: centre.y + dy });
        samples.push({ slot, kind: "colour", x: at.x, y: at.y });
      }
    }
    for (let dx = -36; dx <= 36; dx += 3) {
      for (let dy = -6; dy <= 6; dy += 3) {
        const at = toPagePoint(box, { x: centre.x + dx, y: centre.y + STAR_OFFSET_Y + dy });
        samples.push({ slot, kind: "gold", x: at.x, y: at.y });
      }
    }
  }
  return samples;
}

/**
 * Per-slot pixel counts from one screenshot. A point counts as colourful
 * when its channel spread passes 55, or when it is clearly blue-dominant
 * (pale ice art like Pop & Freeze spreads little but stays blue) — a
 * silhouette's texture, multiplied by the slate tint and faded to 35% over
 * paper, compresses toward grey on both measures, while earned sticker art
 * keeps its colour. A point counts as
 * gold when it is warm (red well above blue), which the `#b7791f` star
 * glyph is and the `#fffaf0` backdrop (red-blue = 15) is not.
 */
async function albumPixelStats(page: Page): Promise<SlotPixels[]> {
  // Base64 keeps the transfer one string; a number array would make every
  // poll iteration carry megabytes of JSON and starve the page under test.
  const shot: Uint8Array = await page.screenshot();
  let binary = "";
  for (let offset = 0; offset < shot.length; offset += 0x8000) {
    binary += String.fromCharCode(...shot.subarray(offset, offset + 0x8000));
  }
  const encoded = btoa(binary);
  const samples = await albumSamples(page);
  return page.evaluate(
    async ({ encoded, points }: { encoded: string; points: PixelSample[] }) => {
      const binary = atob(encoded);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const imageUrl = URL.createObjectURL(new Blob([bytes], { type: "image/png" }));
      const img = new Image();
      img.src = imageUrl;
      await img.decode();
      URL.revokeObjectURL(imageUrl);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return [];
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const scaleX = canvas.width / window.innerWidth;
      const scaleY = canvas.height / window.innerHeight;
      const stats: { colourful: number; gold: number }[] = [];
      for (const sample of points) {
        stats[sample.slot] ??= { colourful: 0, gold: 0 };
        const x = Math.min(canvas.width - 1, Math.max(0, Math.round(sample.x * scaleX)));
        const y = Math.min(canvas.height - 1, Math.max(0, Math.round(sample.y * scaleY)));
        const at = (y * canvas.width + x) * 4;
        const [r, g, b] = [pixels[at], pixels[at + 1], pixels[at + 2]];
        if (sample.kind === "colour") {
          if (Math.max(r, g, b) - Math.min(r, g, b) > 55 || b - r > 18)
            stats[sample.slot].colourful += 1;
        } else if (r > 140 && g > 60 && b < 190 && r - b > 55) {
          stats[sample.slot].gold += 1;
        }
      }
      return stats;
    },
    { encoded, points: samples },
  );
}

/**
 * Gold-star points under the tier-1 slot — the album-open pixel signal.
 * Slot 0 sits at the grid's left edge, outside every overlay's reach (the
 * offline toast spans the top-centre), so its single star reads cleanly
 * whether or not a toast is up.
 */
async function albumStarSignal(page: Page): Promise<number> {
  const stats = await albumPixelStats(page);
  return stats[indexFor(EARNED_IDS[0])]?.gold ?? 0;
}

/** Polls until the album's star row is on screen (the album is open). */
async function waitForAlbumOpen(page: Page, timeoutMs = 15_000): Promise<void> {
  await expect
    .poll(() => albumStarSignal(page), {
      message: "the album should open and draw its tier stars",
      timeout: timeoutMs,
    })
    .toBeGreaterThan(0);
}

/**
 * Dismisses the first-visit offline toast through its own published button
 * when it is showing. The toast is drawn over the tiles and swallows taps,
 * and on a first visit it can arrive after `openHub` has settled
 * (service-worker activation is async) — or already be gone, dismissed by
 * the settle itself. Either way this is a no-op unless it is up right now;
 * once dismissed it does not return.
 */
async function clearToastIfShown(page: Page): Promise<void> {
  let shown = false;
  try {
    await expect
      .poll(() => hubToast(page), {
        message: "checking whether the offline toast is showing",
        timeout: 2_000,
      })
      .not.toBeNull();
    shown = true;
  } catch {
    shown = false;
  }
  if (shown) await dismissHubToast(page);
}

/**
 * Opens the album from its tile, retrying only while the album stays
 * closed. Each attempt first re-checks the open signal (a tap on the tile
 * point while the album is already open would land on its Back control)
 * and clears a showing toast (which would swallow the tap).
 */
async function tapUntilAlbumOpen(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await waitForAlbumOpen(page, 1_500);
      return;
    } catch {
      // Closed: clear any toast, then tap the tile.
    }
    if ((await activeSceneKey(page)) !== "Hub") throw new Error("the album tap left the Hub");
    await clearToastIfShown(page);
    await tapCanvas(page, ALBUM_TILE_CENTRE);
    try {
      await waitForAlbumOpen(page, 8_000);
      return;
    } catch {
      if ((await activeSceneKey(page)) !== "Hub") throw new Error("the album tap left the Hub");
    }
  }
  throw new Error("the album tile did not open the album after three taps");
}

test("the child album shows earned colour and stars, launches earned taps, and goes back", async ({
  page,
}) => {
  test.setTimeout(180_000);

  // The expectation comes from the derivation rule itself over the seeded
  // signals; the tier list is the independent statement of what it must say.
  const slots = deriveAlbumSlots(seededProfile());
  expect(
    slots.map((slot) => slot.tier),
    "the seeded profile derives tiers 1/2/3 then silhouettes",
  ).toEqual([1, 2, 3, ...Array(GAME_REGISTRY.length - 3).fill(0)]);

  const errors = collectErrors(page);
  await seedAlbumProfile(page);
  await openHub(page);

  expect(await stickerCount(page), "the seeded profile has its three stickers").toBe(3);
  expect(await hubTiles(page), "the Hub draws every game tile").toHaveLength(GAME_REGISTRY.length);

  // The late offline toast draws over the top of the board and swallows the
  // next tap anywhere; wait for it, dismiss it through its own button, and
  // confirm the board is still the full unfiltered grid before tapping on.
  // (The seeded settings mark the first-run parent guide card already seen,
  // so no card — and no dismiss tap whose release could fall through to a
  // group chip — ever covers the board.)
  await clearToastIfShown(page);
  expect(await hubTiles(page), "the board is the full grid before the album tap").toHaveLength(
    GAME_REGISTRY.length,
  );

  await test.step("the top-left tile opens the album: earned colour and stars, others silhouettes", async () => {
    await tapUntilAlbumOpen(page);
    expect(await activeSceneKey(page), "opening the album stays on the Hub scene").toBe("Hub");

    // A toast arriving while the album is open would cover the top-centre
    // slots' pixels; clear it (its button sits above the album) first.
    await clearToastIfShown(page);

    let stats: SlotPixels[] = [];
    await expect
      .poll(
        async () => {
          stats = await albumPixelStats(page);
          return stats[indexFor(EARNED_IDS[0])]?.gold ?? 0;
        },
        { message: "the album's star rows should settle on screen", timeout: 15_000 },
      )
      .toBeGreaterThan(0);

    const silhouetteMaxColourful = Math.max(
      ...stats
        .filter((_, index) => !isEarned(GAME_REGISTRY[index].gameId))
        .map((slot) => slot.colourful),
    );
    for (const [index, slot] of slots.entries()) {
      const pixels = stats[index];
      const gameId = GAME_REGISTRY[index].gameId;
      expect(pixels, `slot ${index} (${gameId}) should be sampled`).toBeDefined();
      if (!pixels) continue;
      if (slot.earned) {
        expect(
          pixels.colourful,
          `earned slot ${index} (${gameId}) should show sticker colour`,
        ).toBeGreaterThan(silhouetteMaxColourful);
        expect(
          pixels.gold,
          `earned slot ${index} (${gameId}) should show tier stars`,
        ).toBeGreaterThan(0);
      } else {
        expect(
          pixels.colourful,
          `silhouette slot ${index} (${gameId}) should stay muted`,
        ).toBeLessThanOrEqual(silhouetteMaxColourful);
        expect(pixels.gold, `silhouette slot ${index} (${gameId}) should show no stars`).toBe(0);
      }
    }

    // More stars paint more gold in the same sampling box: tier 3 over tier 2
    // over tier 1, exactly the seeded 15/5/1 lifetime wins.
    const goldByTier = EARNED_IDS.map((gameId) => stats[indexFor(gameId)]?.gold ?? 0);
    expect(goldByTier[1], "tier 2 paints more star gold than tier 1").toBeGreaterThan(
      goldByTier[0],
    );
    expect(goldByTier[2], "tier 3 paints more star gold than tier 2").toBeGreaterThan(
      goldByTier[1],
    );
  });

  await test.step("tapping a silhouette wiggle-stays: no launch, album still open", async () => {
    await clearToastIfShown(page);
    await tapCanvas(page, slotCentre(indexFor(SILHOUETTE_ID)));
    // Let the wiggle play out: a wrongful launch would land inside it.
    await page.waitForTimeout(900);
    expect(await activeSceneKey(page), "a silhouette tap must not launch its game").toBe("Hub");
    expect(await stickerCount(page), "a silhouette tap changes no stickers").toBe(3);
    await expect
      .poll(() => albumStarSignal(page), {
        message: "the album should still be open after the silhouette tap",
        timeout: 10_000,
      })
      .toBeGreaterThan(0);
  });

  await test.step("tapping an earned sticker pops, then launches its game", async () => {
    await clearToastIfShown(page);
    const sceneKey = sceneKeyFor(LAUNCH_ID);
    let launched = false;
    for (let attempt = 0; attempt < 3 && !launched; attempt++) {
      await tapCanvas(page, slotCentre(indexFor(LAUNCH_ID)));
      try {
        await waitForScene(page, sceneKey, 6_000);
        launched = true;
      } catch {
        if ((await activeSceneKey(page)) !== "Hub") throw new Error("launch went elsewhere");
      }
    }
    expect(launched, `tapping the earned ${LAUNCH_ID} sticker launches ${sceneKey}`).toBe(true);
  });

  await test.step("back from the game, the album reopens and its Back returns to the board", async () => {
    await returnToHub(page);
    expect(await hubTiles(page), "the board is back under the returned Hub").toHaveLength(
      GAME_REGISTRY.length,
    );

    await tapUntilAlbumOpen(page);
    // The album's Back control shares the tile's old corner: its 96 px hit
    // box spans (20,20)-(116,116), centred on the same (68,68).
    await tapCanvas(page, ALBUM_TILE_CENTRE);
    await expect
      .poll(() => albumStarSignal(page), {
        message: "the album's Back should close the album and its star rows",
        timeout: 10_000,
      })
      .toBe(0);
    expect(await activeSceneKey(page), "going back lands on the Hub").toBe("Hub");
    expect(await hubTiles(page), "the board is drawn again after going back").toHaveLength(
      GAME_REGISTRY.length,
    );
  });

  expect(errors, "the album journey should log no page or console errors").toEqual([]);
});
