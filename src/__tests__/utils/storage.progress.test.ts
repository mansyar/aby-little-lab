import { afterEach, beforeEach, vi } from "vitest";
import { createDefaultInsights } from "../../game/insightsLogic";
import { todayKey } from "../../game/playTimeLogic";
import { createDefaultStickers } from "../../game/profileLogic";
import { createDefaultProgressMap } from "../../game/progressLogic";

/**
 * Production writes `lastUsedDate` from the ambient clock, so every fixture and
 * expectation here has to read the same instant. Freezing `Date` (timers stay
 * real) keeps the two sides in agreement no matter what day the suite runs on.
 */
const FIXED_NOW = new Date("2026-08-05T12:00:00");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(FIXED_NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

import {
  addProfile,
  applyImport,
  earnSticker,
  exportSave,
  getActiveProfile,
  getAdaptiveBandShift,
  getProfiles,
  getProgress,
  getSettings,
  hasSticker,
  recordGamePlay,
  recordGameResult,
  recordGameTaps,
  recordLimitHit,
  recordPlayTime,
  resetProgress,
  setPlayTimeLimit,
  switchProfile,
  updateSettings,
} from "../../utils/storage";

const V1_KEY = "abby-little-lab:v1";
const V2_KEY = "abby-little-lab:v2";

function v1OnlySave(): {
  stickers: Record<string, { earned: boolean; earnedAt: string | null }>;
  settings: { bgmEnabled: boolean; sfxEnabled: boolean };
} {
  return {
    stickers: {
      "shape-sorter": { earned: true, earnedAt: "2026-07-28T00:00:00.000Z" },
      "animal-trace": { earned: false, earnedAt: null },
      "pop-freeze": { earned: false, earnedAt: null },
      "shadow-match": { earned: false, earnedAt: null },
      "musical-memory": { earned: false, earnedAt: null },
      "big-small": { earned: false, earnedAt: null },
      "pattern-builder": { earned: false, earnedAt: null },
      "alphabet-match": { earned: false, earnedAt: null },
      "word-match": { earned: false, earnedAt: null },
      "word-builder": { earned: false, earnedAt: null },
    },
    settings: { bgmEnabled: false, sfxEnabled: true },
  };
}

describe("progress recording", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("records a play for the active profile", () => {
    recordGamePlay("shape-sorter");

    const progress = getProgress()["shape-sorter"];
    expect(progress.plays).toBe(1);
    expect(progress.wins).toBe(0);
    expect(progress.correct).toBe(0);
    expect(progress.wrong).toBe(0);
    expect(progress.lastPlayedAt).not.toBeNull();
    // Other games stay untouched.
    expect(getProgress()["color-match"]).toEqual({
      plays: 0,
      wins: 0,
      correct: 0,
      wrong: 0,
      probes: 0,
      lastPlayedAt: null,
      recent: [],
    });
  });

  it("stamps today's activity entry on play", () => {
    recordGamePlay("shape-sorter");
    recordGamePlay("shape-sorter");

    const active = getActiveProfile();
    expect(active.activity).toContainEqual({ day: todayKey(FIXED_NOW), plays: 2 });
  });

  it("records plays per active profile", () => {
    recordGamePlay("shape-sorter");
    const firstProfile = getActiveProfile().id;

    addProfile("dog");
    const secondProfile = getActiveProfile().id;
    recordGamePlay("color-match");

    expect(getProgress(firstProfile)["shape-sorter"].plays).toBe(1);
    expect(getProgress(secondProfile)["shape-sorter"].plays).toBe(0);
    expect(getProgress(secondProfile)["color-match"].plays).toBe(1);
  });

  it("records a completed result with correct/wrong and a win", () => {
    recordGameResult("shape-sorter", 5, 1);
    recordGameResult("shape-sorter", 6, 0);

    const progress = getProgress()["shape-sorter"];
    expect(progress.wins).toBe(2);
    expect(progress.correct).toBe(11);
    expect(progress.wrong).toBe(1);
    expect(progress.plays).toBe(0);
  });

  it("preserves progress across sticker and settings writes and resetProgress", () => {
    recordGamePlay("shape-sorter");
    recordGameResult("shape-sorter", 5, 1);

    earnSticker("shape-sorter");
    updateSettings({ bgmEnabled: false, sfxEnabled: true });
    earnSticker("color-match");
    expect(getProgress()["shape-sorter"].plays).toBe(1);

    resetProgress();
    const progress = getProgress()["shape-sorter"];
    expect(progress.wins).toBe(1);
    expect(progress.correct).toBe(5);
    expect(progress.wrong).toBe(1);
    // Stickers were cleared, progress was not.
    expect(hasSticker("shape-sorter")).toBe(false);
  });

  it("backfills zeroed progress for an older v2 save without progress", () => {
    const oldV2 = {
      activeProfileId: "p1",
      profiles: [
        {
          id: "p1",
          avatarId: "cat",
          createdAt: "2026-08-01T00:00:00.000Z",
          stickers: {
            "shape-sorter": { earned: true, earnedAt: "2026-08-02T00:00:00.000Z" },
          },
          playTime: {
            limitMinutes: null,
            usedMinutes: 0,
            lastUsedDate: todayKey(FIXED_NOW),
          },
        },
      ],
      settings: { bgmEnabled: true, sfxEnabled: true, preferredVoiceURI: null },
    };
    localStorage.setItem(V2_KEY, JSON.stringify(oldV2));

    // Sticker data survived, progress is zeroed and complete.
    expect(hasSticker("shape-sorter")).toBe(true);
    expect(getProgress()["shape-sorter"]).toEqual({
      plays: 0,
      wins: 0,
      correct: 0,
      wrong: 0,
      probes: 0,
      lastPlayedAt: null,
      recent: [],
    });
    expect(getProgress()["odd-one-out"]).toEqual({
      plays: 0,
      wins: 0,
      correct: 0,
      wrong: 0,
      probes: 0,
      lastPlayedAt: null,
      recent: [],
    });
    expect(getActiveProfile().activity).toEqual([]);
  });

  it("migrates a v1 save with zeroed progress", () => {
    localStorage.setItem(V1_KEY, JSON.stringify(v1OnlySave()));

    expect(getProgress()["shape-sorter"].plays).toBe(0);
    expect(getActiveProfile().activity).toEqual([]);
    // v1 sticker survived migration.
    expect(hasSticker("shape-sorter")).toBe(true);
  });

  it("records an abandoned session's taps on the active profile only", () => {
    recordGamePlay("shape-sorter");
    const firstProfile = getActiveProfile().id;

    addProfile("dog");
    const secondProfile = getActiveProfile().id;

    recordGameTaps("shape-sorter", 3, 1);

    expect(getProgress(secondProfile)["shape-sorter"].recent).toEqual([true, true, true, false]);
    // The other profile's progress is untouched.
    expect(getProgress(firstProfile)["shape-sorter"].recent).toEqual([]);
  });

  it("moves only the rolling window, leaving the cumulative counters, wins and plays alone", () => {
    recordGamePlay("shape-sorter");
    recordGameResult("shape-sorter", 5, 1);

    recordGameTaps("shape-sorter", 3, 1);

    const progress = getProgress()["shape-sorter"];
    expect(progress.recent).toEqual([true, true, true, true, true, false, true, true, true, false]);
    expect(progress.wins).toBe(1);
    expect(progress.correct).toBe(5);
    expect(progress.wrong).toBe(1);
    expect(progress.plays).toBe(1);
  });

  it("stores probes without scoring them as answers", () => {
    recordGameResult("fix-it-machine", 2, 1, 4);

    const progress = getProgress()["fix-it-machine"];
    expect(progress.probes).toBe(4);
    expect(progress.correct).toBe(2);
    expect(progress.wrong).toBe(1);
    // Accuracy is answers only: 2 of 3, never 2 of 7.
    expect(progress.correct / (progress.correct + progress.wrong)).toBeCloseTo(2 / 3);
    expect(progress.recent).toEqual([true, true, false]);
  });

  it("flushes an abandoned session's probes in the same write as its taps", () => {
    recordGamePlay("fix-it-machine");
    recordGameResult("fix-it-machine", 3, 0, 2);
    recordGameTaps("fix-it-machine", 1, 1, 5);

    const progress = getProgress()["fix-it-machine"];
    expect(progress.probes).toBe(7);
    expect(progress.correct).toBe(3);
    expect(progress.wrong).toBe(0);
    expect(progress.wins).toBe(1);
  });

  it("keeps a probe count through export and import", () => {
    recordGameResult("fix-it-machine", 2, 0, 3);

    const payload = exportSave();
    localStorage.clear();
    applyImport("replace", payload);

    const progress = getProgress()["fix-it-machine"];
    expect(progress.probes).toBe(3);
    expect(progress.correct).toBe(2);
  });

  it("reads a save written before probes existed as zero probes", () => {
    recordGameResult("shape-sorter", 4, 1);
    const raw = JSON.parse(localStorage.getItem("abby-little-lab:v2") ?? "{}");
    for (const profile of raw.profiles ?? []) {
      for (const entry of Object.values(profile.progress ?? {})) {
        delete (entry as { probes?: number }).probes;
      }
    }
    localStorage.setItem("abby-little-lab:v2", JSON.stringify(raw));

    const progress = getProgress()["shape-sorter"];
    expect(progress.probes).toBe(0);
    expect(progress.correct).toBe(4);
    expect(progress.wrong).toBe(1);
  });

  it("leaves other games untouched when an abandoned session is recorded", () => {
    recordGameTaps("shape-sorter", 2, 0);

    expect(getProgress()["color-match"]).toEqual({
      plays: 0,
      wins: 0,
      correct: 0,
      wrong: 0,
      probes: 0,
      lastPlayedAt: null,
      recent: [],
    });
  });
});

describe("adaptive band shift", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns 0 on a fresh install (window below the minimum sample)", () => {
    expect(getAdaptiveBandShift("how-many")).toBe(0);
  });

  it("returns +1 when recent accuracy reaches the up threshold", () => {
    recordGameResult("how-many", 9, 1);

    expect(getAdaptiveBandShift("how-many")).toBe(1);
  });

  it("returns 0 for accuracy between the thresholds", () => {
    recordGameResult("more-less", 8, 2);

    expect(getAdaptiveBandShift("more-less")).toBe(0);
  });

  it("returns -1 when recent accuracy falls below the down threshold", () => {
    recordGameResult("how-many", 1, 9);

    expect(getAdaptiveBandShift("how-many")).toBe(-1);
  });

  it("returns 0 when the window holds fewer than the minimum sample", () => {
    recordGameResult("add-it-up", 5, 0);

    expect(getAdaptiveBandShift("add-it-up")).toBe(0);
  });

  it("returns 0 for every game when the toggle is off", () => {
    recordGameResult("how-many", 9, 1);
    updateSettings({ adaptiveDifficulty: false });

    expect(getAdaptiveBandShift("how-many")).toBe(0);
  });

  it("reads the active profile's window only", () => {
    recordGameResult("how-many", 9, 1);
    const firstProfile = getActiveProfile().id;

    addProfile("dog");
    expect(getActiveProfile().id).not.toBe(firstProfile);
    expect(getAdaptiveBandShift("how-many")).toBe(0);

    switchProfile(firstProfile);
    expect(getAdaptiveBandShift("how-many")).toBe(1);
  });

  it("reflects the latest folded window after multiple sessions", () => {
    recordGameResult("take-away", 4, 2);
    expect(getAdaptiveBandShift("take-away")).toBe(0);

    recordGameResult("take-away", 0, 6);
    expect(getAdaptiveBandShift("take-away")).toBe(-1);
  });
});

describe.each([
  ["word-match"],
  ["word-builder"],
  ["first-sounds"],
  ["alphabet-match"],
  ["memory-match"],
  ["musical-memory"],
  ["decode-it"],
  ["number-order"],
] as const)("adaptive band shift (%s)", (gameId) => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns 0 on a fresh install (window below the minimum sample)", () => {
    expect(getAdaptiveBandShift(gameId)).toBe(0);
  });

  it("returns +1 when recent accuracy reaches the up threshold", () => {
    recordGameResult(gameId, 9, 1);
    expect(getAdaptiveBandShift(gameId)).toBe(1);
  });

  it("returns -1 when recent accuracy falls below the down threshold", () => {
    recordGameResult(gameId, 1, 9);
    expect(getAdaptiveBandShift(gameId)).toBe(-1);
  });

  it("returns 0 for every game when the toggle is off", () => {
    recordGameResult(gameId, 9, 1);
    updateSettings({ adaptiveDifficulty: false });
    expect(getAdaptiveBandShift(gameId)).toBe(0);
  });
});

describe("insights", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  /** A saved payload from before the insights record existed. */
  function preTrackV2Body() {
    return {
      activeProfileId: "p1",
      profiles: [
        {
          id: "p1",
          avatarId: "cat",
          createdAt: "2026-08-04T00:00:00.000Z",
          stickers: createDefaultStickers(),
          playTime: { limitMinutes: 30, usedMinutes: 5, lastUsedDate: todayKey(FIXED_NOW) },
          progress: createDefaultProgressMap(),
          activity: [],
        },
      ],
      settings: {
        bgmEnabled: true,
        sfxEnabled: true,
        preferredVoiceURI: null,
        adaptiveDifficulty: true,
      },
    };
  }

  it("loads a pre-track payload with a zeroed record, still schemaVersion 1", () => {
    localStorage.setItem(V2_KEY, JSON.stringify(preTrackV2Body()));

    expect(getActiveProfile().insights).toEqual(createDefaultInsights());
    // The rest of the payload is served as before, from the same key.
    expect(getActiveProfile().playTime.limitMinutes).toBe(30);
    expect(getSettings().bgmEnabled).toBe(true);

    switchProfile("p1"); // a persisting no-op write

    const stored = localStorage.getItem(V2_KEY);
    expect(stored).not.toBeNull();
    if (stored === null) return;
    const parsed = JSON.parse(stored);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.profiles[0].insights).toEqual(createDefaultInsights());
  });

  it("advances the streak by exactly one for a completion", () => {
    recordGameResult("shape-sorter", 5, 1);

    expect(getActiveProfile().insights).toEqual({
      currentStreakDays: 1,
      bestStreakDays: 1,
      lastStreakDay: todayKey(FIXED_NOW),
      limitHitDays: 0,
      lastLimitHitDay: null,
    });
  });

  it("does not advance twice for two completions on the same day", () => {
    recordGameResult("shape-sorter", 5, 1);
    recordGameResult("how-many", 4, 2);

    const insights = getActiveProfile().insights;
    expect(insights.currentStreakDays).toBe(1);
    expect(insights.bestStreakDays).toBe(1);
    // The second session still counted as a win; only the streak stood still.
    expect(getProgress()["how-many"].wins).toBe(1);
  });

  it("advances the streak on the following day", () => {
    recordGameResult("shape-sorter", 5, 1);

    vi.setSystemTime(new Date(2026, 7, 6, 12, 0, 0));

    recordGameResult("shape-sorter", 5, 1);
    expect(getActiveProfile().insights.currentStreakDays).toBe(2);
    expect(getActiveProfile().insights.bestStreakDays).toBe(2);
    expect(getActiveProfile().insights.lastStreakDay).toBe(todayKey(new Date()));
  });

  it("keeps each profile's record separate", () => {
    recordGameResult("shape-sorter", 5, 1);
    vi.setSystemTime(new Date(2026, 7, 6, 12, 0, 0));
    recordGameResult("shape-sorter", 5, 1);

    addProfile("dog"); // becomes active
    recordGameResult("shape-sorter", 5, 1);

    const [first, second] = getProfiles();
    expect(first.insights.currentStreakDays).toBe(2);
    expect(second.insights.currentStreakDays).toBe(1);
    expect(second.insights.bestStreakDays).toBe(1);
  });

  it("writes once per completion, however the streak moves", () => {
    getProfiles(); // warm the memo so the count is the completion's own write
    const setItem = vi.spyOn(localStorage, "setItem");

    recordGameResult("shape-sorter", 5, 1);
    expect(setItem).toHaveBeenCalledTimes(1);

    // Same day: the progress write happens, the streak write is folded into it.
    recordGameResult("shape-sorter", 5, 1);
    expect(setItem).toHaveBeenCalledTimes(2);

    setItem.mockRestore();
  });

  it("writes once per abandoned session, not once per tap", () => {
    getProfiles();
    const setItem = vi.spyOn(localStorage, "setItem");

    recordGameTaps("shape-sorter", 1, 0);
    expect(setItem).toHaveBeenCalledTimes(1);

    // Forty more taps in one abandoned session are still one write.
    recordGameTaps("shape-sorter", 40, 25);
    expect(setItem).toHaveBeenCalledTimes(2);

    setItem.mockRestore();
  });

  it("counts one cap-day per local day", () => {
    setPlayTimeLimit("p1", 30);
    recordPlayTime("p1", 30);

    recordLimitHit("p1");
    expect(getActiveProfile().insights.limitHitDays).toBe(1);
    expect(getActiveProfile().insights.lastLimitHitDay).toBe(todayKey(FIXED_NOW));

    // Re-reaching the cap on the same day is the same day.
    recordLimitHit("p1");
    expect(getActiveProfile().insights.limitHitDays).toBe(1);
  });

  it("counts the cap again on the next day", () => {
    setPlayTimeLimit("p1", 30);
    recordLimitHit("p1");

    const nextDay = new Date(2026, 7, 6, 12, 0, 0);
    vi.setSystemTime(nextDay);
    recordLimitHit("p1");

    expect(getActiveProfile().insights.limitHitDays).toBe(2);
    expect(getActiveProfile().insights.lastLimitHitDay).toBe(todayKey(nextDay));
  });

  it("never counts a cap-day for a profile with no limit", () => {
    // The tile lock is guarded at its call site too, but FR-3 is asserted here
    // against the writer, so a future call site cannot break it silently.
    recordLimitHit("p1");

    expect(getActiveProfile().insights.limitHitDays).toBe(0);
    expect(getActiveProfile().insights.lastLimitHitDay).toBeNull();
  });

  it("writes nothing when the same cap-day is already recorded", () => {
    setPlayTimeLimit("p1", 30);
    recordLimitHit("p1");
    const stored = localStorage.getItem(V2_KEY);
    const setItem = vi.spyOn(localStorage, "setItem");

    recordLimitHit("p1");

    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
    expect(localStorage.getItem(V2_KEY)).toBe(stored);
  });

  it("records nothing new when the stored payload is write-protected", () => {
    const raw = JSON.stringify({ ...preTrackV2Body(), schemaVersion: 99 });
    localStorage.setItem(V2_KEY, raw);
    const setItem = vi.spyOn(localStorage, "setItem");

    recordGameResult("shape-sorter", 5, 1);
    recordLimitHit("p1");

    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
    expect(localStorage.getItem(V2_KEY)).toBe(raw);
  });
});
