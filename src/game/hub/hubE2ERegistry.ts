import type { E2ESettingsState } from "../e2eBridge";
import type {
  hubGroups,
  hubPlayTime,
  hubReady,
  hubRibbonTiles,
  hubTiles,
  hubToast,
  parentGuide,
  settings,
} from "./hubE2E";

/**
 * The hub e2e publishers, as implementations. The shapes come from hubE2E
 * itself (type-only here, so this module carries no runtime dependency);
 * the lazy e2e bridge chunk registers the real functions at load, which
 * keeps them out of the shell entry chunk HubScene ships in.
 */
export interface HubPublishers {
  hubTiles: typeof hubTiles;
  hubRibbonTiles: typeof hubRibbonTiles;
  hubGroups: typeof hubGroups;
  hubToast: typeof hubToast;
  parentGuide: typeof parentGuide;
  hubReady: typeof hubReady;
  settings: typeof settings;
  hubPlayTime: typeof hubPlayTime;
}

let active: HubPublishers | null = null;

/** Install the publishers HubScene's e2e delegates dispatch through. */
export function registerHubPublishers(publishers: HubPublishers): void {
  active = publishers;
}

/** The registered publishers, or `null` until the bridge chunk has loaded. */
export function getHubPublishers(): HubPublishers | null {
  return active;
}

/**
 * The inert settings state both fallbacks answer with before the
 * publishers exist (a fresh object per call, like the publisher returns).
 */
export function fallbackE2ESettings(): E2ESettingsState {
  return {
    gate: null,
    open: false,
    toggles: [],
    progressRow: null,
    progress: null,
    pace: null,
    narrationPace: "gentle",
    helpButton: null,
    help: null,
    degraded: false,
    voiceLine: null,
    resetRow: null,
    resetConfirm: null,
    page: 0,
    switchPage: { x: 0, y: 0 },
    backupRows: [],
    backupResult: "",
    choices: [],
  };
}
