# Phase R1 Verification — Review Fixes (F1, F2, F3)

- Track: `20261215-hub-tile-legibility`
- Phase: R1 — Review Fixes (round 1)
- Date: 2026-12-15
- Branch: `t3/hub-tile-legibility`
- Base commit: `d29e12a45674394e33b61f6f1946616dd060c120`
- Head commit (verified code): `c3a0571fb908cce987083d04af270b84e6f76226`
- Result: **verified**

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Targeted unit | `pnpm exec vitest run --coverage.enabled=false src/__tests__/scenes/hubScene.test.ts` | 0 | 1 file / 67 tests passed. |
| Lint / format | `pnpm check` (via `pnpm verify:quick`) | 0 | Biome checked 436 files; no fixes applied. |
| Typecheck | `pnpm typecheck` (via `pnpm verify:quick`) | 0 | `tsc --noEmit` and `tsc --noEmit -p e2e/tsconfig.json` clean. |
| Quick verification | `pnpm verify:quick` | 0 | 90 related test files / 1,919 tests passed across the 11 changed source files since merge-base `89df9eb6b3568f009967279db86ce41bc17ec61b`. |
| Full verification | `pnpm verify` | 0 | check, typecheck, full `test:coverage`, build, bundle guard (shell entry `index-DepL0Iu3.js` = 192.7 kB <= 200 kB), module-size guard (13 warnings, no failures), texture guard (330 SVGs / 78.67 MiB), PWA guard (16 passed), docs guard (5 passed, including frozen living-suite truth). |

All commands were run synchronously in the foreground and waited for exit before the next step. No command was backgrounded.

## Finding-to-change map

| Finding | Exact change | Test that proves it |
|---|---|---|
| **F1** — overridden ribbon icons protrude into chip labels | `src/game/hub/ribbonRow.ts`: ribbon icon y is now `centerY + RIBBON_ICON_Y_OFFSET + ((entry.iconOffsetY ?? TILE_ICON_Y_OFFSET) - TILE_ICON_Y_OFFSET)`. Non-overridden picks stay at y = 150; overridden picks (e.g. `alphabet-match`, display 60 / offset -44) move to y = 146, top edge 116 >= `RIBBON_TOP` 108, still clearing their label. `TILE_ICON_Y_OFFSET` added to the `hubGridConstants` import. | Existing ribbon test `derives the ribbon from stored progress: labelled ribbon tiles for the three picks` in `src/__tests__/scenes/hubScene.test.ts`: builds a ribbon with the known overridden game `alphabet-match` and asserts its icon top edge (`iconY - iconDisplay / 2`) `>= RIBBON_TOP`. Deterministic — does not depend on the daily pick rotation. |
| **F2** — stale icon-only prose | `src/game/hub/hubGridConstants.ts`: the `RIBBON_TOP` JSDoc now describes "a row of labelled tiles … each pick pairs its icon with a board-named text label beneath it" instead of "a textless row of icon-only tiles". `src/__tests__/scenes/hubScene.test.ts`: ribbon test title changed from "icon-only tiles for the three picks" to "labelled ribbon tiles for the three picks". | `pnpm verify` passes the docs guard; the renamed test title and updated JSDoc are exercised by the passing targeted and quick suites. |
| **F3** — no scene-level ribbon dim assertion | No production change (wiring already correct). `src/__tests__/scenes/hubScene.test.ts`: the existing time-up test `locks tiles with a moon badge once the daily limit is reached` now reads the live `ribbonDecorations`, asserts both an image icon and a text label are present, asserts each receives `setAlpha(TIME_UP_TILE_ALPHA)` (0.45) with `setScale` never called at `TIME_UP_TILE_SCALE` (0.97), then raises the cap, calls `refreshPlayTimeState()`, and asserts each returns to `setAlpha(1)` still without a scale change. | That same extended time-up test; passes in the targeted run and in both verification commands. |

## Deviations

- None. All changes are confined to the three files named in the phase `Touches`. No new test file or `it()` case was added — assertions were added inside the two existing named tests, so the frozen living-suite truth (188 test files / 4,094 tests) is unchanged and the docs guard stayed green.

## Notes

- The F1 anchor preserves a zero delta for non-overridden tiles (`TILE_ICON_Y_OFFSET` used as the fallback), so their y remains 150 exactly; only the per-tile delta beyond the board baseline is carried over to the ribbon.
- The label geometry is unchanged: the label sits at `centerY + RIBBON_LABEL_Y_OFFSET` (202) with a 16 px font, and the raised overridden icon's bottom edge (176) still clears the label top (~192.4) by > 4 px.
- F3 reads the scene's live `ribbonDecorations` rather than scanning the mock registry so a rebuilt or destroyed row cannot skew the assertion; the "no scale change" proof checks that the tile lock's 0.97 scale was never applied to ribbon art, which is the regression the alpha-only helper exists to prevent.
- Replaced the inline `0.45` literal in the existing tile-lock assertion with the imported `TIME_UP_TILE_ALPHA` constant so the tile and ribbon assertions share one source of truth.
- `pnpm verify:quick` reported the same 11 changed source files and 90/90 files / 1,919/1,919 tests as the prior phases plus this fix; `pnpm verify` was fully green including all guards.

## Primary verification

- **Command:** `pnpm verify:quick` — primary agent, independent re-run of the phase Verification command.
- **Exit:** 0
- **Result:** pass — `pnpm check` (Biome, 436 files clean), `pnpm typecheck` (app + e2e clean), and `vitest related --run --coverage.enabled=false --passWithNoTests` over the 11 changed source files (90 of 188 test files, 1,919 tests passed).
- **Independent guard:** `ok=true`; working tree clean; no state/secret violations; no changes outside the three R1 Touches files; `can_squash=true`.
- **Primary checkpoint (squashed fix commit):** `df32eb52`.
