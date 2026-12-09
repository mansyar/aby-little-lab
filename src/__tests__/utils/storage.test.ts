import { afterEach, beforeEach, vi } from "vitest";
import { createDefaultInsights } from "../../game/insightsLogic";
import { endPlaySession, startPlaySession, todayKey } from "../../game/playTimeLogic";
import { createDefaultStickers } from "../../game/profileLogic";
import { createDefaultProgressMap } from "../../game/progressLogic";
import type { AppStorage, CrashEntry, GameId, Profile, ProfileV2 } from "../../types";
import { MAX_PROFILES } from "../../types";
import { breakStorage, repairStorage } from "../helpers/throwingStorage";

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
  clearParentGuideSeen,
  deleteProfile,
  earnSticker,
  exportSave,
  getActiveProfile,
  getAdaptiveBandShift,
  getAvailableAvatars,
  getDiagnostics,
  getPlayTime,
  getProfiles,
  getProgress,
  getSettings,
  hasSeenParentGuide,
  hasSticker,
  isPersistenceDegraded,
  markParentGuideSeen,
  recordCrash,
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

/**
 * The migration-input view of the current state — the active profile's
 * stickers plus the device-global settings. The legacy `load()` export is
 * retired (FR-5); reads go through the granular API instead.
 */
function readActiveState() {
  return { stickers: getActiveProfile().stickers, settings: getSettings() };
}

const GAME_IDS: GameId[] = [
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
];

describe("Storage utilities", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe("storage reads", () => {
    it("serves default stickers and settings when storage is empty", () => {
      const result = readActiveState();

      for (const gameId of GAME_IDS) {
        expect(result.stickers[gameId]).toEqual({
          earned: false,
          earnedAt: null,
        });
      }

      expect(result.settings.bgmEnabled).toBe(true);
      expect(result.settings.sfxEnabled).toBe(true);
    });

    it("serves default stickers and settings when storage contains invalid JSON", () => {
      localStorage.setItem(V1_KEY, "invalid-json");
      const result = readActiveState();

      expect(result.stickers["shape-sorter"].earned).toBe(false);
      expect(result.settings.bgmEnabled).toBe(true);
    });

    it("migrates an older save that predates a game by backfilling default sticker entries", () => {
      // Simulate a save from before Game 7 shipped: no "pattern-builder" key.
      const oldSave = {
        stickers: {
          "shape-sorter": { earned: true, earnedAt: "2026-07-28T00:00:00.000Z" },
          "animal-trace": { earned: false, earnedAt: null },
          "pop-freeze": { earned: false, earnedAt: null },
          "shadow-match": { earned: false, earnedAt: null },
          "musical-memory": { earned: false, earnedAt: null },
          "big-small": { earned: false, earnedAt: null },
        },
        settings: { bgmEnabled: false, sfxEnabled: true },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      // The new game gets a fresh unearned entry instead of crashing.
      expect(result.stickers["pattern-builder"]).toEqual({
        earned: false,
        earnedAt: null,
      });
      // Existing progress and settings are preserved.
      expect(result.stickers["shape-sorter"].earned).toBe(true);
      expect(result.stickers["shape-sorter"].earnedAt).toBe("2026-07-28T00:00:00.000Z");
      expect(result.settings.bgmEnabled).toBe(false);
      expect(result.settings.sfxEnabled).toBe(true);
    });

    it("migrates a save from before Game 8 by backfilling the alphabet-match sticker entry", () => {
      // Simulate a save from before Game 8 shipped: no "alphabet-match" key.
      const oldSave = {
        stickers: {
          "shape-sorter": { earned: true, earnedAt: "2026-07-28T00:00:00.000Z" },
          "animal-trace": { earned: false, earnedAt: null },
          "pop-freeze": { earned: false, earnedAt: null },
          "shadow-match": { earned: false, earnedAt: null },
          "musical-memory": { earned: false, earnedAt: null },
          "big-small": { earned: false, earnedAt: null },
          "pattern-builder": { earned: true, earnedAt: "2026-08-01T00:00:00.000Z" },
        },
        settings: { bgmEnabled: true, sfxEnabled: false },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      expect(result.stickers["alphabet-match"]).toEqual({
        earned: false,
        earnedAt: null,
      });
      // Existing progress and settings are preserved.
      expect(result.stickers["pattern-builder"].earned).toBe(true);
      expect(result.stickers["shape-sorter"].earned).toBe(true);
      expect(result.settings.bgmEnabled).toBe(true);
      expect(result.settings.sfxEnabled).toBe(false);
    });

    it("migrates a save from before the word games by backfilling word-match and word-builder sticker entries", () => {
      // Simulate a save from before Games 9 & 10 shipped: no word ids.
      const oldSave = {
        stickers: {
          "shape-sorter": { earned: true, earnedAt: "2026-07-28T00:00:00.000Z" },
          "animal-trace": { earned: false, earnedAt: null },
          "pop-freeze": { earned: false, earnedAt: null },
          "shadow-match": { earned: false, earnedAt: null },
          "musical-memory": { earned: false, earnedAt: null },
          "big-small": { earned: false, earnedAt: null },
          "pattern-builder": { earned: false, earnedAt: null },
          "alphabet-match": { earned: true, earnedAt: "2026-08-02T00:00:00.000Z" },
        },
        settings: { bgmEnabled: false, sfxEnabled: false },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      expect(result.stickers["word-match"]).toEqual({ earned: false, earnedAt: null });
      expect(result.stickers["word-builder"]).toEqual({ earned: false, earnedAt: null });
      // Existing progress and settings are preserved.
      expect(result.stickers["alphabet-match"].earned).toBe(true);
      expect(result.stickers["shape-sorter"].earned).toBe(true);
      expect(result.settings.bgmEnabled).toBe(false);
      expect(result.settings.sfxEnabled).toBe(false);
    });

    it("migrates a save from before Game 13 by backfilling the more-less sticker entry", () => {
      // Simulate a save from before More or Less shipped: no "more-less" key.
      const oldSave = {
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
          "how-many": { earned: false, earnedAt: null },
          "first-sounds": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
        },
        settings: { bgmEnabled: true, sfxEnabled: false },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      // The new game gets a fresh unearned entry instead of crashing.
      expect(result.stickers["more-less"]).toEqual({ earned: false, earnedAt: null });
      // Existing progress and settings are preserved.
      expect(result.stickers["first-sounds"].earned).toBe(true);
      expect(result.settings.bgmEnabled).toBe(true);
      expect(result.settings.sfxEnabled).toBe(false);
    });

    it("migrates a save from before Game 14 by backfilling the odd-one-out sticker entry", () => {
      // Simulate a save from before Odd One Out shipped: no "odd-one-out" key.
      const oldSave = {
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
          "how-many": { earned: false, earnedAt: null },
          "first-sounds": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
          "more-less": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
        },
        settings: { bgmEnabled: true, sfxEnabled: false },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      // The new game gets a fresh unearned entry instead of crashing.
      expect(result.stickers["odd-one-out"]).toEqual({ earned: false, earnedAt: null });
      // Existing progress and settings are preserved.
      expect(result.stickers["more-less"].earned).toBe(true);
      expect(result.stickers["first-sounds"].earned).toBe(true);
      expect(result.settings.bgmEnabled).toBe(true);
      expect(result.settings.sfxEnabled).toBe(false);
    });

    it("migrates a save from before Game 15 by backfilling the color-match sticker entry", () => {
      // Simulate a save from before Color Match shipped: no "color-match" key.
      const oldSave = {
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
          "how-many": { earned: false, earnedAt: null },
          "first-sounds": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
          "more-less": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
          "odd-one-out": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
        },
        settings: { bgmEnabled: true, sfxEnabled: false },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      // The new game gets a fresh unearned entry instead of crashing.
      expect(result.stickers["color-match"]).toEqual({ earned: false, earnedAt: null });
      // Existing progress and settings are preserved.
      expect(result.stickers["odd-one-out"].earned).toBe(true);
      expect(result.stickers["more-less"].earned).toBe(true);
      expect(result.settings.bgmEnabled).toBe(true);
      expect(result.settings.sfxEnabled).toBe(false);
    });

    it("migrates a save from before Game 20 by backfilling the number-order sticker entry", () => {
      // Simulate a save from before Number Order shipped: no "number-order" key.
      const oldSave = {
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
          "how-many": { earned: false, earnedAt: null },
          "first-sounds": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
          "more-less": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
          "odd-one-out": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
          "color-match": { earned: true, earnedAt: "2026-08-08T00:00:00.000Z" },
          "add-it-up": { earned: false, earnedAt: null },
          "take-away": { earned: false, earnedAt: null },
          "memory-match": { earned: false, earnedAt: null },
          "decode-it": { earned: true, earnedAt: "2026-08-28T00:00:00.000Z" },
        },
        settings: { bgmEnabled: true, sfxEnabled: false },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      // The new game gets a fresh unearned entry instead of crashing.
      expect(result.stickers["number-order"]).toEqual({ earned: false, earnedAt: null });
      // Existing progress and settings are preserved.
      expect(result.stickers["decode-it"].earned).toBe(true);
      expect(result.stickers["shape-sorter"].earned).toBe(true);
      expect(result.settings.bgmEnabled).toBe(true);
      expect(result.settings.sfxEnabled).toBe(false);
    });

    it("migrates a save from before Game 21 by backfilling the feelings-faces sticker entry", () => {
      // Simulate a save from before Feelings Faces shipped: every Game 20 key
      // is present, but there is no "feelings-faces" entry.
      const gameTwentyIds: GameId[] = [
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
      ];
      const oldSave = {
        stickers: Object.fromEntries(
          gameTwentyIds.map((gameId) => [gameId, { earned: false, earnedAt: null }]),
        ),
        settings: { bgmEnabled: true, sfxEnabled: true },
      };
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const result = readActiveState();

      // The new game gets a fresh unearned entry instead of crashing.
      expect(result.stickers["feelings-faces"]).toEqual({ earned: false, earnedAt: null });
      // Existing entries are preserved.
      for (const gameId of gameTwentyIds) {
        expect(result.stickers[gameId]).toEqual({ earned: false, earnedAt: null });
      }
    });

    it("backfills story-order on a v2 save written before the game exists", () => {
      // A save from the 21-game era: no story-order sticker or progress row.
      const profile = {
        id: "p1",
        avatarId: "cat",
        createdAt: "2026-09-01T00:00:00.000Z",
        stickers: {
          "shape-sorter": { earned: true, earnedAt: "2026-09-02T00:00:00.000Z" },
          "feelings-faces": { earned: true, earnedAt: "2026-09-03T00:00:00.000Z" },
        },
        playTime: { limitMinutes: null, usedMinutes: 0, lastUsedDate: todayKey(FIXED_NOW) },
        progress: {
          "shape-sorter": {
            plays: 4,
            wins: 2,
            correct: 9,
            wrong: 1,
            lastPlayedAt: "2026-09-02T00:00:00.000Z",
            recent: [true],
          },
        },
      };
      localStorage.setItem(
        V2_KEY,
        JSON.stringify({
          activeProfileId: "p1",
          profiles: [profile],
          settings: { bgmEnabled: true, sfxEnabled: true, preferredVoiceURI: null },
        }),
      );

      const result = readActiveState();

      expect(result.stickers["story-order"]).toEqual({ earned: false, earnedAt: null });
      expect(hasSticker("story-order")).toBe(false);
      // Existing stickers and progress survive the backfill.
      expect(result.stickers["shape-sorter"].earned).toBe(true);
      expect(result.stickers["feelings-faces"].earned).toBe(true);
      expect(getProgress()["shape-sorter"].wins).toBe(2);
      expect(getProgress()["story-order"]).toEqual({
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

  describe("v1 migration input", () => {
    it("migrates a v1 AppStorage save: its stickers become the active profile's and its settings are global", () => {
      const data: AppStorage = {
        stickers: {
          ...createDefaultStickers(),
          "shape-sorter": { earned: true, earnedAt: "2026-07-28T00:00:00.000Z" },
          "animal-trace": { earned: false, earnedAt: null },
          "pop-freeze": { earned: false, earnedAt: null },
          "shadow-match": { earned: false, earnedAt: null },
          "musical-memory": { earned: false, earnedAt: null },
          "big-small": { earned: false, earnedAt: null },
          "pattern-builder": { earned: false, earnedAt: null },
          "alphabet-match": { earned: false, earnedAt: null },
        },
        settings: {
          bgmEnabled: false,
          sfxEnabled: true,
          preferredVoiceURI: null,
          adaptiveDifficulty: true,
          parentGuideSeen: false,
          diagnostics: [],
        },
      };

      // The v1 save is the migration input: stage it on the v1 key and let
      // the one-time v1→v2 migration place it.
      localStorage.setItem(V1_KEY, JSON.stringify(data));

      const result = readActiveState();

      // The migrated v2 payload: the provided stickers become the ACTIVE profile's.
      const stored = localStorage.getItem(V2_KEY);
      expect(stored).not.toBeNull();
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        const active = parsed.profiles.find((p: { id: string }) => p.id === parsed.activeProfileId);
        expect(active.stickers["shape-sorter"].earned).toBe(true);
        expect(active.stickers["shape-sorter"].earnedAt).toBe("2026-07-28T00:00:00.000Z");
        expect(parsed.settings.bgmEnabled).toBe(false);
      }

      expect(result.stickers["shape-sorter"].earned).toBe(true);
      expect(result.stickers["shape-sorter"].earnedAt).toBe("2026-07-28T00:00:00.000Z");
      expect(result.stickers["animal-trace"].earned).toBe(false);
      expect(result.settings.bgmEnabled).toBe(false);
      expect(result.settings.sfxEnabled).toBe(true);
    });
  });

  describe("earnSticker", () => {
    it("sets earned to true and earnedAt to a valid ISO timestamp", () => {
      earnSticker("shape-sorter");

      const result = readActiveState();
      const sticker = result.stickers["shape-sorter"];
      expect(sticker.earned).toBe(true);
      expect(sticker.earnedAt).not.toBeNull();

      if (sticker.earnedAt !== null) {
        expect(new Date(sticker.earnedAt).getTime()).not.toBeNaN();
      }
    });

    it("does not affect other stickers", () => {
      earnSticker("animal-trace");

      const result = readActiveState();
      expect(result.stickers["animal-trace"].earned).toBe(true);
      expect(result.stickers["shape-sorter"].earned).toBe(false);
      expect(result.stickers["big-small"].earned).toBe(false);
    });

    it("earns the word games' stickers", () => {
      earnSticker("word-match");
      earnSticker("word-builder");

      const result = readActiveState();
      expect(result.stickers["word-match"].earned).toBe(true);
      expect(result.stickers["word-builder"].earned).toBe(true);
      expect(result.stickers["alphabet-match"].earned).toBe(false);
    });
  });

  describe("hasSticker", () => {
    it("returns false for an unearned sticker", () => {
      expect(hasSticker("shape-sorter")).toBe(false);
    });

    it("returns true after earning a sticker", () => {
      earnSticker("shape-sorter");
      expect(hasSticker("shape-sorter")).toBe(true);
    });
  });

  describe("getSettings", () => {
    it("returns default settings with bgmEnabled and sfxEnabled both true", () => {
      const settings = getSettings();
      expect(settings.bgmEnabled).toBe(true);
      expect(settings.sfxEnabled).toBe(true);
    });

    it("defaults adaptive difficulty to enabled", () => {
      expect(getSettings().adaptiveDifficulty).toBe(true);
    });
  });

  describe("updateSettings", () => {
    it("updates bgmEnabled while preserving sfxEnabled", () => {
      updateSettings({ bgmEnabled: false });
      const settings = getSettings();
      expect(settings.bgmEnabled).toBe(false);
      expect(settings.sfxEnabled).toBe(true);
    });

    it("updates sfxEnabled while preserving bgmEnabled", () => {
      updateSettings({ sfxEnabled: false });
      const settings = getSettings();
      expect(settings.sfxEnabled).toBe(false);
      expect(settings.bgmEnabled).toBe(true);
    });

    it("updates both settings simultaneously", () => {
      updateSettings({ bgmEnabled: false, sfxEnabled: false });
      const settings = getSettings();
      expect(settings.bgmEnabled).toBe(false);
      expect(settings.sfxEnabled).toBe(false);
    });

    it("persists settings to localStorage", () => {
      updateSettings({ bgmEnabled: false });
      const result = readActiveState();
      expect(result.settings.bgmEnabled).toBe(false);
    });

    it("persists the adaptive difficulty toggle while preserving audio settings", () => {
      updateSettings({ adaptiveDifficulty: false });
      let settings = getSettings();
      expect(settings.adaptiveDifficulty).toBe(false);
      expect(settings.bgmEnabled).toBe(true);
      expect(settings.sfxEnabled).toBe(true);

      updateSettings({ adaptiveDifficulty: true });
      settings = getSettings();
      expect(settings.adaptiveDifficulty).toBe(true);
    });
  });

  describe("parent guide seen flag", () => {
    /** The raw stored v2 payload, for asserting what was actually persisted. */
    function storedPayload(): Record<string, { parentGuideSeen?: unknown }> {
      const raw = localStorage.getItem(V2_KEY);
      expect(raw).not.toBeNull();
      return JSON.parse(raw as string) as Record<string, { parentGuideSeen?: unknown }>;
    }

    it("defaults to unseen on a fresh install", () => {
      expect(hasSeenParentGuide()).toBe(false);
      expect(getSettings().parentGuideSeen).toBe(false);
    });

    it("marks seen and persists the flag across a reload", async () => {
      markParentGuideSeen();

      expect(hasSeenParentGuide()).toBe(true);
      expect(storedPayload().settings.parentGuideSeen).toBe(true);

      vi.resetModules();
      const fresh = await import("../../utils/storage");
      expect(fresh.hasSeenParentGuide()).toBe(true);
    });

    it("clears the flag so the guidance can be shown again", () => {
      markParentGuideSeen();
      clearParentGuideSeen();

      expect(hasSeenParentGuide()).toBe(false);
      expect(storedPayload().settings.parentGuideSeen).toBe(false);
    });

    it("is device-level: marking it for one profile covers every profile", () => {
      markParentGuideSeen();
      addProfile("dog");

      expect(getActiveProfile().avatarId).toBe("dog");
      expect(hasSeenParentGuide()).toBe(true);
    });

    it("reads a legacy save without the field as unseen, and stamps it on the next write", () => {
      // Materialize a current payload, then strip the flag to stand in for
      // a save written before the guidance existed.
      getSettings();
      const legacy = storedPayload();
      const settings: Record<string, unknown> = { ...legacy.settings };
      delete settings.parentGuideSeen;
      localStorage.setItem(V2_KEY, JSON.stringify({ ...legacy, settings }));

      expect(hasSeenParentGuide()).toBe(false);
      expect(getSettings().parentGuideSeen).toBe(false);

      markParentGuideSeen();
      expect(storedPayload().settings.parentGuideSeen).toBe(true);
    });

    it("reads a hand-edited non-boolean flag as unseen instead of trusting it", () => {
      getSettings();
      const stored = storedPayload();
      const settings = { ...stored.settings, parentGuideSeen: "yes" };
      localStorage.setItem(V2_KEY, JSON.stringify({ ...stored, settings }));

      expect(hasSeenParentGuide()).toBe(false);
      expect(getSettings().parentGuideSeen).toBe(false);
    });
  });

  describe("crash log", () => {
    /** One entry, as `toCrashEntry` would build it for a thrown Error. */
    function crashEntry(overrides: Partial<CrashEntry> = {}): CrashEntry {
      return {
        at: "2026-08-05T11:59:00.000Z",
        kind: "error",
        message: "boom",
        stack: "Error: boom\n    at create (GameScene.ts:12:9)",
        ...overrides,
      };
    }

    /**
     * A payload written before this track: a complete, normalized v2 body whose
     * settings block simply has no `diagnostics` key at all.
     */
    function preTrackPayload(): string {
      return JSON.stringify({
        activeProfileId: "p1",
        profiles: [
          {
            id: "p1",
            avatarId: "cat",
            createdAt: "2026-08-04T00:00:00.000Z",
            stickers: createDefaultStickers(),
            playTime: { limitMinutes: null, usedMinutes: 0, lastUsedDate: todayKey(FIXED_NOW) },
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
      });
    }

    it("starts empty on a save that has never crashed", () => {
      expect(getDiagnostics()).toEqual([]);
    });

    it("records an entry and hands back a copy, never the live array", () => {
      const entry = crashEntry();
      recordCrash(entry);

      const first = getDiagnostics();
      expect(first).toEqual([entry]);

      // A caller that edits what it was given cannot reach the cache.
      first.push(crashEntry({ message: "not really recorded" }));
      first.length = 0;
      expect(getDiagnostics()).toEqual([entry]);
    });

    it("keeps the newest twenty, oldest first, through repeated crashes", () => {
      for (let index = 0; index < 25; index += 1) {
        recordCrash(crashEntry({ message: `crash ${index}` }));
      }

      const log = getDiagnostics();
      expect(log).toHaveLength(20);
      expect(log[0].message).toBe("crash 5");
      expect(log[19].message).toBe("crash 24");
    });

    it("survives a profile deletion and a progress reset", () => {
      addProfile("dog");
      const entry = crashEntry();
      recordCrash(entry);

      resetProgress();
      deleteProfile("p2");

      expect(getDiagnostics()).toEqual([entry]);
    });

    it("loads a payload written before the log existed with an empty log", () => {
      localStorage.setItem(V2_KEY, preTrackPayload());

      expect(getDiagnostics()).toEqual([]);
      expect(isPersistenceDegraded()).toBe(false);

      // The next write stamps the field in and persists normally.
      updateSettings({ bgmEnabled: false });
      const stored = localStorage.getItem(V2_KEY);
      expect(stored).not.toBeNull();
      if (stored === null) return;
      const parsed = JSON.parse(stored);
      expect(parsed.settings.diagnostics).toEqual([]);
      expect(parsed.schemaVersion).toBe(1);
      expect(parsed.settings.bgmEnabled).toBe(false);
    });

    it("re-caps a hand-edited log on read", () => {
      const body = JSON.parse(preTrackPayload());
      const entries = Array.from({ length: 25 }, (_, index) =>
        crashEntry({ message: `edited ${index}` }),
      );
      localStorage.setItem(
        V2_KEY,
        JSON.stringify({
          ...body,
          settings: { ...body.settings, diagnostics: [...entries, { nonsense: true }] },
        }),
      );

      const log = getDiagnostics();
      expect(log).toHaveLength(20);
      expect(log[0].message).toBe("edited 5");
      expect(log[19].message).toBe("edited 24");
    });

    it("keeps a refused write in memory and persists it once the store accepts writes (AC-4)", () => {
      const entry = crashEntry({ message: "the crash that lost storage" });
      breakStorage(["setItem"], "QuotaExceededError");

      expect(() => recordCrash(entry)).not.toThrow();

      // Still readable for the rest of the session…
      expect(getDiagnostics()).toEqual([entry]);
      expect(isPersistenceDegraded()).toBe(true);

      // …and the next accepted save writes the whole state, log included.
      repairStorage();
      updateSettings({ sfxEnabled: false });

      expect(isPersistenceDegraded()).toBe(false);
      const stored = localStorage.getItem(V2_KEY);
      expect(stored).not.toBeNull();
      if (stored === null) return;
      expect(JSON.parse(stored).settings.diagnostics).toEqual([entry]);
    });

    it("records into memory only, and leaves the bytes untouched, for a future-version payload (AC-3)", () => {
      const body = JSON.parse(preTrackPayload());
      const raw = JSON.stringify({ ...body, schemaVersion: 99 });
      localStorage.setItem(V2_KEY, raw);

      const entry = crashEntry({ message: "recorded while write-protected" });
      expect(() => recordCrash(entry)).not.toThrow();

      expect(getDiagnostics()).toEqual([entry]);
      // FR-4: the protected bytes are never rewritten, not even by a crash.
      expect(localStorage.getItem(V2_KEY)).toBe(raw);
    });
  });

  describe("resetProgress", () => {
    it("clears every sticker while preserving audio settings", () => {
      earnSticker("shape-sorter");
      earnSticker("pattern-builder");
      updateSettings({ bgmEnabled: false });

      resetProgress();

      const result = readActiveState();
      for (const gameId of GAME_IDS) {
        expect(result.stickers[gameId]).toEqual({ earned: false, earnedAt: null });
      }
      expect(result.settings.bgmEnabled).toBe(false);
      expect(result.settings.sfxEnabled).toBe(true);
    });

    it("persists the cleared sticker collection to localStorage", () => {
      earnSticker("shape-sorter");

      resetProgress();

      const stored = localStorage.getItem(V2_KEY);
      expect(stored).not.toBeNull();
      if (stored !== null) {
        const parsed = JSON.parse(stored) as {
          activeProfileId: string;
          profiles: Array<{ id: string; stickers: Record<string, unknown> }>;
        };
        const active = parsed.profiles.find((p) => p.id === parsed.activeProfileId);
        expect(active?.stickers["shape-sorter"]).toEqual({ earned: false, earnedAt: null });
      }
    });

    it("handles corrupt storage without throwing", () => {
      localStorage.setItem(V1_KEY, "invalid-json");

      expect(() => resetProgress()).not.toThrow();

      const result = readActiveState();
      for (const gameId of GAME_IDS) {
        expect(result.stickers[gameId]).toEqual({ earned: false, earnedAt: null });
      }
    });
  });

  describe("profiles", () => {
    it("migrates a v1 save into profile p1 with stickers and settings preserved", () => {
      const oldSave = {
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
      localStorage.setItem(V1_KEY, JSON.stringify(oldSave));

      const profiles = getProfiles();
      expect(profiles).toHaveLength(1);
      expect(profiles[0]).toMatchObject({ id: "p1", avatarId: "cat" });
      expect(profiles[0].stickers["shape-sorter"].earned).toBe(true);
      expect(getSettings()).toEqual({
        bgmEnabled: false,
        sfxEnabled: true,
        preferredVoiceURI: null,
        adaptiveDifficulty: true,
        parentGuideSeen: false,
        diagnostics: [],
      });
    });

    it("keeps the v1 key untouched after migration", () => {
      localStorage.setItem(V1_KEY, JSON.stringify(v1OnlySave()));

      readActiveState();

      expect(localStorage.getItem(V1_KEY)).not.toBeNull();
      expect(localStorage.getItem(V2_KEY)).not.toBeNull();
    });

    it("creates a fresh default profile on a new install", () => {
      const profiles = getProfiles();
      expect(profiles).toHaveLength(1);
      expect(profiles[0].id).toBe("p1");
      expect(profiles[0].avatarId).toBe("cat");
      expect(getActiveProfile().id).toBe("p1");
    });

    it("addProfile creates a new active profile with no stickers", () => {
      addProfile("dog");

      expect(getProfiles()).toHaveLength(2);
      const active = getActiveProfile();
      expect(active.avatarId).toBe("dog");
      expect(active.stickers["shape-sorter"].earned).toBe(false);
    });

    it("addProfile returns null for a duplicate avatar", () => {
      expect(addProfile("cat")).toBeNull();
    });

    it("keeps stickers strictly per profile", () => {
      addProfile("dog");
      earnSticker("shape-sorter");

      expect(hasSticker("shape-sorter")).toBe(true);
      expect(getActiveProfile().id).toBe("p2");

      switchProfile("p1");
      expect(hasSticker("shape-sorter")).toBe(false);
      expect(getActiveProfile().id).toBe("p1");
    });

    it("switchProfile returns false for an unknown profile id", () => {
      expect(switchProfile("nope")).toBe(false);
      expect(getActiveProfile().id).toBe("p1");
    });

    it("resetProgress clears only the active profile's stickers", () => {
      addProfile("dog");
      earnSticker("shape-sorter");
      switchProfile("p1");
      earnSticker("animal-trace");

      resetProgress();

      expect(hasSticker("animal-trace")).toBe(false);
      switchProfile("p2");
      expect(hasSticker("shape-sorter")).toBe(true);
    });

    it("deleteProfile falls back to the first remaining profile when active is deleted", () => {
      addProfile("dog");
      deleteProfile("p2");

      expect(getProfiles()).toHaveLength(1);
      expect(getActiveProfile().id).toBe("p1");
    });

    it("deleteProfile recreates a fresh default when the last profile is deleted", () => {
      earnSticker("shape-sorter");
      deleteProfile("p1");

      expect(getProfiles()).toHaveLength(1);
      expect(getActiveProfile().id).toBe("p1");
      expect(hasSticker("shape-sorter")).toBe(false);
    });

    it("getAvailableAvatars excludes avatars in use", () => {
      addProfile("dog");
      addProfile("frog");
      expect(getAvailableAvatars()).toEqual(["pig", "duck", "bear"]);
    });
  });

  describe("play time", () => {
    it("returns an unlimited default play time on a fresh install", () => {
      const playTime = getPlayTime();
      expect(playTime.limitMinutes).toBeNull();
      expect(playTime.usedMinutes).toBe(0);
      expect(playTime.lastUsedDate).toBe(todayKey(FIXED_NOW));
    });

    it("migrates a v1 save with an unlimited default play time", () => {
      localStorage.setItem(V1_KEY, JSON.stringify(v1OnlySave()));
      readActiveState();

      const playTime = getPlayTime("p1");
      expect(playTime.limitMinutes).toBeNull();
      expect(playTime.usedMinutes).toBe(0);
    });

    it("backfills play time on a v2 save from before the feature", () => {
      localStorage.setItem(
        V2_KEY,
        JSON.stringify({
          activeProfileId: "p1",
          profiles: [
            { id: "p1", avatarId: "cat", createdAt: "2026-08-04T00:00:00.000Z", stickers: {} },
          ],
          settings: { bgmEnabled: true, sfxEnabled: true },
        }),
      );

      const playTime = getPlayTime("p1");
      expect(playTime.limitMinutes).toBeNull();
      expect(playTime.usedMinutes).toBe(0);
    });

    it("setPlayTimeLimit persists a per-profile limit", () => {
      setPlayTimeLimit("p1", 30);
      expect(getPlayTime("p1").limitMinutes).toBe(30);
    });

    it("clears a limit when set to null", () => {
      setPlayTimeLimit("p1", 30);
      setPlayTimeLimit("p1", null);
      expect(getPlayTime("p1").limitMinutes).toBeNull();
    });

    it("recordPlayTime accrues usage on the profile", () => {
      setPlayTimeLimit("p1", 30);
      recordPlayTime("p1", 12);
      recordPlayTime("p1", 3);
      expect(getPlayTime("p1").usedMinutes).toBe(15);
    });

    it("keeps play time strictly per profile", () => {
      setPlayTimeLimit("p1", 30);
      addProfile("dog"); // p2 becomes active

      recordPlayTime("p2", 5);
      expect(getPlayTime().usedMinutes).toBe(5);
      expect(getPlayTime("p1").usedMinutes).toBe(0);
      expect(getPlayTime("p1").limitMinutes).toBe(30);
      expect(getPlayTime("p2").limitMinutes).toBeNull();
    });

    it("resets usage to zero when the day rolls over", () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
      localStorage.setItem(
        V2_KEY,
        JSON.stringify({
          activeProfileId: "p1",
          profiles: [
            {
              id: "p1",
              avatarId: "cat",
              createdAt: "2026-08-04T00:00:00.000Z",
              stickers: {},
              playTime: { limitMinutes: 30, usedMinutes: 25, lastUsedDate: yesterdayKey },
            },
          ],
          settings: { bgmEnabled: true, sfxEnabled: true },
        }),
      );

      const playTime = getPlayTime("p1");
      expect(playTime.usedMinutes).toBe(0);
      expect(playTime.lastUsedDate).toBe(todayKey(FIXED_NOW));
      expect(playTime.limitMinutes).toBe(30);
    });

    it("banks a page-exit flush through recordPlayTime", () => {
      setPlayTimeLimit("p1", 30);
      startPlaySession("p1", Date.now() - 2.5 * 60 * 1000);

      window.dispatchEvent(new Event("pagehide"));

      expect(getPlayTime("p1").usedMinutes).toBe(3);
      expect(endPlaySession()).toBeNull();
    });
  });
});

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

describe("v2 state cache (memoization)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns the identical normalized state for consecutive reads of unchanged storage", () => {
    // First read parses + normalizes; a second read must reuse the cached
    // state (same object identity) instead of re-parsing localStorage.
    const first = getProfiles();
    const second = getProfiles();
    expect(second).toBe(first);
    expect(getSettings()).toBe(getSettings());
  });

  it("reflects writes immediately: reads after updateSettings return the new state", () => {
    const before = getSettings();

    updateSettings({ sfxEnabled: false });

    const after = getSettings();
    expect(after.sfxEnabled).toBe(false);
    expect(after.bgmEnabled).toBe(true);
    expect(after).not.toBe(before);
  });

  it("writes update the cached state (write-through)", () => {
    getSettings(); // prime the cache

    earnSticker("shape-sorter");
    updateSettings({ bgmEnabled: false });

    expect(getSettings().bgmEnabled).toBe(false);
    expect(hasSticker("shape-sorter")).toBe(true);
  });

  it("detects an external localStorage write and re-reads it", () => {
    getSettings(); // prime the cache

    localStorage.setItem(
      V2_KEY,
      JSON.stringify({
        activeProfileId: "p1",
        profiles: [
          { id: "p1", avatarId: "cat", createdAt: "2026-08-04T00:00:00.000Z", stickers: {} },
        ],
        settings: { bgmEnabled: true, sfxEnabled: false },
      }),
    );

    expect(getSettings().sfxEnabled).toBe(false);
    expect(getSettings().bgmEnabled).toBe(true);
  });

  it("re-migrates a fresh default when the v2 key is removed externally", () => {
    earnSticker("shape-sorter"); // prime the cache with an earned sticker
    expect(hasSticker("shape-sorter")).toBe(true);

    localStorage.removeItem(V2_KEY);

    expect(hasSticker("shape-sorter")).toBe(false);
    expect(getActiveProfile().id).toBe("p1");
  });

  it("falls back to defaults when the stored v2 JSON becomes corrupt after a cached read", () => {
    getSettings(); // prime the cache

    localStorage.setItem(V2_KEY, "not-json");

    expect(() => getSettings()).not.toThrow();
    expect(getSettings().bgmEnabled).toBe(true);
    expect(getSettings().sfxEnabled).toBe(true);
  });

  it("keeps reads consistent across a mutate-decline (declined writes leave the cache valid)", () => {
    // switchProfile with an unknown id declines (returns false, persists nothing).
    expect(switchProfile("nope")).toBe(false);

    // The cached state must remain the real state, not the declined proposal.
    expect(getActiveProfile().id).toBe("p1");
    expect(getSettings().sfxEnabled).toBe(true);
  });
});

describe("schema versioning", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  /**
   * A fully normalized legacy v2 body (the shape every build before schema
   * versioning wrote): complete sticker keys, complete progress map, play
   * time keyed to today, and the full settings block — so normalizing it is
   * the identity and the stamp is the only change the next write makes.
   */
  function legacyV2Body() {
    return {
      activeProfileId: "p1",
      profiles: [
        {
          id: "p1",
          avatarId: "cat",
          createdAt: "2026-08-04T00:00:00.000Z",
          stickers: {
            ...createDefaultStickers(),
            "animal-trace": { earned: true, earnedAt: "2026-09-01T00:00:00.000Z" },
          },
          playTime: { limitMinutes: 30, usedMinutes: 5, lastUsedDate: todayKey(FIXED_NOW) },
          progress: createDefaultProgressMap(),
          activity: [],
        },
      ],
      settings: {
        bgmEnabled: false,
        sfxEnabled: true,
        preferredVoiceURI: null,
        adaptiveDifficulty: true,
      },
    };
  }

  /** Serializes a v2 body with an explicit schemaVersion (omit = unstamped). */
  function storedV2(body: object, schemaVersion?: unknown): string {
    return JSON.stringify(schemaVersion === undefined ? body : { ...body, schemaVersion });
  }

  it("stamps a fresh write with schemaVersion 1", () => {
    updateSettings({ bgmEnabled: false });

    const stored = localStorage.getItem(V2_KEY);
    expect(stored).not.toBeNull();
    if (stored === null) return;
    expect(JSON.parse(stored).schemaVersion).toBe(1);
  });

  it("classifies a legacy unstamped payload as version 1 and stamps it on the next write", () => {
    const body = legacyV2Body();
    localStorage.setItem(V2_KEY, JSON.stringify(body));

    // The implicit-v1 payload reads normally: its stored progress survives.
    expect(hasSticker("animal-trace")).toBe(true);
    expect(getSettings().bgmEnabled).toBe(false);

    switchProfile("p1"); // a persisting no-op write

    const stored = localStorage.getItem(V2_KEY);
    expect(stored).not.toBeNull();
    if (stored === null) return;
    const parsed = JSON.parse(stored);
    expect(parsed.schemaVersion).toBe(1);
    // The stamp, the backfilled insights record and the Gentle pace are the
    // only changes to the profiles; in settings the crash log and the
    // parent-guide seen flag are additive fields backfilled on read. Every
    // other field is untouched.
    expect(parsed).toEqual({
      ...body,
      profiles: [
        {
          ...body.profiles[0],
          insights: createDefaultInsights(),
          narrationPace: "gentle",
        },
      ],
      settings: { ...body.settings, diagnostics: [], parentGuideSeen: false },
      schemaVersion: 1,
    });
  });

  it("stamps the migrated v2 payload when a v1-only install first migrates", () => {
    localStorage.setItem(V1_KEY, JSON.stringify(v1OnlySave()));

    readActiveState();

    const stored = localStorage.getItem(V2_KEY);
    expect(stored).not.toBeNull();
    if (stored === null) return;
    expect(JSON.parse(stored).schemaVersion).toBe(1);
    // The migration itself is untouched: v1 progress survives, v1 key stays.
    expect(hasSticker("shape-sorter")).toBe(true);
    expect(localStorage.getItem(V1_KEY)).not.toBeNull();
  });

  it("reads a payload stamped with the known version normally", () => {
    localStorage.setItem(V2_KEY, storedV2(legacyV2Body(), 1));

    expect(hasSticker("animal-trace")).toBe(true);
    expect(getSettings().bgmEnabled).toBe(false);
  });

  it("pins the version-1 identity migrate step", () => {
    const body = legacyV2Body();
    localStorage.setItem(V2_KEY, storedV2(body, 1));

    // The known-version payload passes through the version-1 (identity) step:
    // every stored field reads back exactly as stored — the template a future
    // version's migrate step must preserve. The crash log is the one field this
    // track adds, and it backfills empty rather than changing a stored value.
    expect(getActiveProfile().stickers["animal-trace"]).toEqual({
      earned: true,
      earnedAt: "2026-09-01T00:00:00.000Z",
    });
    expect(getActiveProfile().playTime).toEqual({
      limitMinutes: 30,
      usedMinutes: 5,
      lastUsedDate: todayKey(FIXED_NOW),
    });
    expect(getSettings()).toEqual({ ...body.settings, diagnostics: [], parentGuideSeen: false });
  });

  it("serves in-memory defaults for an unknown version and never touches the stored bytes", async () => {
    const raw = storedV2(legacyV2Body(), 99);
    localStorage.setItem(V2_KEY, raw);

    // The unknown payload's data is NOT served; fresh defaults are.
    expect(hasSticker("animal-trace")).toBe(false);
    expect(getSettings()).toEqual({
      bgmEnabled: true,
      sfxEnabled: true,
      preferredVoiceURI: null,
      adaptiveDifficulty: true,
      parentGuideSeen: false,
      diagnostics: [],
    });

    // Mutations apply to the in-memory default state only (A2) and the raw
    // stored bytes stay byte-identical.
    earnSticker("shape-sorter");
    updateSettings({ bgmEnabled: false });
    recordGamePlay("pop-freeze");

    expect(hasSticker("shape-sorter")).toBe(true);
    expect(getSettings().bgmEnabled).toBe(false);
    expect(localStorage.getItem(V2_KEY)).toBe(raw);

    // A fresh session (reload) discards the in-memory mutations: the stored
    // payload is re-classified as unknown and defaults are served again.
    vi.resetModules();
    const fresh = await import("../../utils/storage");
    expect(fresh.hasSticker("shape-sorter")).toBe(false);
    expect(fresh.getSettings().bgmEnabled).toBe(true);
    expect(localStorage.getItem(V2_KEY)).toBe(raw);
  });

  it("never lets the memo cache overwrite a write-protected payload", () => {
    getSettings(); // prime the cache with a good payload

    const raw = storedV2(legacyV2Body(), 99);
    localStorage.setItem(V2_KEY, raw); // external write while the cache is hot

    earnSticker("shape-sorter");
    updateSettings({ sfxEnabled: false });

    expect(localStorage.getItem(V2_KEY)).toBe(raw);
  });

  it("treats a non-number schemaVersion as corrupt and serves fresh defaults", () => {
    for (const version of ["1", null]) {
      localStorage.clear();
      localStorage.setItem(V2_KEY, storedV2(legacyV2Body(), version));

      // The corrupt path (A4): fresh defaults, matching today's handling.
      expect(hasSticker("animal-trace")).toBe(false);
      expect(getSettings().bgmEnabled).toBe(true);
    }
  });

  it("prefers v2 when both keys exist and leaves the v1 key in place", () => {
    localStorage.setItem(V1_KEY, JSON.stringify(v1OnlySave()));
    localStorage.setItem(V2_KEY, storedV2(legacyV2Body(), 1));

    readActiveState();

    // v2 wins: its earned sticker is served, the v1 payload's is not consulted.
    expect(hasSticker("animal-trace")).toBe(true);
    expect(hasSticker("shape-sorter")).toBe(false);
    expect(localStorage.getItem(V1_KEY)).not.toBeNull();
  });
});

describe("when a write cannot be persisted", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
    localStorage.clear();
    // A clean, persisted baseline: each case below loses exactly one access on
    // top of a save that is known to work.
    updateSettings({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
    // Re-key the memo to a payload the store accepted, so the next describe
    // starts cold (a failed write deliberately keeps the persisted key).
    localStorage.clear();
    updateSettings({});
  });

  it("earnSticker returns normally and the sticker is earned in memory", () => {
    const persisted = localStorage.getItem(V2_KEY);
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => earnSticker("shape-sorter")).not.toThrow();

    expect(hasSticker("shape-sorter")).toBe(true);
    // The store still holds the last payload it accepted.
    expect(localStorage.getItem(V2_KEY)).toBe(persisted);
  });

  it("updateSettings applies the toggle in memory and keeps serving it", () => {
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => updateSettings({ bgmEnabled: false })).not.toThrow();

    expect(getSettings().bgmEnabled).toBe(false);
    expect(getSettings().sfxEnabled).toBe(true);
  });

  it("resetProgress clears the earned stickers in memory", () => {
    earnSticker("shape-sorter");
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => resetProgress()).not.toThrow();

    expect(hasSticker("shape-sorter")).toBe(false);
    for (const gameId of GAME_IDS) {
      expect(getActiveProfile().stickers[gameId]).toEqual({ earned: false, earnedAt: null });
    }
  });

  it("addProfile adds the profile and makes it active", () => {
    breakStorage(["setItem"], "QuotaExceededError");

    const added = addProfile("dog");

    expect(added?.avatarId).toBe("dog");
    expect(getProfiles()).toHaveLength(2);
    expect(getActiveProfile().avatarId).toBe("dog");
  });

  it("deleteProfile removes the profile", () => {
    addProfile("dog");
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => deleteProfile("p2")).not.toThrow();

    expect(getProfiles()).toHaveLength(1);
    expect(getActiveProfile().id).toBe("p1");
  });

  it("switchProfile switches the active profile", () => {
    addProfile("dog");
    breakStorage(["setItem"], "QuotaExceededError");

    expect(switchProfile("p1")).toBe(true);

    expect(getActiveProfile().id).toBe("p1");
  });

  it("setPlayTimeLimit stores the limit in memory", () => {
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => setPlayTimeLimit("p1", 30)).not.toThrow();

    expect(getPlayTime("p1").limitMinutes).toBe(30);
  });

  it("recordPlayTime accrues the usage in memory", () => {
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => recordPlayTime("p1", 12)).not.toThrow();

    expect(getPlayTime("p1").usedMinutes).toBe(12);
  });

  it("recordGamePlay counts the play in memory", () => {
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => recordGamePlay("shape-sorter")).not.toThrow();

    expect(getProgress()["shape-sorter"].plays).toBe(1);
  });

  it("recordGameResult records the win and the taps in memory", () => {
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => recordGameResult("shape-sorter", 5, 1)).not.toThrow();

    const progress = getProgress()["shape-sorter"];
    expect(progress.wins).toBe(1);
    expect(progress.correct).toBe(5);
    expect(progress.wrong).toBe(1);
  });

  it("recordGameTaps moves the rolling window in memory", () => {
    breakStorage(["setItem"], "QuotaExceededError");

    expect(() => recordGameTaps("shape-sorter", 3, 1)).not.toThrow();

    expect(getProgress()["shape-sorter"].recent).toEqual([true, true, true, false]);
  });
});

describe("when a read cannot be performed", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
    localStorage.clear();
    updateSettings({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
    localStorage.clear();
    updateSettings({});
  });

  it("serves fresh defaults from every getter and never throws", () => {
    breakStorage(["getItem"], "SecurityError");

    expect(() => getProfiles()).not.toThrow();
    expect(getProfiles()).toHaveLength(1);
    expect(getActiveProfile()).toMatchObject({ id: "p1", avatarId: "cat" });
    expect(getSettings()).toEqual({
      bgmEnabled: true,
      sfxEnabled: true,
      preferredVoiceURI: null,
      adaptiveDifficulty: true,
      parentGuideSeen: false,
      diagnostics: [],
    });
    expect(getPlayTime()).toMatchObject({ limitMinutes: null, usedMinutes: 0 });
    expect(getProgress()["shape-sorter"]).toEqual({
      plays: 0,
      wins: 0,
      correct: 0,
      wrong: 0,
      probes: 0,
      lastPlayedAt: null,
      recent: [],
    });
    expect(hasSticker("shape-sorter")).toBe(false);
    expect(getAdaptiveBandShift("how-many")).toBe(0);
  });

  it("keeps the session usable when reads and writes are both blocked", () => {
    breakStorage(["getItem", "setItem"], "SecurityError");

    expect(() => getProfiles()).not.toThrow();
    expect(getProfiles()[0].id).toBe("p1");

    // The mutation is shown for the session even though the store is blocked.
    expect(() => earnSticker("shape-sorter")).not.toThrow();
    expect(hasSticker("shape-sorter")).toBe(true);
    expect(getSettings().bgmEnabled).toBe(true);
  });

  it("leaves the save it cannot read byte-identical, and keeps the session in memory", () => {
    // A real save this device will refuse to read back: one profile, one
    // sticker earned, written by a store that accepts writes.
    earnSticker("shape-sorter");
    const seeded = localStorage.getItem(V2_KEY);
    expect(seeded).not.toBeNull();
    // The thrower replaces the instance method, so hold a reference to the
    // real one to inspect the bytes afterwards without healing the test.
    const readStoredRaw = localStorage.getItem.bind(localStorage);

    breakStorage(["getItem"], "SecurityError");

    // The two getters that used to fold "cannot read" into "nothing stored"
    // and write defaults straight over the save above.
    expect(() => getProfiles()).not.toThrow();
    expect(getSettings().bgmEnabled).toBe(true);

    expect(readStoredRaw(V2_KEY)).toBe(seeded);
    expect(isPersistenceDegraded()).toBe(true);

    // A sticker earned after the failure is served from memory, and still does
    // not reach the store this build cannot see.
    earnSticker("animal-trace");
    expect(hasSticker("animal-trace")).toBe(true);
    expect(readStoredRaw(V2_KEY)).toBe(seeded);
  });

  it("resumes writing when a later read returns the raw this session last saw", () => {
    earnSticker("shape-sorter");

    breakStorage(["getItem"], "SecurityError");
    getProfiles();
    expect(isPersistenceDegraded()).toBe(true);

    // The store answers again with exactly the bytes it held before the
    // failure: it did not change while it could not be seen, so memory is
    // strictly newer and the next write persists the whole state.
    repairStorage();
    earnSticker("animal-trace");

    expect(isPersistenceDegraded()).toBe(false);
    const persisted = JSON.parse(localStorage.getItem(V2_KEY) ?? "null");
    expect(persisted.profiles[0].stickers["shape-sorter"]).toMatchObject({ earned: true });
    expect(persisted.profiles[0].stickers["animal-trace"]).toMatchObject({ earned: true });
  });

  it("stays memory-only when the store changed while it could not be read", () => {
    earnSticker("shape-sorter");
    breakStorage(["getItem"], "SecurityError");
    getProfiles();

    // Something else wrote the store while this session could not look.
    const other = JSON.stringify({ schemaVersion: 1, profiles: [], activeProfileId: "p1" });
    localStorage.setItem(V2_KEY, other);
    repairStorage();

    earnSticker("animal-trace");

    // Ambiguity resolves toward not destroying data: the other writer's bytes
    // are left alone, the flag stays raised, and the session keeps its memory.
    expect(localStorage.getItem(V2_KEY)).toBe(other);
    expect(hasSticker("animal-trace")).toBe(true);
    expect(isPersistenceDegraded()).toBe(true);
  });

  it("migrates a legacy save the blocked boot could not read, once the store answers again", async () => {
    // The save lives only on the v1 key: this install has never written a v2
    // payload, so the boot that fails has read nothing and knows nothing.
    localStorage.clear();
    localStorage.setItem(V1_KEY, JSON.stringify(v1OnlySave()));
    vi.resetModules();
    const fresh = await import("../../utils/storage");

    breakStorage(["getItem"], "SecurityError");
    try {
      expect(() => fresh.getProfiles()).not.toThrow();
      expect(fresh.hasSticker("shape-sorter")).toBe(false);
      expect(fresh.isPersistenceDegraded()).toBe(true);

      // The store answers again and its v2 key is empty — nothing to destroy,
      // so the read heals and the ordinary path has to run. If the placeholder
      // a blocked boot memoized satisfied the cache comparison, its raw (`null`)
      // would equal this empty store's `null` and the v1 save below would be
      // shadowed for the rest of the install's life.
      repairStorage();
      fresh.earnSticker("animal-trace");

      const persisted = JSON.parse(localStorage.getItem(V2_KEY) ?? "null");
      const active = persisted.profiles.find(
        (profile: { id: string }) => profile.id === persisted.activeProfileId,
      );
      expect(active?.stickers["shape-sorter"]).toMatchObject({ earned: true });
      expect(active?.stickers["animal-trace"]).toMatchObject({ earned: true });
    } finally {
      repairStorage();
    }
  });
});

describe("degraded persistence flag", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
    localStorage.clear();
    // A successful write clears the flag, so every case starts from a working
    // store with no failure carried over from the case before it.
    updateSettings({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
    localStorage.clear();
    updateSettings({});
  });

  it("stays false while the store accepts every access", () => {
    earnSticker("shape-sorter");
    updateSettings({ bgmEnabled: false });
    getProfiles();
    getProgress();

    expect(isPersistenceDegraded()).toBe(false);
  });

  it("is raised by a failed write and cleared by the next accepted one", () => {
    breakStorage(["setItem"], "QuotaExceededError");
    earnSticker("shape-sorter");

    expect(isPersistenceDegraded()).toBe(true);

    repairStorage();
    updateSettings({ bgmEnabled: false });

    expect(isPersistenceDegraded()).toBe(false);
    // The accepted write persisted the whole state, sticker included.
    const parsed = JSON.parse(localStorage.getItem(V2_KEY) ?? "null");
    expect(parsed.profiles[0].stickers["shape-sorter"]).toMatchObject({ earned: true });
  });

  it("is raised by a failed read", () => {
    breakStorage(["getItem", "setItem"], "SecurityError");

    getProfiles();

    expect(isPersistenceDegraded()).toBe(true);
  });

  it("stays false for a write-protected future payload", () => {
    const raw = JSON.stringify({ schemaVersion: 99, profiles: [], activeProfileId: "p1" });
    localStorage.setItem(V2_KEY, raw);

    earnSticker("shape-sorter");

    expect(isPersistenceDegraded()).toBe(false);
    expect(localStorage.getItem(V2_KEY)).toBe(raw);
  });

  it("stays false when a mutator declines", () => {
    addProfile("dog");
    addProfile("pig");
    addProfile("frog");
    expect(getProfiles()).toHaveLength(MAX_PROFILES);

    expect(addProfile("duck")).toBeNull();

    expect(isPersistenceDegraded()).toBe(false);
  });

  it("hands a recovered device exactly the bytes a healthy one received", () => {
    earnSticker("how-many");
    const healthy = localStorage.getItem(V2_KEY);

    // Replay the same journey on a store that is full from the first tap.
    localStorage.clear();
    updateSettings({});
    breakStorage(["setItem"], "QuotaExceededError");
    earnSticker("how-many");
    expect(isPersistenceDegraded()).toBe(true);
    repairStorage();

    // The first accepted write persists everything the session holds.
    updateSettings({});

    expect(localStorage.getItem(V2_KEY)).toBe(healthy);
  });

  it("serves defaults and keeps playing when the global is absent", () => {
    vi.stubGlobal("localStorage", undefined);

    expect(() => getProfiles()).not.toThrow();
    expect(getProfiles()).toHaveLength(1);
    expect(() => earnSticker("shape-sorter")).not.toThrow();
    expect(hasSticker("shape-sorter")).toBe(true);
    expect(isPersistenceDegraded()).toBe(true);
  });
});

describe("when the storage global itself cannot be reached", () => {
  let originalDescriptor: PropertyDescriptor | undefined;
  let broken = false;

  /** Makes every look at `globalThis.localStorage` raise, the way a sandboxed frame does. */
  function breakLocalStorageGlobal(): void {
    originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("simulated SecurityError", "SecurityError");
      },
    });
    broken = true;
  }

  /** Puts the real global back, so no later test inherits a throwing accessor. */
  function restoreLocalStorageGlobal(): void {
    if (!broken) return;
    if (originalDescriptor) {
      Object.defineProperty(globalThis, "localStorage", originalDescriptor);
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
    broken = false;
  }

  afterEach(() => {
    restoreLocalStorageGlobal();
  });

  it("serves defaults from every getter, never throws, and raises the flag", async () => {
    // A fresh module, so the memo holds nothing and whatever the getters serve
    // can only come from the store they cannot reach.
    vi.resetModules();
    const fresh = await import("../../utils/storage");
    breakLocalStorageGlobal();

    try {
      expect(() => fresh.getProfiles()).not.toThrow();
      expect(fresh.getProfiles()).toHaveLength(1);
      expect(fresh.getActiveProfile()).toMatchObject({ id: "p1", avatarId: "cat" });
      expect(fresh.getSettings()).toEqual({
        bgmEnabled: true,
        sfxEnabled: true,
        preferredVoiceURI: null,
        adaptiveDifficulty: true,
        parentGuideSeen: false,
        diagnostics: [],
      });
      expect(fresh.getPlayTime()).toMatchObject({ limitMinutes: null, usedMinutes: 0 });
      expect(fresh.getProgress()["shape-sorter"]).toMatchObject({ plays: 0, wins: 0 });
      expect(fresh.hasSticker("shape-sorter")).toBe(false);
      expect(fresh.getAdaptiveBandShift("how-many")).toBe(0);
      // A mutation still applies to the session.
      expect(() => fresh.earnSticker("shape-sorter")).not.toThrow();
      expect(fresh.hasSticker("shape-sorter")).toBe(true);
      expect(fresh.isPersistenceDegraded()).toBe(true);
    } finally {
      restoreLocalStorageGlobal();
    }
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

/**
 * The backup write path: the payload an export writes, and the one mutation an
 * import performs. Every instant comes from the frozen clock above, so the
 * today stamps in these fixtures agree with what production writes.
 */
describe("backup export and import", () => {
  /** The settings a backup file carries. A file has no log, so importing one
   * replaces this device's crash log with an empty one like every other field. */
  const INCOMING_SETTINGS = {
    bgmEnabled: false,
    sfxEnabled: false,
    preferredVoiceURI: null,
    adaptiveDifficulty: true,
    parentGuideSeen: false,
    diagnostics: [],
  };

  beforeEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    repairStorage();
  });

  /** One profile from another device: default everywhere except what is given. */
  function incomingProfile(id: string, earned: Partial<Record<GameId, string>> = {}): Profile {
    const stickers = createDefaultStickers();
    for (const [gameId, earnedAt] of Object.entries(earned) as Array<[GameId, string]>) {
      stickers[gameId] = { earned: true, earnedAt };
    }
    return {
      id,
      avatarId: "cat",
      createdAt: "2026-08-01T00:00:00.000Z",
      stickers,
      playTime: { limitMinutes: null, usedMinutes: 0, lastUsedDate: todayKey(FIXED_NOW) },
      progress: createDefaultProgressMap(),
      activity: [],
      insights: createDefaultInsights(),
    };
  }

  /** The payload a backup file carries, as `readBackup` would hand it over. */
  function incomingSave(profiles: Profile[], settings = INCOMING_SETTINGS): ProfileV2 {
    return { activeProfileId: profiles[0].id, profiles, settings };
  }

  it("exportSave migrates a v1-only store, so the payload is v2", () => {
    localStorage.setItem(V1_KEY, JSON.stringify(v1OnlySave()));

    // FR-3: a device that has never written v2 still exports a v2 payload,
    // because the export reads through `ensureV2`'s migration.
    const exported = exportSave();

    expect(exported.profiles).toHaveLength(1);
    expect(exported.profiles[0]).toMatchObject({ id: "p1", avatarId: "cat" });
    expect(exported.profiles[0].stickers["shape-sorter"].earned).toBe(true);
    // The v1 body's settings came across, and the v2-only fields are present.
    expect(exported.settings).toMatchObject({ bgmEnabled: false, sfxEnabled: true });
    expect(exported.profiles[0].playTime.lastUsedDate).toBe(todayKey(FIXED_NOW));
  });

  it("applyImport replace writes the file's save over this device's", () => {
    const incoming = incomingSave([
      incomingProfile("p1", { "shape-sorter": "2026-08-02T00:00:00.000Z" }),
    ]);

    const result = applyImport("replace", incoming);

    expect(result).toEqual({ ok: true });
    expect(getActiveProfile().id).toBe("p1");
    expect(getActiveProfile().stickers["shape-sorter"].earned).toBe(true);
    // Replace overwrites the whole save, device settings included (FR-6).
    expect(getSettings()).toEqual(INCOMING_SETTINGS);
    expect(localStorage.getItem(V2_KEY)).not.toBeNull();
  });

  it("applyImport merge adds a sticker and keeps the local settings", () => {
    updateSettings({ sfxEnabled: false });
    const incoming = incomingSave(
      [incomingProfile("p1", { "shape-sorter": "2026-08-02T00:00:00.000Z" })],
      { ...INCOMING_SETTINGS, sfxEnabled: true },
    );

    const result = applyImport("merge", incoming);

    expect(result).toEqual({ ok: true });
    expect(hasSticker("shape-sorter")).toBe(true);
    // Merge never carries settings across (FR-5): this device keeps its own.
    expect(getSettings().sfxEnabled).toBe(false);
  });

  it("applyImport merge twice leaves the stored bytes identical", () => {
    const incoming = incomingSave(
      [incomingProfile("p1", { "shape-sorter": "2026-08-02T00:00:00.000Z" })],
      { ...INCOMING_SETTINGS, bgmEnabled: true },
    );

    applyImport("merge", incoming);
    const once = localStorage.getItem(V2_KEY);

    // AC-5 at the storage layer: the same file twice changes nothing, so no
    // duplicated sticker and no inflated counter.
    const second = applyImport("merge", incoming);

    expect(second).toEqual({ ok: true });
    expect(localStorage.getItem(V2_KEY)).toBe(once);
  });

  it("applyImport refuses over the profile cap and writes nothing", () => {
    addProfile("dog");
    addProfile("frog");
    addProfile("pig");
    expect(getProfiles()).toHaveLength(MAX_PROFILES);
    const before = localStorage.getItem(V2_KEY);
    const degradedBefore = isPersistenceDegraded();

    const incoming = incomingSave([incomingProfile("q9")]);
    const result = applyImport("merge", incoming);

    expect(result).toMatchObject({ ok: false, refusal: { code: "profile-cap" } });
    // AC-8: a refused import writes nothing at all.
    expect(localStorage.getItem(V2_KEY)).toBe(before);
    expect(isPersistenceDegraded()).toBe(degradedBefore);
  });

  it("applyImport refuses on a degraded store, even for a valid file", () => {
    updateSettings({});
    const readStoredRaw = localStorage.getItem.bind(localStorage);
    const before = readStoredRaw(V2_KEY);
    breakStorage(["getItem"], "SecurityError");
    // A failed read is what marks the store degraded in the first place.
    expect(() => getSettings()).not.toThrow();
    expect(isPersistenceDegraded()).toBe(true);

    const result = applyImport("replace", incomingSave([incomingProfile("p1")]));

    // FR-7: a restored save would not survive the reload that shows it, so the
    // import is refused rather than half-applied.
    expect(result).toMatchObject({ ok: false, refusal: { code: "store-unavailable" } });
    expect(readStoredRaw(V2_KEY)).toBe(before);
    expect(isPersistenceDegraded()).toBe(true);
  });

  it("refuses an import whose write the store did not accept", () => {
    // A write the store accepts first, so the pre-check is looking at a healthy
    // session: this case is about the import's own write failing, not the one
    // before it.
    updateSettings({});
    const incoming = incomingSave([
      incomingProfile("p1", { "shape-sorter": "2026-08-02T00:00:00.000Z" }),
    ]);
    const before = localStorage.getItem(V2_KEY);
    // Broken immediately before the import, after the pre-check has been given
    // everything it needs: `applyImport` asks `isPersistenceDegraded()`, which
    // reads a flag and writes nothing, so the refused `setItem` here is the
    // import's write and not an earlier one.
    breakStorage(["setItem"], "QuotaExceededError");

    const result = applyImport("merge", incoming);

    // F1: a restore that cannot reach the store says so rather than reporting
    // success and reloading over the one copy it has.
    expect(result).toMatchObject({ ok: false, refusal: { code: "store-unavailable" } });
    expect(localStorage.getItem(V2_KEY)).toBe(before);
    expect(isPersistenceDegraded()).toBe(true);
  });

  it("refuses an import into a write-protected future-version save", () => {
    updateSettings({});
    // The write-protection fixture this file already uses for the unknown-version
    // path: a payload stamped above this build's schema is never rewritten.
    const raw = JSON.stringify({ ...incomingSave([incomingProfile("p1")]), schemaVersion: 99 });
    localStorage.setItem(V2_KEY, raw);
    const setItem = vi.spyOn(localStorage, "setItem");

    const result = applyImport("replace", incomingSave([incomingProfile("p1")]));

    // A future payload is memory-only by design (FR-4), so the import did not
    // land: it reports the same store-unavailable sentence as a full quota, and
    // the protected bytes stay byte-identical.
    expect(result).toMatchObject({ ok: false, refusal: { code: "store-unavailable" } });
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
    expect(localStorage.getItem(V2_KEY)).toBe(raw);
  });
});
