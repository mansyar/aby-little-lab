import { afterEach, beforeEach, vi } from "vitest";
import { endPlaySession, startPlaySession, todayKey } from "../../game/playTimeLogic";
import { createDefaultStickers } from "../../game/profileLogic";
import { createDefaultProgressMap } from "../../game/progressLogic";
import type { AppStorage, CrashEntry, GameId } from "../../types";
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
  clearParentGuideSeen,
  deleteProfile,
  earnSticker,
  getActiveProfile,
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
