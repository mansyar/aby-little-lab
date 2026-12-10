import { GAME_REGISTRY } from "../../game/gameRegistry";
import { MASTERY_TIER_WORDS } from "../../game/insightsSummary";
import { MASTERY_TIER_THRESHOLDS } from "../../game/masteryTiers";

/** Identifiers for the eight parent-facing Help topics, in menu order. */
export type HelpTopicId =
  | "parental-lock"
  | "profiles-play-time"
  | "progress-adaptive"
  | "privacy-data"
  | "backup-restore"
  | "diagnostics"
  | "install-offline"
  | "updates";

/** One Help topic: a short introduction and at most four bullet points. */
export interface HelpTopic {
  readonly id: HelpTopicId;
  readonly title: string;
  readonly intro: string;
  readonly points: readonly string[];
}

/**
 * Games whose design is fixed by construction, so adaptive difficulty never
 * reaches them. The adaptive count in the progress topic is the registry
 * length minus the entries of this set that are present in the registry, so
 * adding a game updates the copy without editing these strings.
 */
const FIXED_DESIGN_GAME_IDS: readonly string[] = ["robot-path", "fix-it-machine"];

/** Total games in the registry — the denominator of the adaptive claim. */
const TOTAL_GAMES = GAME_REGISTRY.length;

/** Games that adapt: every registered game except the fixed-design set. */
const ADAPTIVE_GAMES =
  TOTAL_GAMES - GAME_REGISTRY.filter((game) => FIXED_DESIGN_GAME_IDS.includes(game.gameId)).length;

/** The tier win counts as parents see them in Progress, e.g. "1/5/15". */
const MASTERY_TIER_COUNTS = MASTERY_TIER_THRESHOLDS.join("/");

/** The parent-facing words for tiers 1–3, joined as one explanatory phrase. */
const MASTERY_TIER_PHRASES = [MASTERY_TIER_WORDS[1], MASTERY_TIER_WORDS[2], MASTERY_TIER_WORDS[3]]
  .filter((words): words is string => words !== null)
  .join("; ");

/**
 * The Help content contract. Copy describes only shipped behaviour: no claims
 * about hardware testing, legal compliance, educational outcomes, data
 * retention studies, or longitudinal adaptive measurement.
 */
export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: "parental-lock",
    title: "Parental lock",
    intro: "A continuous three-second hold opens the parent settings; a quick tap does not.",
    points: [
      "Hold Settings for three seconds to open the parent area.",
      "The same hold protects Back, creating or deleting profiles, Progress, and Reset.",
      "Switching the active profile from the Hub chip does not need the hold.",
      "Help is already inside Settings and needs no second hold.",
    ],
  },
  {
    id: "profiles-play-time",
    title: "Profiles & play time",
    intro: "Up to four local profiles; each keeps its own stickers, progress, and play time.",
    points: [
      "Daily limits are Off, 15, 30, 45, or 60 minutes.",
      "Only visible game time counts; time on the Hub does not.",
      "The current game may finish when the limit is reached.",
      "Daily usage resets on the local day.",
    ],
  },
  {
    id: "progress-adaptive",
    title: "Progress & adaptive difficulty",
    intro: `See plays, wins, accuracy, three-win mastery star and the ${MASTERY_TIER_COUNTS} mastery tiers (${MASTERY_TIER_PHRASES}), and last played for each game.`,
    points: [
      `${ADAPTIVE_GAMES} of ${TOTAL_GAMES} games adapt to recent answers.`,
      "Each game keeps ten recent taps and needs six before shifting.",
      "At 90% or more correct it shifts up; below 50% it shifts down.",
      "A game shifts at most once per playthrough; Overview is a snapshot, not long-term history.",
    ],
  },
  {
    id: "privacy-data",
    title: "Privacy & local data",
    intro:
      "Profiles, settings, stickers, progress, and play time stay in this browser's local storage.",
    points: [
      "No accounts, sign-in, cloud sync, ads, or analytics.",
      "No names, contact details, location, photos, or voice recording.",
      "Speech is produced on the device.",
      "App assets and updates load from the host, but gameplay data is not transmitted.",
    ],
  },
  {
    id: "backup-restore",
    title: "Backup & restore",
    intro: "Backup & restore saves the whole local save as a JSON file; keep it private.",
    points: [
      "Merge keeps this device's settings and combines profile progress best-of-field.",
      "Replace overwrites the whole save on this device.",
      "A checksum detects accidental corruption, not tampering.",
      "A successful restore reloads the app.",
    ],
  },
  {
    id: "diagnostics",
    title: "Diagnostics",
    intro: "Save diagnostics writes a text file only when crash records exist.",
    points: [
      "It may include app version, export time, user agent, viewport, profile count, and play-time state.",
      "It may include storage status and newest-first crash messages and stacks.",
      "Nothing is uploaded automatically.",
      "Review the file before sharing it.",
    ],
  },
  {
    id: "install-offline",
    title: "Install & offline",
    intro: "Use the context-aware Install row to add the app to your device.",
    points: [
      "On iOS, tap Share, then Add to Home Screen.",
      "After the first successful load, the shell, games, fonts, and music are cached for offline play.",
      "Clearing site data can remove the local save and the cache.",
      "Back up before clearing site data.",
    ],
  },
  {
    id: "updates",
    title: "Updates",
    intro: "The current version is shown in Settings.",
    points: [
      "When an update is ready, the Hub offers Update now or Later.",
      "Update now activates the new version and reloads the app.",
      "Later keeps the current version.",
      "The cached version stays playable offline.",
    ],
  },
];
