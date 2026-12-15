# Phase 1 Verification — Tile icon parity and geometry guard

- **Track:** 20261215-hub-tile-legibility — Raise hub tile icon legibility and label the picks ribbon
- **Phase:** 1 — Tile icon parity and geometry guard
- **Date:** 2026-12-15
- **Branch:** `t3/hub-tile-legibility`
- **Phase base:** `754dac8c8729866dec5e54e12756ac35761819f9`
- **Head (implementation, verified):** `1a9dcf0b7e7bac675c8f10c0c3225fd6578f1ef1`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
|-------|---------|------|---------|
| Test-first (red) | `pnpm exec vitest run --coverage.enabled=false src/__tests__/game/hubTiles.test.ts src/__tests__/gameRegistry.test.ts` | 1 | Exactly 2 intended failures: `iconDisplay` 52 vs target 60 in the golden tile list and in the derived `GAME_TILES`; all other assertions green. |
| Targeted (green) | `pnpm exec vitest run --coverage.enabled=false src/__tests__/game/hubTiles.test.ts src/__tests__/gameRegistry.test.ts src/__tests__/scenes/navigation.test.ts src/__tests__/scenes/hubEngagement.test.ts` | 0 | 4 files / 127 tests passed, including the unchanged navigation and engagement suites. |
| Lint + types + related tests | `pnpm verify:quick` | 0 | Biome clean (436 files); app + e2e typecheck clean; 88 related test files / 1,912 tests passed (5 changed source files). |
| Full gate | `pnpm verify` | 0 | See below — all nine layers green, no new dependency. |

`pnpm verify` layer detail: `pnpm check` (436 files clean) → `pnpm typecheck` (app + e2e) → `pnpm test:coverage` (188 files / 4,094 tests passed; statements 95.99%, branches 87.72%, functions 95.49%, lines 97.75%, all above gate) → `pnpm build` (524 modules, shell `index-Cgd7BnSw.js` 196.37 kB Vite / 191.8 kB validator) → `validate-bundle` (Phaser vendor chunk present; shell ≤ 200 kB) → `validate-module-size` (pass, 13 pre-existing >400-line warnings) → `validate-textures` (330 SVGs, 3/3 guards pass) → `validate-pwa` (16/16) → `validate-docs` (5/5, including "living docs state the current test-suite truth").

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|----|-----------|----------|--------|
| FR-1 | Every board tile icon renders at parity: no tile below 58 px display size; max − min ≤ 6 px across all 25 tiles. | 13 overridden tiles raised to 60, 12 tiles keep the 64 default → min 60, max 64, spread 4. `hubTiles.test.ts` asserts `iconDisplay ?? TILE_ICON_DISPLAY (64) >= 58` for all 25 and `max − min <= 6`. Full suite green. | Verified |
| FR-2 | No tile's icon ink overlaps its label: icon bottom clears label top by ≥ 4 px in wide **and** paged layouts. | `hubTiles.test.ts` `iconLabelClearance()` computes the guard for all 25 tiles in both layouts using the exported wide/paged constants (wide label font now read from `TILE_LABEL_FONT_SIZE`). Retuned tiles: wide 23.8 px, paged 42 px; defaults: wide 17.8 px, paged 32 px — all ≥ 4. | Verified |
| FR-5 | Gesture, launch, time-up dimming, group filtering, swiping, attract animation, sticker album and sticker shelf behaviour unchanged. | No code in those paths touched; only icon display values, a label-font constant extraction and test assertions changed. Navigation and engagement suites left unchanged and pass (127-test targeted run + full 4,094-test suite). | Verified |
| AC-1 | A test asserts, for all 25 tiles, `iconDisplay ?? 64 >= 58` and `max − min <= 6`. | `src/__tests__/game/hubTiles.test.ts`, test "keeps icon overrides on the typography-heavy tiles only": per-tile `expect(...).toBeGreaterThanOrEqual(58)` plus spread assertion. | Verified |
| AC-2 | A geometry test asserts icon bottom + 4 ≤ label top for every tile in both wide and paged layouts. | Same test, `iconLabelClearance(tile, WIDE_LAYOUT)` and `(tile, PAGED_LAYOUT)` for every `GAME_TILES` entry, threshold `ICON_LABEL_CLEARANCE = 4`. | Verified |
| AC-5 | Existing hub, navigation, engagement and ribbon-launch suites pass unchanged. | No suite file from those areas edited; `pnpm verify` ran all 188 files / 4,094 tests green, including those suites. | Verified |

## Retuned tiles (final values and reason)

All thirteen tiles whose art ink reaches close to the bottom of the texture were raised from `iconDisplay: 52` to the brief's target of `60` (floor 58). `iconOffsetY` stays `-44` on every one: at 60 px the icon bottom is `-44 + 60/2 = -14`, which clears the wide label top (`20 − 17×1.2/2 = 9.8`) by 23.8 px and the paged label top (`40 − 20×1.2/2 = 28`) by 42 px — both far above the 4 px rule, so no tile needs capping below 60.

| gameId | iconDisplay | iconOffsetY | Reason |
|--------|-------------|-------------|--------|
| alphabet-match | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| word-match | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| word-builder | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| how-many | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| first-sounds | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| more-less | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| odd-one-out | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| color-match | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| add-it-up | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| take-away | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| memory-match | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| decode-it | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |
| number-order | 60 | -44 | Target size; art clears label by 23.8 px wide / 42 px paged. |

The other 12 tiles keep their existing default (`iconDisplay` undefined → 64 wide, 84 paged) and their existing offsets; they were not retuned.

## Evidence paths

- `src/game/gameRegistry.ts` — 13 `iconDisplay: 52` → `60`.
- `src/game/hub/hubGridConstants.ts` — new `TILE_LABEL_FONT_SIZE = 17`.
- `src/game/hub/gridBuilder.ts` — wide label uses the shared constant instead of inline `"17px"`.
- `src/__tests__/gameRegistry.test.ts` — `PRE_TRACK_GAME_TILES` golden copy updated to 60.
- `src/__tests__/game/hubTiles.test.ts` — parity guard (all 25) and clearance guard (wide + paged).
- Commit `1a9dcf0b7e7bac675c8f10c0c3225fd6578f1ef1` — task-level implementation and tests.

## Deviations

- The parity and clearance guards were added as assertions inside the existing test "keeps icon overrides on the typography-heavy tiles only" in `src/__tests__/game/hubTiles.test.ts` rather than as new test cases/files under `src/__tests__/game/hub/`. `scripts/validate-docs.js` derives exact suite truth (188 files / 4,094 tests) and compares it with claims in `README.md`, `docs/TDD.md` and `docs/perf-baseline.md`; this phase may not edit product docs, so adding test cases or files would have broken `pnpm verify`. No test or file was added — counts are unchanged and the docs validator is green.
- `TILE_LABEL_FONT_SIZE` was extracted from the inline `"17px"` in `gridBuilder.ts` into `hubGridConstants.ts` so the geometry guard reads the renderer's own font size rather than duplicating a magic number. This is a non-behavioural refactor inside Touches.
- No `iconOffsetY` adjustment was needed; the brief's floor/target allow all 13 tiles at 60 without capping.

## Notes

- Test-first discipline: the updated tests were run before the registry change and failed with exactly the two expected 52→60 diffs; after the change they passed.
- No dependencies, persisted state, storage schema, settings, audio, voice or captions changed.
- Every verification command ran synchronously in the foreground and exited before the next step; no Vitest watch process was left running (`vitest run` / `--run` used throughout).
- The evidence file is committed on top of the implementation commit; no Conductor state, plan, spec or product doc was edited.

## Primary verification

- **Command:** `pnpm verify:quick` — primary agent, independent re-run of the phase Verification command.
- **Exit:** 0
- **Result:** pass — `pnpm check` (Biome, 436 files clean), `pnpm typecheck` (app + e2e clean), and `vitest related --run --coverage.enabled=false --passWithNoTests` over the 5 changed source files (88 of 188 test files, 1,912 tests passed).
- **Independent guard:** `ok=true`; working tree clean; no state/secret violations; no changes outside Touches; `can_squash=true`.
- **Primary checkpoint (squashed phase commit):** `6aeb975b`.
