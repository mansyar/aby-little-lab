import { afterEach, beforeEach, vi } from "vitest";
import { createDefaultInsights } from "../../game/insightsLogic";
import { todayKey } from "../../game/playTimeLogic";
import { createDefaultStickers } from "../../game/profileLogic";
import { createDefaultProgressMap } from "../../game/progressLogic";
import type { GameId } from "../../types";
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
  deleteProfile,
  earnSticker,
  getActiveProfile,
  getAdaptiveBandShift,
  getPlayTime,
  getProfiles,
  getProgress,
  getSettings,
  hasSticker,
  isPersistenceDegraded,
  recordGamePlay,
  recordGameResult,
  recordGameTaps,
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
