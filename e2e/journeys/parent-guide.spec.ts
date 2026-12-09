import { expect, type Page, test } from "@playwright/test";
import type { E2EParentGuideState } from "../../src/game/e2eBridgeTypes";
import { GAME_REGISTRY } from "../../src/game/gameRegistry";
import { holdCanvasUntil, tapCanvas } from "../fixtures/canvas";
import {
  activeSceneKey,
  collectErrors,
  helpState,
  launchGame,
  openHub,
  parentGuideState,
  reloadHub,
  settingsState,
  settleHub,
} from "../fixtures/game";
import { STORAGE_KEY } from "../fixtures/shell";

/**
 * The first-run parent guide journey (spec AC-1…AC-8).
 *
 * Everything is driven through what the app publishes: the card state comes
 * from the bridge and its buttons are tapped at the published centres, so a
 * journey cannot pass by tapping a coordinate the card is not drawing. The
 * legacy-save journey ages the real stored payload by removing the seen
 * flag, exactly like a save written before the guide existed, and the
 * no-voice journeys stub the speech engine before the app's first script
 * runs — one settled-empty, one mutable so voices can arrive mid-journey.
 * Settings is opened the parent's way, with the three-second hold on the
 * published gate, and its voice line and reset row are tapped/read at the
 * centres the bridge publishes.
 */

test.setTimeout(120_000);

/** Polls until the guide card publishes its hold instruction. */
async function pollGuide(page: Page): Promise<E2EParentGuideState> {
  await expect
    .poll(async () => (await parentGuideState(page))?.gesture ?? null, {
      message: "the unseen hub should publish the parent guide card",
      timeout: 10_000,
    })
    .toContain("three seconds");
  const state = await parentGuideState(page);
  if (!state) throw new Error("the parent guide card should still be published");
  return state;
}

/** The settled no-voice notice, exactly as the card and Settings draw it. */
const NO_VOICE_LINE = "No voice is available yet, so stories can't be read aloud.";
/** The available line on a fresh profile (no stored voice preference). */
const AVAILABLE_LINE = "Voice: Default (device)";

/** Opens Settings with the parental hold on the published gate. */
async function openSettings(page: Page): Promise<void> {
  const closed = await settingsState(page);
  if (!closed.gate) throw new Error("the hub should publish the settings gate");
  await holdCanvasUntil(page, closed.gate, async () => (await settingsState(page)).open);
}

/**
 * Stubs the speech engine with a mutable voice list before the app loads, so
 * a journey can settle it empty and later deliver voices via `voiceschanged`
 * — the AC-8 arrival — without a reload.
 */
async function installMutableVoiceStub(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const captured = new Set<(event: Event) => void>();
    let voices: { name: string; lang: string; voiceURI: string }[] = [];
    const synth = {
      getVoices: () => voices,
      addEventListener: (_type: string, listener: (event: Event) => void) => {
        captured.add(listener);
      },
      removeEventListener: (_type: string, listener: (event: Event) => void) => {
        captured.delete(listener);
      },
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
    Object.defineProperty(window, "__stubSetVoices", {
      configurable: true,
      value: (next: { name: string; lang: string; voiceURI: string }[]) => {
        voices = next;
        for (const listener of captured) listener(new Event("voiceschanged"));
      },
    });
  });
}

/** Replaces the stubbed voice list and fires `voiceschanged`, as the OS would. */
async function setStubVoices(
  page: Page,
  voices: { name: string; lang: string; voiceURI: string }[],
): Promise<void> {
  await page.evaluate((next) => {
    const set = (window as unknown as { __stubSetVoices?: (v: unknown) => void }).__stubSetVoices;
    set?.(next);
  }, voices);
}

/** Removes the seen flag from the stored settings, leaving a pre-guide save. */
async function ageStoredSave(page: Page): Promise<void> {
  await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (raw === null) throw new Error("no stored payload to age");
    const stored = JSON.parse(raw) as { settings?: Record<string, unknown> };
    if (!stored.settings) throw new Error("no stored settings to age");
    delete stored.settings.parentGuideSeen;
    localStorage.setItem(key, JSON.stringify(stored));
  }, STORAGE_KEY);
}

test("a fresh profile shows the parent guide card with its hold instruction", async ({ page }) => {
  const errors = collectErrors(page);
  await openHub(page);
  await settleHub(page);

  const state = await pollGuide(page);
  expect(state.voiceLine.length).toBeGreaterThan(0);
  expect(state.guideButton).not.toBeNull();
  expect(state.dismissButton).not.toBeNull();
  expect(errors).toEqual([]);
});

test("a legacy save without the seen flag shows the card again after reload", async ({ page }) => {
  const errors = collectErrors(page);
  await openHub(page);
  await settleHub(page);
  await pollGuide(page);

  await ageStoredSave(page);
  await reloadHub(page);
  await settleHub(page);

  const state = await pollGuide(page);
  expect(state.gesture).toContain("three seconds");
  expect(errors).toEqual([]);
});

test("dismissing the card persists across a reload", async ({ page }) => {
  const errors = collectErrors(page);
  await openHub(page);
  await settleHub(page);
  const state = await pollGuide(page);

  await tapCanvas(page, state.dismissButton);
  await expect
    .poll(async () => parentGuideState(page), {
      message: "dismissing should take the card down at once",
      timeout: 5_000,
    })
    .toBeNull();

  await reloadHub(page);
  await settleHub(page);
  expect(await parentGuideState(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("the guide button opens Settings help at the parental-lock topic", async ({ page }) => {
  const errors = collectErrors(page);
  await openHub(page);
  await settleHub(page);
  const state = await pollGuide(page);
  if (!state.guideButton) throw new Error("the card should publish its guide button");

  await tapCanvas(page, state.guideButton);

  await expect
    .poll(async () => (await settingsState(page)).open, {
      message: "the guide button should open Settings",
      timeout: 5_000,
    })
    .toBe(true);
  await expect
    .poll(async () => (await helpState(page))?.topicId, {
      message: "the guide button should land Help on the parental-lock topic",
      timeout: 5_000,
    })
    .toBe("parental-lock");
  expect(errors).toEqual([]);
});

test("under a settled no-voice engine the notice shows and a tile still launches", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const captured = new Set<(event: Event) => void>();
    const synth = {
      getVoices: () => [],
      addEventListener: (_type: string, listener: (event: Event) => void) => {
        captured.add(listener);
      },
      removeEventListener: (_type: string, listener: (event: Event) => void) => {
        captured.delete(listener);
      },
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
    Object.defineProperty(window, "__stubVoicesChanged", {
      configurable: true,
      value: () => {
        for (const listener of captured) listener(new Event("voiceschanged"));
      },
    });
  });
  await openHub(page);
  await settleHub(page);
  await pollGuide(page);

  await page.evaluate(() => {
    const fire = (window as unknown as { __stubVoicesChanged?: () => void }).__stubVoicesChanged;
    fire?.();
  });
  await expect
    .poll(async () => (await parentGuideState(page))?.voiceLine, {
      message: "the settled empty engine should swap in the no-voice notice",
      timeout: 10_000,
    })
    .toBe("No voice is available yet, so stories can't be read aloud.");

  const first = GAME_REGISTRY[0];
  if (!first) throw new Error("the registry should publish a first game");
  await launchGame(page, 0, first.sceneKey);
  await expect
    .poll(async () => activeSceneKey(page), {
      message: "the first tile should launch under the card",
      timeout: 10_000,
    })
    .toBe(first.sceneKey);
  expect(errors).toEqual([]);
});

test("opening Settings once marks the guide seen across a reload", async ({ page }) => {
  const errors = collectErrors(page);
  await openHub(page);
  await settleHub(page);
  await pollGuide(page);

  await openSettings(page);
  await expect
    .poll(async () => (await settingsState(page)).open, {
      message: "the hold should open Settings",
      timeout: 5_000,
    })
    .toBe(true);

  await reloadHub(page);
  await settleHub(page);
  expect(await parentGuideState(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("Reset in Settings clears the seen flag so guidance returns on the hub", async ({ page }) => {
  const errors = collectErrors(page);
  await openHub(page);
  await settleHub(page);
  await pollGuide(page);

  await openSettings(page);
  await expect
    .poll(async () => (await settingsState(page)).resetRow !== null, {
      message: "the open panel should publish its Reset Progress row",
      timeout: 5_000,
    })
    .toBe(true);
  const resetRow = (await settingsState(page)).resetRow;
  if (!resetRow) throw new Error("the panel should publish its reset row centre");

  await tapCanvas(page, resetRow);
  await expect
    .poll(async () => (await settingsState(page)).resetConfirm !== null, {
      message: "the reset row should open the confirmation modal",
      timeout: 5_000,
    })
    .toBe(true);
  const resetConfirm = (await settingsState(page)).resetConfirm;
  if (!resetConfirm) throw new Error("the modal should publish its confirm centre");

  await tapCanvas(page, resetConfirm);
  await expect
    .poll(async () => (await settingsState(page)).resetConfirm, {
      message: "confirming should take the modal down",
      timeout: 5_000,
    })
    .toBeNull();

  await reloadHub(page);
  await settleHub(page);
  const state = await pollGuide(page);
  expect(state.gesture).toContain("three seconds");
  expect(errors).toEqual([]);
});

test("settled voices clear the notice and the Settings line live, without a reload", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await installMutableVoiceStub(page);
  await openHub(page);
  await settleHub(page);
  await pollGuide(page);

  // Settle empty on the hub surface: the card swaps in its notice.
  await setStubVoices(page, []);
  await expect
    .poll(async () => (await parentGuideState(page))?.voiceLine, {
      message: "the settled empty engine should swap in the no-voice notice",
      timeout: 10_000,
    })
    .toBe(NO_VOICE_LINE);

  // Voices arrive on the hub surface: notice clears, no reload.
  await setStubVoices(page, [{ name: "Stub Voice", lang: "en-US", voiceURI: "stub-voice" }]);
  await expect
    .poll(async () => (await parentGuideState(page))?.voiceLine, {
      message: "arriving voices should clear the hub notice at once",
      timeout: 10_000,
    })
    .toBe(AVAILABLE_LINE);

  // Back to settled-empty, then into Settings: its line agrees (AC-7).
  await setStubVoices(page, []);
  await expect
    .poll(async () => (await parentGuideState(page))?.voiceLine, {
      message: "the notice should return when the list settles empty again",
      timeout: 10_000,
    })
    .toBe(NO_VOICE_LINE);
  await openSettings(page);
  await expect
    .poll(async () => (await settingsState(page)).voiceLine, {
      message: "Settings should show the same unavailable line",
      timeout: 10_000,
    })
    .toBe(NO_VOICE_LINE);

  // Voices arrive while Settings is up: its line clears, no reload (AC-8).
  await setStubVoices(page, [{ name: "Stub Voice", lang: "en-US", voiceURI: "stub-voice" }]);
  await expect
    .poll(async () => (await settingsState(page)).voiceLine, {
      message: "arriving voices should clear the Settings line at once",
      timeout: 10_000,
    })
    .toBe(AVAILABLE_LINE);

  // After a reload the guide is seen, so no card — but Settings still shows
  // its standalone line, live in both directions (FR-6).
  await reloadHub(page);
  await settleHub(page);
  expect(await parentGuideState(page)).toBeNull();
  await openSettings(page);
  await setStubVoices(page, []);
  await expect
    .poll(async () => (await settingsState(page)).voiceLine, {
      message: "a seen guide should still leave Settings its unavailable line",
      timeout: 10_000,
    })
    .toBe(NO_VOICE_LINE);
  await setStubVoices(page, [{ name: "Stub Voice", lang: "en-US", voiceURI: "stub-voice" }]);
  await expect
    .poll(async () => (await settingsState(page)).voiceLine, {
      message: "arriving voices should clear the standalone line at once",
      timeout: 10_000,
    })
    .toBe(AVAILABLE_LINE);
  expect(errors).toEqual([]);
});
