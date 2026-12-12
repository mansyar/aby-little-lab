# Rework: Browser Journeys hub-tap failures (2026-12-12)

Post-review tower decision `action=rework` (fix-first, in-branch): the release
PR's CI on head `0282cded` failed deterministically (run 48935002900, attempts
1 and 2 identical) in Browser Journeys shard 1 of 2:

- `e2e/journeys/hub-groups.spec.ts` — "tapping letters should select it":
  filter selection stayed `all` (15s timeout).
- `e2e/journeys/hub-todays-picks.spec.ts` — ribbon pick tap did not launch
  ShapeSorter.

21 shard-1 tests passed; Quality Gates were green. The release diff itself is
docs+version only, so the root cause was in pre-existing app/harness code.

## Root cause (evidence)

CI artifact `e2e-test-results-shard-1` (screenshots + `error-context.md`)
downloaded from run 48935002900 shows the first-run **ParentGuideCard**
visible over the hub top band in both failures. The card is a documented
intentional interactive sink (`src/components/ParentGuideCard.ts`,
`HubScene.createParentGuideCard`): until `parentGuideSeen` is set, taps on
the panel activate nothing beneath it by design. The two failing journeys
tapped the filter chips / ribbon picks *through* the card without dismissing
it first — a harness gap, not a product defect (hypotheses 2–4 excluded by
the screenshot evidence; hypothesis 1 confirmed).

## Fix

Commit `232ef15b` — `test(e2e): mark parent guide seen in hub-groups and
todays-picks journeys` (harness only, no product change):

- `e2e/journeys/hub-todays-picks.spec.ts`: seeds `parentGuideSeen: true` in
  the stored settings (precedent: `hub-child-sticker-album.spec.ts`).
- `e2e/journeys/hub-groups.spec.ts`: mirrors the `parent-guide.spec.ts`
  stored-settings pattern — edits the persisted settings to set
  `parentGuideSeen: true`, reloads, asserts the card is gone
  (`parentGuideState()` null), then taps.

Red→green locally (headless Chromium, `--retries=0`):

- Before fix: both specs failed (2 failed).
- After fix: both specs passed (2 passed); `parent-guide.spec.ts` still
  passed (8 passed); `pnpm typecheck` and `pnpm check` clean.

## CI verdicts

- Head `0282cded` (run 48935002900): Browser Journeys shard 1 FAILED on both
  attempts; rollup failed; Quality Gates success.
- Head `232ef15b` (run 48939839575): **all 8 checks passed, 0 failed** —
  Quality Gates, Browser Journeys shards 1+2, webkit/firefox/mobile-chromium
  engines, and the Browser Journeys rollup (required) all success; Deploy to
  Coolify skipped (expected on PRs).

## Notes discipline

No shipped behavior changed (test-harness seeding only), so
`docs/release-notes-v1.29.0.md` is untouched by this rework and remains
DRAFT. This evidence commit is the follow-up archival record; `pr_url`
unchanged.
