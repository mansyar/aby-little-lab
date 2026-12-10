import { expect, test } from "@playwright/test";
import {
  collectErrors,
  coPlayPrompt,
  launchGame,
  openHub,
  roundIndex,
  tapTarget,
  waitForCoPlayPrompt,
  waitForPlayableRound,
  waitForRoundIndex,
} from "../fixtures/game";

/**
 * FR-3 / AC-3, discrete-choice family: three rounds of Add It Up, tapping the
 * card the game itself marks as the total.
 *
 * The game has six rounds; three is the sample the track asks for, and stopping
 * there keeps the journey representative rather than exhaustive.
 *
 * Between rounds the grown-up gets a co-play prompt (RM-25): each completed
 * round must show one before the next round renders, and it must clear again
 * so play is never blocked by it. Merely finishing the rounds would pass with
 * the strip absent, so the prompt is asserted as a positive control.
 */

test("Add It Up advances three rounds of tap choices", async ({ page }) => {
  test.setTimeout(120_000);

  const errors = collectErrors(page);
  await openHub(page);
  await launchGame(page, 15, "AddItUp");
  expect(await roundIndex(page)).toBe(0);

  for (let round = 0; round < 3; round += 1) {
    const geometry = await waitForPlayableRound(page, round);
    expect(geometry.targets, "the correct answer card is the one published target").toHaveLength(1);

    if (round > 0) {
      expect(
        (await coPlayPrompt(page)).visible,
        "the previous co-play prompt clears before the next round plays",
      ).toBe(false);
    }

    await tapTarget(page, geometry.targets[0]);

    const prompt = await waitForCoPlayPrompt(page);
    expect(prompt, "a grown-up co-play prompt shows between rounds").not.toBe("");

    await waitForRoundIndex(page, round + 1);
  }

  expect(errors, "answering three rounds should log no page or console errors").toEqual([]);
});
