# Phase 2 Verification — Ribbon labels and robot disambiguation

- Track: `20261215-hub-tile-legibility`
- Phase: 2 — Ribbon labels and robot disambiguation
- Date: 2026-12-15
- Branch: `t3/hub-tile-legibility`
- Base commit: `55b59df5e4d9b4afa13b72153cbcc2d5bb87f10a`
- Head commit: `0f7c57201760426a9627c50026f2b45bbc3843c8`
- Result: **verified**

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Targeted unit | `pnpm exec vitest run --coverage.enabled=false src/__tests__/game/hub/artGroups.test.ts src/__tests__/game/hub/timeUpDim.test.ts src/__tests__/scenes/hubScene.test.ts` | 0 | 3 files / 74 tests passed after implementation; the first, test-first run failed with 4 expected failures. |
| Lint / format | `pnpm check` | 0 | Biome checked 436 files; no fixes applied. |
| Typecheck | `pnpm typecheck` (via `pnpm verify:quick`) | 0 | `tsc --noEmit` and `tsc --noEmit -p e2e/tsconfig.json` clean. |
| Quick verification | `pnpm verify:quick` | 0 | Check + typecheck + 90 related test files / 1,919 tests passed (11 changed source files vs `origin/master` merge-base `89df9eb6`). |
| Full verification | `pnpm verify` | 0 | check, typecheck, `test:coverage`, build, bundle guard (shell entry `index-DyAt3eik.js` = 192.7 kB ≤ 200 kB), module-size guard, texture guard (330 SVGs / 78.67 MiB), PWA guard (16 passed), docs guard (5 passed, including current living-suite truth). |
| Evidence capture | `node .conductor/evidence/20261215-hub-tile-legibility/capture.mjs` | 0 | Playwright + Chromium screenshot of the built hub at 1280x1024 and 390x844; first-visit toast and parent guide dismissed through the read-only e2e bridge. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-3 | Every ribbon pick is named beneath its icon at ≥15 px, inside the tile | `ribbonRow.ts` creates one `text` per rendered pick using `entry.label` and `textStyle({ fontSize: "16px" })`, at `centerY + 36`; `hubScene.test.ts` asserts 3 labels, exact board-label text, `setOrigin(0.5)`, font ≥15, and both tile dimensions ≥44 px; screenshot `hub-1280x1024.png` shows Pop & Freeze, Shadow Match and Musical Memory named under their icons | pass |
| FR-4 | The two robot games are visually distinct | `tile_fix_it_machine.svg` carries a permanent `data-motif="spanner"` tool group; `tile_robot_path.svg` keeps its arrow trail only; `artGroups.test.ts` asserts different raw markup, the spanner motif only on the machine, the arrow path only on Robot Path, and both keys rasterize at the 160 px tile tier; close-up `hub-robot-tiles.png` shows a grey robot + arrow against a teal robot + hat + spanner | pass |
| FR-5 | Gesture, launch, dimming, filtering, swiping, album and shelf behaviour unchanged | `pnpm verify` green (all 188 test files / 4,094 tests in `test:coverage`); `hubScene.test.ts` still passes launch, group-filter hide/restore and shelf suites; `timeUpDim.test.ts` adds alpha-only dim/restore checks for ribbon icons and labels so display scale survives time-up restore | pass |
| AC-3 | One label per pick, matching text, present after render, destroyed with the row | `hubScene.test.ts` asserts exactly 3 labels at the ribbon label y with board-label text, then that all 3 are destroyed on group filter and 3 live labels return on restore; labels are pushed to `row.objects`, so `destroyRibbonRow()` owns teardown | pass |
| AC-4 | Two distinct robot silhouettes at 160 px texture size | `textureSizeFor("tile_robot_path")` and `textureSizeFor("tile_fix_it_machine")` both asserted to be 160 in `artGroups.test.ts`; structural SVG assertions plus `hub-robot-tiles.png` close-up | pass |
| AC-5 | Existing hub, navigation, engagement and ribbon launch suites pass unchanged | `pnpm verify:quick` 90/90 files and 1,919/1,919 tests; `pnpm verify` full suite and all guards green | pass |

## Evidence artifacts

- `.conductor/evidence/20261215-hub-tile-legibility/capture.mjs`
- `.conductor/evidence/20261215-hub-tile-legibility/hub-1280x1024.png`
- `.conductor/evidence/20261215-hub-tile-legibility/hub-phone-portrait.png`
- `.conductor/evidence/20261215-hub-tile-legibility/hub-robot-tiles.png`

All artifacts were produced at head `0f7c57201760426a9627c50026f2b45bbc3843c8`.

## Deviations

- `src/scenes/HubScene.ts` — outside the named Touches. Required to own `ribbonDecorations` and to dim/restore ribbon art with the tiles at time-up, and to re-apply the lock to a row rebuilt after the daily cap.
- `src/__tests__/scenes/hubScene.test.ts` — outside the named Touches. The existing ribbon tests had to be extended for AC-3; no new test file or test case was added, so the frozen living-suite truth is unchanged.
- `src/assets/svg/ui/tiles/tile_fix_it_machine.svg` — outside the named Touches. Hub tile art lives in SVG assets, not `src/game/art/`; the persistent spanner motif is an edit to the existing illustration, not a new illustration or a dependency.

## Notes

- Test-first: the first targeted Vitest run failed with 4 expected failures (two missing-label length assertions, the missing spanner motif, and the missing `dimRibbonDecorations` export). Implementation then made them pass; one intermediate failure came from an incorrect SVG substring in the new assertion and was corrected before the final green run.
- The docs-count guard stayed green: assertions were added inside three existing tests; no test file or test case was created.
- Ribbon labels and icons are dimmed by alpha only rather than through `applyTimeUpLock`, which would reset the icon's display size on restore.
- The ribbon tile keeps its 176x116 tap target (well above the 44 px floor); the icon was lifted 16 px and the label placed 36 px below centre so both fit inside the tile.
- `pnpm verify` reported the shell entry chunk at 192.7 kB, under the 200 kB NFR-1 ceiling; no dependencies, persisted state, settings, audio or captions changed.
- Screenshots were captured from the real built app; the first-visit offline toast and parent guide card were dismissed using the bridge's published buttons so the ribbon was unobstructed.

## Primary verification

- **Command:** `pnpm verify:quick` — primary agent, independent re-run of the phase Verification command.
- **Exit:** 0
- **Result:** pass — `pnpm check` (Biome, 436 files clean), `pnpm typecheck` (app + e2e clean), and `vitest related --run --coverage.enabled=false --passWithNoTests` over the 11 changed source files (90 of 188 test files, 1,919 tests passed).
- **Independent guard:** `ok=true`; working tree clean; no state/secret violations; `can_squash=true`; all three reported out-of-Touches deviations (`HubScene.ts`, `hubScene.test.ts`, `tile_fix_it_machine.svg`) reviewed as the smallest necessary changes for ribbon decoration ownership, AC-3 test coverage under the frozen docs-count truth, and art living in SVG assets rather than `src/game/art/`.
- **Visual spot-check:** primary read `hub-1280x1024.png` and `hub-robot-tiles.png`; ribbon picks are labelled under their icons and the two robot tiles are visibly distinct (grey robot + arrow vs teal robot + spanner).
- **Primary checkpoint (squashed phase commit):** `fea4402e`.
