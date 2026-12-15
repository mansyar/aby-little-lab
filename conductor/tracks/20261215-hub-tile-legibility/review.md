# Review: Raise hub tile icon legibility and label the picks ribbon

- **Track:** `20261215-hub-tile-legibility`
- **Type:** `chore`
- **Branch:** `t3/hub-tile-legibility`
- **Range:** `89df9eb6b3568f009967279db86ce41bc17ec61b..HEAD` (excluding `conductor/`)
- **Date:** `2026-12-15T18:46:53+11:00`
- **Verdict:** `PASS` (round 2; all round-1 findings fixed, no new defects)

## Summary

All 11 changed files satisfy FR-1–FR-5, NFR-1–NFR-3 and AC-1–AC-5: the 13
overridden board tiles are raised from 52 px to 60 px (4 px spread, label
clearance ≥ 23.8 px wide and ≥ 32 px paged), the Today's-picks ribbon renders
one board-named 16 px label per pick with entrance/dimming/teardown ownership,
and `tile_fix_it_machine.svg` gains a persistent spanner motif distinct from
`tile_robot_path.svg` at the 160 px tier. No Critical or High defects. One Medium
finding (ribbon icons of overridden games could protrude into the chip band) and
two Low findings (stale icon-only prose, missing scene-level dim assertion) were
fixed in Phase R1 at checkpoint `df32eb52`. The round-2 delta review confirms
all three resolved with no new defects, so the final verdict is `PASS`.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static | `pnpm check` | pass | `verification/integrated.md` |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md` |
| unit + coverage | `pnpm test:coverage` | pass — 188 files / 4,094 tests; 95.99/87.72/95.49/97.73 | `verification/integrated.md` |
| build + validators | `pnpm build`, bundle/module-size/texture/PWA/docs | pass — shell 192.7 kB ≤ 200 kB; PWA 16/16; docs 5/5 | `verification/integrated.md` |
| full gate | `pnpm verify` | pass, exit 0 | `verification/integrated.md` |

Freshness: `git diff --name-only 60aa2acf..HEAD -- . ':!conductor'` is empty, so
the integrated results were reused rather than re-run. Reviewer was read-only;
`git status --porcelain` remained clean.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T3 | `hubTiles.test.ts`, `gameRegistry.test.ts` | covered |
| FR-2 | P1.T2 | `hubTiles.test.ts` clearance guard (wide + paged) | covered |
| FR-3 | P2.T1 | `ribbonRow.ts`, `hubScene.test.ts`, `hub-1280x1024.png` | covered |
| FR-4 | P2.T2 | `tile_fix_it_machine.svg`, `artGroups.test.ts`, `hub-robot-tiles.png` | covered |
| FR-5 | P1.T3.3, P2.T3.3 | full suite; gesture/filter/swipe/album/shelf suites unchanged | covered |
| NFR-1 | bundle guard | 192.7 kB ≤ 200 kB; no dependency added | covered |
| NFR-2 | diff audit | no storage/schema/settings change | covered |
| NFR-3 | diff audit | no audio/voice/caption change | covered |
| AC-1 | P1.T3 | parity assertions across 25 tiles | covered |
| AC-2 | P1.T2 | clearance assertions in both layouts | covered |
| AC-3 | P2.T3 | one-label-per-pick + teardown assertions | covered |
| AC-4 | P2.T3 | 160 px texture assertions + robot close-up | covered |
| AC-5 | P2.T3 | existing suites pass unchanged | covered |

## Findings

### Critical

- `<none>`

### High

- `<none>`

### Medium

- **F1 — Overridden ribbon icons protrude into group chip labels**
  - **File:** `src/game/hub/ribbonRow.ts:77`
  - **What:** `entry.iconOffsetY` (−44, calibrated for the wide board's `TILE_ICON_Y_OFFSET` of −40) is added directly to the ribbon `centerY` (166) instead of being anchored relative to `RIBBON_ICON_Y_OFFSET` (−16). With `iconDisplay` now 60, an overridden game picked for Today's Picks renders its icon at y = 122 (top edge 92), 28 px above non-overridden ribbon icons (y = 150) and 16 px above `RIBBON_TOP` (108). The three picks in the captured screenshot did not exercise this.
  - **Why:** For any of the 13 overridden games, the icon top edge lands on `CHIP_LABEL_Y` (92) of the group chips above, breaking vertical alignment parity across the ribbon row.
  - **Fix:** Anchor ribbon icons on `RIBBON_ICON_Y_OFFSET`, preserving any per-tile delta from `TILE_ICON_Y_OFFSET`, so overridden icons stay inside the ribbon band `[108, 224]` while still clearing their label (12.4–16.4 px ≥ 4 px).
  - **Requirement:** none (FR-3 ribbon geometry robustness)
  - **Test gap:** Assert in the existing ribbon test in `src/__tests__/scenes/hubScene.test.ts` that an overridden game's ribbon icon top edge is ≥ `RIBBON_TOP` (108).

### Low

- **F2 — Stale icon-only comments and test description**
  - **File:** `src/game/hub/hubGridConstants.ts:35`, `src/__tests__/scenes/hubScene.test.ts:1131`
  - **What:** JSDoc still calls the ribbon 'a textless row of icon-only tiles' and the test title still reads 'derives the ribbon from stored progress: icon-only tiles for the three picks'.
  - **Why:** Contradicts the FR-3 ribbon labels just added.
  - **Fix:** Update both strings to describe labelled ribbon tiles.
  - **Requirement:** FR-3
  - **Test gap:** none

- **F3 — HubScene time-up test does not assert ribbon decoration dimming**
  - **File:** `src/__tests__/scenes/hubScene.test.ts:1259`
  - **What:** The existing time-up test asserts only tile alpha/interactivity; `dimRibbonDecorations`/`restoreRibbonDecorations` wiring in `HubScene` is verified only at helper-unit level.
  - **Why:** A regression dropping the dim/restore calls would not be caught at scene level.
  - **Fix:** Extend the existing time-up test to assert ribbon icons and labels receive alpha 0.45 without a scale change.
  - **Requirement:** FR-5
  - **Test gap:** scene-level ribbon decoration alpha assertion

## Overrides

- `<none>` — strict mode; all findings are being fixed.

## Plan compliance

Both phases are verified with checkpoints `6aeb975b` and `fea4402e`; P1.T1–P1.T3 and P2.T1–P2.T3 are `[x]` with evidence. All five reported deviations were reviewed and accepted as minimal and necessary. No task was silently dropped.

## Out of scope

- The reviewer noted that `buildPageGrid` uses the fixed `PAGED_ICON_DISPLAY`/`PAGED_ICON_Y_OFFSET` for all tiles rather than per-tile overrides. This is pre-existing behaviour; FR-2/AC-2 remain covered (non-overridden tiles exercise 84/−46 at 32 px clearance). Recorded as an observation, not a finding.

## Debt

- `<none>`

## Doc sync

`pending` — no product, guideline or tech-stack statement was invalidated by this track; will be confirmed `none` after the fix round.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 | 2 | 0 (Phase R1 queued) |
| 2 | PASS | 0 | 0 | 0 | 0 | 3 (F1, F2, F3 fixed at `df32eb52`) |
