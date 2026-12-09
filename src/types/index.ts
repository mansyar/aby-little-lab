export type GameId =
  | "shape-sorter"
  | "animal-trace"
  | "pop-freeze"
  | "shadow-match"
  | "musical-memory"
  | "big-small"
  | "pattern-builder"
  | "alphabet-match"
  | "word-match"
  | "word-builder"
  | "how-many"
  | "first-sounds"
  | "more-less"
  | "odd-one-out"
  | "color-match"
  | "add-it-up"
  | "take-away"
  | "memory-match"
  | "decode-it"
  | "number-order"
  | "feelings-faces"
  | "story-order"
  | "robot-path"
  | "fix-it-machine"
  | "repeat-machine";

/**
 * The Hub's five learning-domain groups, in chip order after All.
 *
 * Declared as a type only, so `gameRegistry` can name a group without a runtime
 * import; the table that gives each one its chip word, its spoken name and its
 * glyph lives in `src/game/hubGroups.ts`.
 */
export type HubGroupId = "letters" | "numbers" | "thinking" | "play" | "stories";

export interface StickerData {
  earned: boolean;
  earnedAt: string | null;
}

/** Per-game learning stats for a profile (all zeroed by default). */
export interface GameProgress {
  /** Sessions started from the Hub. */
  plays: number;
  /** Completed sessions (every completion is a win by no-fail design). */
  wins: number;
  /** Correct answer taps across completed sessions. */
  correct: number;
  /** Incorrect answer taps across completed sessions. */
  wrong: number;
  /**
   * Exploratory taps across completed sessions: a touch that looked at
   * something without answering a question (Fix-It Machine's card taps).
   * Counted, never scored — it reaches no accuracy figure, no win and no
   * adaptive window.
   */
  probes: number;
  /** ISO timestamp of the most recent play, or null when never played. */
  lastPlayedAt: string | null;
  /**
   * Rolling window of the last `WINDOW_SIZE` tap results (true = correct),
   * folded in when a session ends — completed or abandoned; drives adaptive
   * band shifts.
   */
  recent: boolean[];
}

/** One day of aggregated play activity (key "YYYY-MM-DD", local). */
export interface DayActivity {
  day: string;
  plays: number;
}

/**
 * Which of the two global handlers saw a crash: `error` for a throw that
 * escaped, `rejection` for a promise that rejected with no handler attached.
 */
export type CrashKind = "error" | "rejection";

/**
 * One crash, as the device remembers it. `at` is an ISO timestamp and
 * `message` is never empty — a rejected string, `undefined` or a plain object
 * all read as a sentence rather than `[object Object]`. An entry is only ever
 * written by `toCrashEntry`, which cannot throw.
 */
export interface CrashEntry {
  /** ISO timestamp of the moment it was recorded. */
  at: string;
  kind: CrashKind;
  /** The error's message, or a readable sentence for a reason that had none. */
  message: string;
  /** The stack where one existed, trimmed to its first 400 characters; "" otherwise. */
  stack: string;
}

export interface Settings {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  /** Preferred TTS voice URI (device-level); null = browser default voice. */
  preferredVoiceURI: string | null;
  /**
   * Parent-gated adaptive band ladders (device-level); true by default.
   * Off restores the fixed classic ladder for every game.
   */
  adaptiveDifficulty: boolean;
  /**
   * Whether the parent first-run guidance card has been seen (device-level,
   * shared across child profiles); false on a fresh install and on saves
   * written before the flag existed.
   */
  parentGuideSeen: boolean;
  /**
   * The device's crash log, oldest first: the newest twenty uncaught errors,
   * written only through `recordCrash` and never shown to a child. Additive at
   * schema version 1 — a payload written before the log existed backfills an
   * empty array, and the settings normaliser re-caps whatever a hand-edited
   * payload holds.
   */
  diagnostics: CrashEntry[];
}

/**
 * Per-profile daily play-time budget. `limitMinutes: null` means unlimited;
 * usage resets when the local day key changes.
 */
export interface PlayTime {
  /** Daily limit in minutes; null = unlimited (default). */
  limitMinutes: number | null;
  /** Minutes used toward the limit on the day in `lastUsedDate`. */
  usedMinutes: number;
  /** Local date key ("YYYY-MM-DD") the used minutes belong to. */
  lastUsedDate: string;
}

/**
 * The legacy v1 save shape (key `abby-little-lab:v1`), kept solely as the
 * one-time v1→v2 migration input: `migrateV1` accepts a `Partial<AppStorage>`
 * read from the v1 key. It is not a live read/write shape — the live state is
 * `ProfileV2`.
 */
export interface AppStorage {
  stickers: Record<GameId, StickerData>;
  settings: Settings;
}

/** Textless kid-profile avatars; each maps to an existing preloaded texture. */
export const AVATAR_IDS = ["cat", "dog", "pig", "frog", "duck", "bear"] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];

/** Maximum number of kid profiles allowed on one device. */
export const MAX_PROFILES = 4;

/** Avatar used for the auto-created first profile (migration / fresh install). */
export const DEFAULT_AVATAR_ID: AvatarId = "cat";

/** All registered game ids, in hub order (shared by stickers and progress). */
export const GAME_IDS: GameId[] = [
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

/**
 * The history a parent-facing summary cannot derive from the other fields:
 * whether play happens on consecutive days, and how often the daily cap was
 * reached. Every count is per profile and every day is a local day key, the
 * same shape `todayKey()` emits.
 */
export interface ProfileInsights {
  /** Consecutive days with a completed session, ending on `lastStreakDay`. */
  currentStreakDays: number;
  /** The longest `currentStreakDays` this profile has ever reached. */
  bestStreakDays: number;
  /** Local day key ("YYYY-MM-DD") of the last completed session, or null. */
  lastStreakDay: string | null;
  /** Local days on which the daily play-time cap was reached. */
  limitHitDays: number;
  /** Local day key ("YYYY-MM-DD") the cap was last reached, or null. */
  lastLimitHitDay: string | null;
}

/**
 * Parent-selected narration pace for a child profile. "gentle" preserves the
 * historical utterance rates and is the backfill for saves without a pace.
 */
export type NarrationPace = "slower" | "gentle" | "standard";

export interface Profile {
  id: string;
  avatarId: AvatarId;
  createdAt: string;
  /** Per-child narration pace preference (additive, Gentle on backfill). */
  narrationPace?: NarrationPace;
  stickers: Record<GameId, StickerData>;
  /** Daily play-time budget (unlimited by default). */
  playTime: PlayTime;
  /** Per-game learning stats (zeroed by default). */
  progress: Record<GameId, GameProgress>;
  /** Last-7-days play activity (today + 6 prior, pruned on write). */
  activity: DayActivity[];
  /** Streak and cap-day history (zeroed by default). */
  insights: ProfileInsights;
}

/** Profile-aware storage schema (key `abby-little-lab:v2`). */
export interface ProfileV2 {
  activeProfileId: string;
  profiles: Profile[];
  settings: Settings;
}
