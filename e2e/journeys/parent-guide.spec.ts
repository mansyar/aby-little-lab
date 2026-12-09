import { expect, type Page, test } from "@playwright/test";
import type { E2EParentGuideState } from "../../src/game/e2eBridgeTypes";
import { GAME_REGISTRY } from "../../src/game/gameRegistry";
import { tapCanvas } from "../fixtures/canvas";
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
 * The first-run parent guide journey (spec AC-1, AC-2, AC-3, AC-6, AC-7).
 *
 * Everything is driven through what the app publishes: the card state comes
 * from the bridge and its buttons are tapped at the published centres, so a
 * journey cannot pass by tapping a coordinate the card is not drawing. The
 * legacy-save journey ages the real stored payload by removing the seen
 * flag, exactly like a save written before the guide existed, and the
 * no-voice journey stubs the speech engine to a settled empty list before
 * the app's first script runs.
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
