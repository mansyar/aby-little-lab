import { expect, type Page, test } from "@playwright/test";
import { holdCanvasUntil, tapCanvas } from "../fixtures/canvas";
import { collectErrors, openHub, progressState, settingsState } from "../fixtures/game";
import { STORAGE_KEY } from "../fixtures/shell";

/**
 * The Overview page a parent reaches: hub → three-second gate → Progress →
 * the three statements plus the guidance line on the first page, with no
 * paging step needed to read them.
 *
 * The profile is seeded through the real storage layer rather than played in,
 * because the statements are derived from a week of history that a journey
 * cannot produce quickly. The seeding follows the storage journey's shape:
 * `addInitScript` writes an `abby-little-lab:v2` payload before the app boots,
 * and every day key is computed in the page from the local clock — a literal
 * `YYYY-MM-DD` would stop matching "this week" the day after it was written.
 */

/** Taps the Learning Progress row and waits for the overlay to publish page 0. */
async function openProgress(page: Page): Promise<void> {
  const closed = await settingsState(page);
  if (!closed.gate) throw new Error("the hub should publish the settings gate");

  await holdCanvasUntil(page, closed.gate, async () => (await settingsState(page)).open);

  const opened = await settingsState(page);
  if (!opened.progressRow) throw new Error("the open panel should publish the Progress row");
  await tapCanvas(page, opened.progressRow);

  await expect
    .poll(async () => (await progressState(page))?.page ?? -1, {
      message: "the Progress overlay should open on the Overview page",
      timeout: 10_000,
    })
    .toBe(0);
}

/**
 * Seeds one profile with two completed days (a streak of 2), three games —
 * one strong, one weak, one below the ten-tap floor — and a 30-minute cap with
 * one cap-day behind it.
 *
 * Accuracy is built to make the ranking unambiguous: Color Match answers 18 of
 * 20 correctly (90%), Shape Sorter 5 of 14 (36%), and Memory Match 4 of 8 sits
 * under `MIN_SUMMARY_TAPS` so it can be neither strongest nor hardest.
 *
 * The two days are also written into `activity`, the buckets the 7-day strip
 * draws: the Overview's day count is read from there, so a seed that left it
 * empty would be asserting against a profile with no recorded play at all.
 */
async function seedInsightProfile(page: Page): Promise<void> {
  await page.addInitScript((key: string) => {
    /** The local day key `offset` days from today, in the app's YYYY-MM-DD shape. */
    const dayKey = (offset: number): string => {
      const now = new Date();
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const month = String(day.getMonth() + 1).padStart(2, "0");
      const date = String(day.getDate()).padStart(2, "0");
      return `${day.getFullYear()}-${month}-${date}`;
    };
    /** An ISO timestamp on a local day, so the week window cannot drift. */
    const at = (offset: number, hour: number): string => {
      const now = new Date();
      return new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offset,
        hour,
      ).toISOString();
    };
    const payload = {
      schemaVersion: 1,
      activeProfileId: "p1",
      profiles: [
        {
          id: "p1",
          avatarId: "cat",
          createdAt: at(-30, 9),
          stickers: {},
          playTime: { limitMinutes: 30, usedMinutes: 12, lastUsedDate: dayKey(0) },
          progress: {
            "color-match": {
              plays: 4,
              wins: 3,
              correct: 18,
              wrong: 2,
              lastPlayedAt: at(0, 10),
              recent: [],
            },
            "shape-sorter": {
              plays: 3,
              wins: 2,
              correct: 5,
              wrong: 9,
              lastPlayedAt: at(-1, 15),
              recent: [],
            },
            "memory-match": {
              plays: 1,
              wins: 0,
              correct: 4,
              wrong: 4,
              lastPlayedAt: at(-10, 11),
              recent: [],
            },
          },
          // The days the stamps above imply, in the strip's own buckets: the
          // summary counts its days from these entries, so a seed without them
          // tests a profile that never recorded a play.
          activity: [
            { day: dayKey(0), plays: 4 },
            { day: dayKey(-1), plays: 3 },
          ],
          insights: {
            currentStreakDays: 2,
            bestStreakDays: 2,
            lastStreakDay: dayKey(0),
            limitHitDays: 1,
            lastLimitHitDay: dayKey(-1),
          },
        },
      ],
      settings: {},
    };
    try {
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch {
      // An opaque origin has no storage to seed; the app then boots its
      // defaults, and the journey's first poll fails loudly rather than here.
    }
  }, STORAGE_KEY);
}

/**
 * Seeds one profile whose progress cannot qualify any game for guidance:
 * every game in the registry is settled at 9 correct of 10 answers from a
 * single finished play today — above the low-accuracy ceiling, finished, not
 * stale, and no longer untried. A brand-new profile would not do: untried
 * games qualify for an invitation, so the fallback needs every game settled.
 */
async function seedSettledProfile(page: Page): Promise<void> {
  await page.addInitScript((key: string) => {
    /** The local day key `offset` days from today, in the app's YYYY-MM-DD shape. */
    const dayKey = (offset: number): string => {
      const now = new Date();
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const month = String(day.getMonth() + 1).padStart(2, "0");
      const date = String(day.getDate()).padStart(2, "0");
      return `${day.getFullYear()}-${month}-${date}`;
    };
    /** An ISO timestamp on a local day, so the week window cannot drift. */
    const at = (offset: number, hour: number): string => {
      const now = new Date();
      return new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offset,
        hour,
      ).toISOString();
    };
    const settledGameIds = [
      "shape-sorter",
      "animal-trace",
      "pop-freeze",
      "shadow-match",
      "musical-memory",
      "big-small",
      "pattern-builder",
      "alphabet-match",
      "word-match",
      "word-builder",
      "how-many",
      "first-sounds",
      "more-less",
      "odd-one-out",
      "color-match",
      "add-it-up",
      "take-away",
      "memory-match",
      "decode-it",
      "number-order",
      "feelings-faces",
      "story-order",
      "robot-path",
      "fix-it-machine",
      "repeat-machine",
    ];
    const progress: Record<string, unknown> = {};
    for (const gameId of settledGameIds) {
      progress[gameId] = {
        plays: 1,
        wins: 1,
        correct: 9,
        wrong: 1,
        lastPlayedAt: at(0, 10),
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
          playTime: { limitMinutes: 30, usedMinutes: 0, lastUsedDate: dayKey(0) },
          progress,
          activity: [{ day: dayKey(0), plays: 25 }],
          insights: {
            currentStreakDays: 1,
            bestStreakDays: 1,
            lastStreakDay: dayKey(0),
            limitHitDays: 0,
            lastLimitHitDay: null,
          },
        },
      ],
      settings: {},
    };
    try {
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch {
      // An opaque origin has no storage to seed; the app then boots its
      // defaults, and the journey's first poll fails loudly rather than here.
    }
  }, STORAGE_KEY);
}

test("a parent reads the insight statements and guidance on the first Progress page", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await seedInsightProfile(page);
  await openHub(page);

  await openProgress(page);

  const overview = await progressState(page);
  if (!overview) throw new Error("the Progress overlay closed before it was read");
  expect(overview.pageCount).toBe(7);

  const lines = overview.lines;
  expect(lines, "the Overview should print the three statements plus guidance").toHaveLength(4);
  for (const line of lines) {
    expect(line.trim(), "no statement may be blank").not.toBe("");
  }

  // Reach: two games played inside the seven-day window, on the two days the
  // seeded activity draws, with five lifetime wins of eight started sessions.
  expect(lines[0]).toContain("2 of 25 games");
  expect(lines[0]).toContain("2 days this week");
  expect(lines[0]).toContain("5 completions in all");
  expect(lines[0]).toContain("63% of started games finished");
  // Accuracy: overall share, then the two games above the ten-tap floor.
  expect(lines[1]).toContain("64% of answers correct");
  expect(lines[1]).toContain("strongest Color Match");
  expect(lines[1]).toContain("hardest Shape Sorter");
  // Habit: the streak the seed recorded, and the cap-day behind it.
  expect(lines[2]).toContain("2 days in a row");
  expect(lines[2]).toContain("cap reached on 1 day");
  // Guidance: Shape Sorter's seeded 5 correct of 14 answers clears the
  // ten-tap floor at 36%, so it is the low-accuracy focus game — stated
  // neutrally, with its evidence and no deficit wording.
  expect(lines[3]).toBe(
    "Try Shape Sorter together next · answers there have been trickier so far (36% correct from 14 answers)",
  );
  expect(lines[3]).not.toMatch(/avoided|weak|behind|failing/i);

  // Forward a page: the game rows replace the statements.
  await tapCanvas(page, overview.next);
  await expect
    .poll(async () => (await progressState(page))?.page ?? -1, {
      message: "the forward chevron should move to the first game page",
      timeout: 5_000,
    })
    .toBe(1);
  expect((await progressState(page))?.lines).toEqual([]);

  // And back: the statements are page 0's own, not a one-time capture.
  const paged = await progressState(page);
  if (!paged) throw new Error("the Progress overlay closed before it was paged back");
  await tapCanvas(page, paged.prev);
  await expect
    .poll(async () => (await progressState(page))?.page ?? -1, {
      message: "the back chevron should return to the Overview",
      timeout: 5_000,
    })
    .toBe(0);
  expect((await progressState(page))?.lines).toEqual(lines);

  expect(errors).toEqual([]);
});

test("a parent on a settled profile reads the neutral fallback naming no game", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await seedSettledProfile(page);
  await openHub(page);

  await openProgress(page);

  const overview = await progressState(page);
  if (!overview) throw new Error("the Progress overlay closed before it was read");
  expect(overview.pageCount).toBe(7);

  const lines = overview.lines;
  expect(lines, "the Overview should print the three statements plus guidance").toHaveLength(4);
  for (const line of lines) {
    expect(line.trim(), "no statement may be blank").not.toBe("");
  }

  // No game qualifies, so the guidance is the exact fallback — and it names
  // no game: no "Try <game> together next" invitation hides in it.
  expect(lines[3]).toBe("Keep exploring together — not enough play yet to suggest a focus game.");
  expect(lines[3]).not.toMatch(/together next/);

  expect(errors).toEqual([]);
});
