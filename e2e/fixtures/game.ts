import { expect, type Page } from "@playwright/test";
import type {
  E2ECoPlayPromptState,
  E2EFixItMachineState,
  E2EHelpState,
  E2EHubGroups,
  E2EHubPlayTime,
  E2EHubToast,
  E2EParentGuideState,
  E2EProgressState,
  E2ERecoverState,
  E2ERepeatMachineState,
  E2ERobotPathState,
  E2ERoundGeometry,
  E2ERoundTarget,
  E2ESettingsState,
} from "../../src/game/e2eBridge";
import {
  canvasBox,
  dragCanvas,
  type GamePoint,
  holdCanvasUntil,
  tapCanvas,
  toPagePoint,
} from "./canvas";
import { readStoredV2, STORAGE_KEY } from "./shell";

/**
 * Journey primitives: open the hub, launch a game by registry index, read what
 * the bridge publishes, and leave the way a child would.
 *
 * Every wait here polls bridge state. Nothing waits a fixed duration for a
 * transition to land — the only fixed wait in the suite is the parental hold,
 * where the duration *is* the thing under test. The readiness poll asks the page
 * for two animation frames, which is a stability check on a state reading, not a
 * timeout standing in for an event.
 */

/** The canvas point at the centre of the in-game "← Back" button's hold square. */
export const BACK_BUTTON: GamePoint = { x: 68, y: 68 };

/**
 * The gate cannot be short-circuited, and its three seconds are *scene* time, so
 * both holds below are state-driven (`holdCanvasUntil`) rather than fixed: see
 * `holdCanvasUntil` for why a wall-clock hold is not equivalent on a loaded
 * machine. `SETTINGS_SHORT_PRESS_MS` is the one duration that stays literal,
 * because the thing being tested is that too short a press does nothing.
 */

/**
 * A press well under the gate's three seconds. It must leave the hub exactly as
 * it found it — and mostly it must not leave a timer behind that opens the
 * panel late, which is why the journey watches past the three-second mark.
 */
export const SETTINGS_SHORT_PRESS_MS = 1_000;

const BRIDGE_TIMEOUT = 15_000;
const SCENE_TIMEOUT = 30_000;
const ROUND_TIMEOUT = 20_000;

/**
 * What the browser calls a policy refusal. Chromium writes "Refused to load …
 * because it violates the following Content Security Policy directive", and the
 * other engines name the policy too, so matching the policy's name is enough to
 * tell a blocked resource from an ordinary console error.
 */
const CSP_REFUSAL = /content security policy/i;

/**
 * Collects page errors and console errors for a journey's final assertion.
 *
 * `console: false` keeps only uncaught page errors, which is what an offline
 * journey can honestly claim: a relaunch with no network may log a failed fetch
 * for something optional without anything being wrong with the app.
 *
 * The first Content-Security-Policy refusal is also echoed to the runner's own
 * output. It arrives as a console error, so the final assertion would name it —
 * but only if the journey reaches that line, and a blocked resource usually
 * fails earlier as a plain timeout on a blank canvas. Echoing it once means the
 * violation text is in the failure output either way, without changing what the
 * assertion sees or how many times a journey reports.
 */
export function collectErrors(page: Page, options: { console?: boolean } = {}): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  if (options.console !== false) {
    let echoed = false;
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const text = message.text();
      errors.push(text);
      if (!echoed && CSP_REFUSAL.test(text)) {
        echoed = true;
        console.log(`[collectErrors] ${text}`);
      }
    });
  }
  return errors;
}

/** The hub's PWA toast, while one is covering the tiles. */
export function hubToast(page: Page): Promise<E2EHubToast | null> {
  return page.evaluate(() => window.__abyE2E?.hubToast() ?? null);
}

/**
 * The recovery card's button while that card is what the page is showing.
 *
 * Null everywhere else, including a page that has already left the card, so a
 * journey cannot tap a coordinate the card is not currently drawing.
 */
export function recoverState(page: Page): Promise<E2ERecoverState | null> {
  return page.evaluate(() => window.__abyE2E?.recover() ?? null);
}

/**
 * The first-run parent guide card while it covers the hub.
 *
 * Null in any other scene and once the guide has been seen, so a journey can
 * poll for "card up" / "card gone" without tapping a coordinate the card is
 * not currently drawing.
 */
export function parentGuideState(page: Page): Promise<E2EParentGuideState | null> {
  return page.evaluate(() => window.__abyE2E?.parentGuide() ?? null);
}

/** Whether the hub is accepting taps, per the grid's own entrance state. */
export function hubReady(page: Page): Promise<boolean> {
  return page.evaluate(() => window.__abyE2E?.hubReady() ?? false);
}

/** The parental gate and settings panel as the hub publishes them. */
export function settingsState(page: Page): Promise<E2ESettingsState> {
  return page.evaluate(
    () =>
      window.__abyE2E?.settings() ?? {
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
      },
  );
}

/** The Learning Progress overlay as it is drawing it, or null while it is closed. */
export function progressState(page: Page): Promise<E2EProgressState | null> {
  return page.evaluate(() => window.__abyE2E?.settings().progress ?? null);
}

/** The Parent Help overlay as it is drawing it, or null while it is closed. */
export function helpState(page: Page): Promise<E2EHelpState | null> {
  return page.evaluate(() => window.__abyE2E?.settings().help ?? null);
}

/** The hub's chip row and the selection it is filtering by. */
export function hubGroups(page: Page): Promise<E2EHubGroups> {
  return page.evaluate(() => window.__abyE2E?.hubGroups() ?? { selected: "all", chips: [] });
}

/** The hub's daily-budget state: whether the cap locked the tiles, and whether a nudge is up. */
export function hubPlayTime(page: Page): Promise<E2EHubPlayTime> {
  return page.evaluate(() => window.__abyE2E?.hubPlayTime() ?? { timeUp: false, nudging: false });
}

/**
 * Whether the hub is ready now, and still ready a couple of animation frames
 * later.
 *
 * One `true` is not proof: the flag can be withdrawn right after it is read
 * (the frame a rebuild starts, a resize, a page flip), and a tap taken in that
 * gap lands on a board that is entering. Two frames are enough to reject a
 * reading that is about to be invalidated, and short enough that a genuine
 * wait — the board reports false for about a second — is not extended.
 */
async function hubReadySettled(page: Page): Promise<boolean> {
  return page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const bridge = window.__abyE2E;
        if (!bridge?.hubReady()) {
          resolve(false);
          return;
        }
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve(bridge.hubReady()));
        });
      }),
  );
}

/**
 * Polls until the hub's tiles have finished entering and the board stays ready.
 *
 * A tile enters at scale 0 and cannot be hit until its tween ends, so for the
 * first second or so a tap lands on nothing. Waiting on the grid's own signal
 * is the alternative to sleeping past it — which would pass here and flake on
 * a slower host. The reading has to survive two frames because the value alone
 * can be a leftover from a grid that is already being replaced.
 */
export async function waitForHubReady(page: Page): Promise<void> {
  await expect
    .poll(() => hubReadySettled(page), {
      message: "the hub should finish building its grid and start accepting taps",
      timeout: SCENE_TIMEOUT,
    })
    .toBe(true);
}

/**
 * Closes the hub's PWA toast the way a parent does, by tapping its button.
 *
 * A first visit announces offline readiness, and the toast is drawn over the
 * tiles inside the canvas, so it swallows the next tap. The journey dismisses
 * it from the geometry the app publishes rather than tapping a guess: a blind
 * tap would hit a tile on any visit without a toast and pass for the wrong
 * reason. Bounded to two attempts, because the button scales in with the
 * toast's entrance and a tap in its first frame cannot hit it.
 */
export async function dismissHubToast(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const toast = await hubToast(page);
    if (!toast) return;
    await tapCanvas(page, toast.button);
    try {
      await expect
        .poll(() => hubToast(page), {
          message: "the toast should close when its button is tapped",
          timeout: 2_000,
        })
        .toBeNull();
      return;
    } catch (error) {
      // Still showing: only retry if we are still on the hub, so a tap that
      // somehow reached a tile fails loudly instead of being replayed.
      if ((await activeSceneKey(page)) !== "Hub") throw error;
    }
  }
  throw new Error("the hub toast's published button did not dismiss it");
}

/** Options for {@link openHub}. */
export interface OpenHubOptions {
  /**
   * Close a toast covering the tiles before returning. Default `true`; the boot
   * journey turns it off so it can assert the toast is reported at all.
   */
  dismissToast?: boolean;
}

/**
 * Waits for the built game's shell to be up: canvas, bridge, hub, a settled
 * grid, and no toast covering the tiles.
 *
 * Split out of {@link openHub} because a journey that reloads — the only way to
 * prove persistence, and the only way to relaunch while offline — arrives at
 * the same shell through a different navigation and must wait for the same
 * things.
 */
export async function settleHub(page: Page, options: OpenHubOptions = {}): Promise<void> {
  await expect(page.locator("canvas")).toBeVisible({ timeout: SCENE_TIMEOUT });
  await expect
    .poll(() => page.evaluate(() => typeof window.__abyE2E), {
      message: "?e2e=1 should install the read-only bridge",
      timeout: BRIDGE_TIMEOUT,
    })
    .toBe("object");
  await waitForScene(page, "Hub");
  await waitForHubReady(page);
  if (options.dismissToast !== false) await dismissHubToast(page);
}

/** Opens the built game and waits for the bridge and the hub. */
export async function openHub(page: Page, options: OpenHubOptions = {}): Promise<void> {
  await page.goto("/?e2e=1");
  await settleHub(page, options);
}

/**
 * Relaunches the app from the URL already open, then waits for the same shell.
 *
 * This is the navigation a player gets from a home-screen icon: no fresh URL,
 * no cache bypass — whatever the browser can serve from what it already holds.
 */
export async function reloadHub(page: Page, options: OpenHubOptions = {}): Promise<void> {
  await page.reload();
  await settleHub(page, options);
}

/** The scene key the bridge reports right now, or null mid-transition. */
export function activeSceneKey(page: Page): Promise<string | null> {
  return page.evaluate(() => window.__abyE2E?.activeSceneKey() ?? null);
}

/** Polls until the given scene is the active one. */
export async function waitForScene(
  page: Page,
  key: string,
  timeout = SCENE_TIMEOUT,
): Promise<void> {
  await expect
    .poll(() => activeSceneKey(page), {
      message: `the active scene should settle on ${key}`,
      timeout,
    })
    .toBe(key);
}

/** The hub tiles currently on screen, in registry order. */
export function hubTiles(page: Page): Promise<E2ERoundTarget[]> {
  return page.evaluate(() => window.__abyE2E?.hubTiles() ?? []);
}

/** How many profiles the app has stored. */
export function profileCount(page: Page): Promise<number> {
  return page.evaluate(() => window.__abyE2E?.profileCount() ?? -1);
}

/** How many stickers the active profile has earned. */
export function stickerCount(page: Page): Promise<number> {
  return page.evaluate(() => window.__abyE2E?.stickerCount() ?? -1);
}

/** How many progress dots are filled in the active game, 0 at round start. */
export function roundIndex(page: Page): Promise<number> {
  return page.evaluate(() => window.__abyE2E?.roundIndex() ?? -1);
}

/** The active scene's published round geometry, or null when it has none. */
export function roundGeometry(page: Page): Promise<E2ERoundGeometry | null> {
  return page.evaluate(() => window.__abyE2E?.roundGeometry() ?? null);
}

/**
 * Robot Path's live board, or null while another scene is active.
 *
 * The scene publishes its own palette, slots and Go button, so the journey taps
 * what the game is drawing rather than remembering the layout.
 */
export function robotPathState(page: Page): Promise<E2ERobotPathState | null> {
  return page.evaluate(() => window.__abyE2E?.robotPath() ?? null);
}

/**
 * Polls until Robot Path is on the given round with a solution and a pair of
 * palette arrows to tap.
 *
 * `solution` never lies about the intended route, so this wait also covers the
 * shared between-round delay without sleeping through it.
 */
export async function waitForRobotPathRound(
  page: Page,
  round: number,
  timeout = ROUND_TIMEOUT,
): Promise<E2ERobotPathState> {
  await expect
    .poll(
      async () => {
        const state = await robotPathState(page);
        return state !== null && state.round === round && state.solution.length > 0;
      },
      {
        message: `Robot Path round ${round} should be on the board with a solution`,
        timeout,
      },
    )
    .toBe(true);

  const state = await robotPathState(page);
  if (!state) throw new Error(`Robot Path round ${round} vanished between polling and reading`);
  return state;
}

/**
 * Fix-It Machine's live workshop, or null while another scene is active.
 *
 * The scene publishes the tape it is drawing, the one card that does not belong
 * and the geometry of its cards, tray and Go button, so the journey taps what
 * the game is showing rather than a remembered layout.
 */
export function fixItMachineState(page: Page): Promise<E2EFixItMachineState | null> {
  return page.evaluate(() => window.__abyE2E?.fixItMachine() ?? null);
}

/**
 * Polls until Fix-It Machine is on the given round with a tape to run.
 *
 * `solution` and `bugIndex` come from the round itself, so this wait also covers
 * the shared between-round delay without sleeping through it.
 */
export async function waitForFixItMachineRound(
  page: Page,
  round: number,
  timeout = ROUND_TIMEOUT,
): Promise<E2EFixItMachineState> {
  await expect
    .poll(
      async () => {
        const state = await fixItMachineState(page);
        return state !== null && state.round === round && state.cards.length > 0;
      },
      {
        message: `Fix-It Machine round ${round} should be on the bench with a tape`,
        timeout,
      },
    )
    .toBe(true);

  const state = await fixItMachineState(page);
  if (!state) throw new Error(`Fix-It Machine round ${round} vanished between polling and reading`);
  return state;
}

/**
 * Repeat Machine's authoring board, or null while another scene is active.
 *
 * The scene publishes the target, the child's authored program, and the move /
 * count card geometry, so a journey can author by tapping real cards instead of
 * poking scene internals.
 */
export function repeatMachineState(page: Page): Promise<E2ERepeatMachineState | null> {
  return page.evaluate(() => window.__abyE2E?.repeatMachine() ?? null);
}

/**
 * Polls until Repeat Machine is on the given round with its cards on screen.
 *
 * `target` comes from the round, so the journey never hardcodes the ramp.
 */
export async function waitForRepeatMachineRound(
  page: Page,
  round: number,
  timeout = ROUND_TIMEOUT,
): Promise<E2ERepeatMachineState> {
  await expect
    .poll(
      async () => {
        const state = await repeatMachineState(page);
        return (
          state !== null &&
          state.round === round &&
          state.actionOptions.length > 0 &&
          state.countOptions.length > 0
        );
      },
      {
        message: `Repeat Machine round ${round} should have its move and count cards`,
        timeout,
      },
    )
    .toBe(true);

  const state = await repeatMachineState(page);
  if (!state) throw new Error(`Repeat Machine round ${round} vanished between polling and reading`);
  return state;
}

/** Polls until the round's progress dots show `filled` completions. */
export async function waitForRoundIndex(
  page: Page,
  filled: number,
  timeout = ROUND_TIMEOUT,
): Promise<void> {
  await expect
    .poll(() => roundIndex(page), {
      message: `the board should show ${filled} completed round(s)`,
      timeout,
    })
    .toBe(filled);
}

/** Whether the active scene is mid watch-me demonstration (taps are consumed meanwhile). */
export function watchMeDemoPlaying(page: Page): Promise<boolean> {
  return page.evaluate(() => window.__abyE2E?.watchMeDemoPlaying() ?? false);
}

/** The grown-up co-play prompt strip as it is right now; hidden outside the between-rounds window. */
export function coPlayPrompt(page: Page): Promise<E2ECoPlayPromptState> {
  return page.evaluate(() => window.__abyE2E?.coPlayPrompt() ?? { visible: false, prompt: "" });
}

/**
 * Resolves with the co-play prompt text once one is showing, or "" after the timeout.
 *
 * The strip shows only for the celebration window between a completed round and
 * the next round rendering, so the wait polls inside the page per animation
 * frame — the frames the child sees — rather than round-tripping to the driver,
 * which could straddle the window on a loaded runner. A journey that completes
 * its rounds without ever resolving a non-empty prompt has proved nothing about
 * the strip, so callers assert on the returned text.
 */
export async function waitForCoPlayPrompt(page: Page, timeout = ROUND_TIMEOUT): Promise<string> {
  return page.evaluate(async (limit) => {
    const bridge = window.__abyE2E;
    if (!bridge) return "";
    const deadline = performance.now() + limit;
    return new Promise<string>((resolve) => {
      const step = (): void => {
        const state = bridge.coPlayPrompt();
        if (state.visible && state.prompt.trim() !== "") {
          resolve(state.prompt);
        } else if (performance.now() >= deadline) {
          resolve("");
        } else {
          requestAnimationFrame(step);
        }
      };
      step();
    });
  }, timeout);
}

/**
 * Polls until the given round is on the board with targets to act on.
 *
 * `targets` never lies about what is clickable, so this is also the wait that
 * covers the game's own between-round delay — no sleeping on 700 ms or 1.2 s.
 * A playing watch-me demonstration also holds the wait: its consumed taps
 * would swallow a journey's first tap exactly as they swallow a child's.
 */
export async function waitForPlayableRound(
  page: Page,
  round: number,
  timeout = ROUND_TIMEOUT,
): Promise<E2ERoundGeometry> {
  await expect
    .poll(
      async () => {
        const geometry = await roundGeometry(page);
        if (await watchMeDemoPlaying(page)) return false;
        return geometry !== null && geometry.round === round && geometry.targets.length > 0;
      },
      {
        message: `round ${round} should be on the board with playable targets`,
        timeout,
      },
    )
    .toBe(true);

  const geometry = await roundGeometry(page);
  if (!geometry) throw new Error(`round ${round} vanished between polling and reading`);
  return geometry;
}

/**
 * Taps the hub tile for a registry index and waits for its scene.
 *
 * The tile is found by the index the bridge publishes, not by position. Narrow
 * hubs page their tiles, so the helper swipes from a published tile's geometry
 * until the requested page is visible.
 */
export async function launchGame(page: Page, index: number, sceneKey: string): Promise<void> {
  await waitForScene(page, "Hub");
  await waitForHubReady(page);

  const deadline = Date.now() + SCENE_TIMEOUT;
  for (;;) {
    const tiles = await hubTiles(page);
    const tile = tiles.find((candidate) => candidate.id === String(index));
    if (tile) {
      await tapCanvas(page, tile);
      await waitForScene(page, sceneKey);
      return;
    }

    if (Date.now() >= deadline) {
      throw new Error(`hub tile ${index} (${sceneKey}) was not visible after paging the hub`);
    }

    const first = tiles[0];
    if (!first) throw new Error("the hub published no tiles to swipe from");

    const before = tiles.map((candidate) => candidate.id);
    await dragCanvas(page, first, { x: first.x * 0.25, y: first.y });
    await expect
      .poll(
        async () => {
          const next = await hubTiles(page);
          return next.length > 0 && next.some((candidate) => !before.includes(candidate.id));
        },
        { message: `the hub should page forward toward tile ${index}`, timeout: SCENE_TIMEOUT },
      )
      .toBe(true);
    await waitForHubReady(page);
  }
}

/**
 * Leaves a game the way a player does: hold the back control, then wait for the
 * hub. The hold is the parental gate, so it cannot be short-circuited - but it
 * is held until the hub appears rather than for a fixed duration, because the
 * gate counts scene time and a loaded runner renders fewer frames per second.
 */
export async function returnToHub(page: Page): Promise<void> {
  await holdCanvasUntil(page, BACK_BUTTON, async () => (await activeSceneKey(page)) === "Hub");
  await waitForScene(page, "Hub");
  await waitForHubReady(page);
  await dismissHubToast(page);
}

/** Taps a published target's centre. */
export async function tapTarget(page: Page, target: E2ERoundTarget): Promise<void> {
  await tapCanvas(page, target);
}

/**
 * Seeds one profile that has already earned `gameId`'s sticker and won it
 * `wins` times, through the real v2 payload the app boots from.
 *
 * The seed goes in before the first navigation (`addInitScript`), so the
 * derivation under test — lifetime wins in, shelf tier out — runs on the
 * app's own load path exactly as it would for a returning player. Day keys
 * and timestamps are computed in the page from the local clock: a literal
 * `YYYY-MM-DD` for "today" would stop meaning today tomorrow.
 */
export async function seedWinsProfile(page: Page, gameId: string, wins: number): Promise<void> {
  await page.addInitScript(
    ({ key, id, winCount }: { key: string; id: string; winCount: number }) => {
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
      const payload = {
        schemaVersion: 1,
        activeProfileId: "p1",
        profiles: [
          {
            id: "p1",
            avatarId: "cat",
            createdAt: at(-30, 9),
            stickers: { [id]: { earned: true, earnedAt: at(-12, 10) } },
            playTime: { limitMinutes: null, usedMinutes: 0, lastUsedDate: dayKey(0) },
            progress: {
              [id]: {
                plays: winCount,
                wins: winCount,
                correct: winCount * 9,
                wrong: winCount,
                lastPlayedAt: at(0, 10),
                recent: [],
              },
            },
            activity: [{ day: dayKey(0), plays: winCount }],
            insights: {
              currentStreakDays: 1,
              bestStreakDays: 1,
              lastStreakDay: dayKey(0),
              limitHitDays: 0,
              lastLimitHitDay: dayKey(-30),
            },
          },
        ],
        settings: {},
      };
      try {
        window.localStorage.setItem(key, JSON.stringify(payload));
      } catch {
        // An opaque origin has no storage to seed; the app then boots its
        // defaults, and the journey's first assertion fails loudly rather
        // than here.
      }
    },
    { key: STORAGE_KEY, id: gameId, winCount: wins },
  );
}

/**
 * Seeds a settled voiced session before the first navigation: the stubbed
 * speech engine always reports one installed voice, so voice availability
 * reads `available` from the first check.
 *
 * Journeys that assert their very first gesture lands were written against
 * voiced sessions. In a real silent session (sound off or no voice engine)
 * the Watch Me demo autoplays and that first tap is legitimately consumed
 * as the demo-skip tap (RM-24), which under a headless engine without
 * voices made those assertions race the demo. Seeding voiced restores the
 * conditions the journeys intend; silent-session behaviour stays covered by
 * the unit suites.
 */
export async function seedVoicedEngine(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const voice = {
      name: "Journey Voice",
      lang: "en-US",
      voiceURI: "journey-voice",
      default: true,
      localService: true,
    };
    const listeners = new Set<(event: Event) => void>();
    const synth = {
      getVoices: () => [voice],
      speak: () => {},
      cancel: () => {},
      pause: () => {},
      resume: () => {},
      speaking: false,
      pending: false,
      paused: false,
      addEventListener: (_type: string, listener: (event: Event) => void) => {
        listeners.add(listener);
      },
      removeEventListener: (_type: string, listener: (event: Event) => void) => {
        listeners.delete(listener);
      },
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
  });
}

/** The stored lifetime win count for one game, or null before any save. */
export async function storedWins(page: Page, gameId: string): Promise<number | null> {
  const stored = await readStoredV2(page);
  const profiles = stored?.profiles;
  if (!Array.isArray(profiles) || profiles.length === 0) return null;
  const profile = profiles[0];
  if (typeof profile !== "object" || profile === null) return null;
  const progress = (profile as Record<string, unknown>).progress;
  if (typeof progress !== "object" || progress === null) return null;
  const game = (progress as Record<string, unknown>)[gameId];
  if (typeof game !== "object" || game === null) return null;
  const wins = (game as Record<string, unknown>).wins;
  return typeof wins === "number" ? wins : null;
}

/**
 * The share of the given game-space points whose screenshot pixel reads as
 * the mastery frame's gold (`0xffc93c` over the page's cream ground).
 *
 * Tier treatment is deliberately wordless on the child-facing canvas, so the
 * shelf ring and the celebration frame have no text or bridge signal to
 * assert on — the pixels are the behaviour. A point counts as gold when it
 * is warm and saturated (red well above blue), which is what antialiased
 * gold over cream or pastel tiles compresses to; the journey polls a
 * fraction rather than a single pixel because frames antialias and tiles
 * breathe. The screenshot is decoded in the page, where the same canvas
 * that rendered the game can read it back.
 */
export async function goldSampleFraction(page: Page, points: GamePoint[]): Promise<number> {
  const shot = await page.screenshot();
  const box = await canvasBox(page);
  const pagePoints = points.map((point) => toPagePoint(box, point));
  return page.evaluate(
    async ({ bytes, samples }: { bytes: number[]; samples: GamePoint[] }) => {
      const imageUrl = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: "image/png" }),
      );
      const img = new Image();
      img.src = imageUrl;
      await img.decode();
      URL.revokeObjectURL(imageUrl);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx || samples.length === 0) return 0;
      ctx.drawImage(img, 0, 0);
      let gold = 0;
      for (const sample of samples) {
        const x = Math.min(canvas.width - 1, Math.max(0, Math.round(sample.x)));
        const y = Math.min(canvas.height - 1, Math.max(0, Math.round(sample.y)));
        const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
        if (r > 170 && g > 100 && b < 185 && r - b > 55) gold += 1;
      }
      return gold / samples.length;
    },
    { bytes: Array.from(shot), samples: pagePoints },
  );
}
