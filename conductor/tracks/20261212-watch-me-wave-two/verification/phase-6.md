# Phase 6 Evidence — Coverage guard flip + integrated verification

- Track: 20261212-watch-me-wave-two — Extend watch-me demos and captions to all games
- Phase: 6 — Flip the coverage guard to all 25; integrated verification (P6.T1–P6.T2)
- Date: 2026-12-12
- Branch: t3/4f9d789d
- Base commit: 3c3df10f (Phase 5 recorded)
- Head commit: 84a610f5 (test(watch-me): flip coverage guard to all 25 games; evidence commit follows)
- Result: blocked — P6.T1 verified; P6.T2 evidence complete but the full `pnpm verify` gate is red on failures outside Phase 6 touch scope (see Commands / Blockers)

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| unit + typecheck (exact verification, attempt 1) | `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck` | 0 | 188 test files / 4094 tests passed (script runs the full suite regardless of the file argument; no test count change — the guard test was rewritten, not added); `tsc --noEmit` and `tsc --noEmit -p e2e/tsconfig.json` clean. No retry used |
| static (touched files only, pre-commit) | `pnpm exec biome check src/scenes/ChoiceRoundScene.ts src/__tests__/scenes/watchMeDemoScenes.test.ts src/__tests__/scenes/captionFallbackScenes.test.ts` | 0 | Checked 3 files, no fixes needed |
| full gate (attempt 1) | `pnpm verify` | 1 | Stopped at the first layer (`pnpm check`, Biome): 3 errors + 1 warning in files Phase 6 did not touch (below). `&&` chain ended the run; downstream layers were then run individually on the same code (head 84a610f5) |
| coverage (individual layer) | `pnpm test:coverage` | 0 | 188 files / 4094 tests passed; statements 95.99%, branches 87.73%, functions 95.47%, lines 97.75% — all above the workflow thresholds (90/85/88/95) |
| build (individual layer) | `pnpm build` | 0 | Vite build + PWA generation succeeded (71 precache entries) |
| bundle validator | `node scripts/validate-bundle.js` | 0 | Shell entry 191.8 kB ≤ 200 kB; Phaser vendor chunk present |
| module-size validator | `node scripts/validate-module-size.js` | 1 | FAIL: `components\WatchMeDemo.ts` — 723 lines (> 600). File unchanged by Phase 6 (475 lines on `origin/master`; grew during Phases 1–4) |
| textures validator | `node scripts/validate-textures.js` | 0 | 330 SVGs; tiers within budgets |
| PWA validator | `node scripts/validate-pwa.js` | 0 | 16 passed, 0 failed |
| docs validator | `node scripts/validate-docs.js` | 1 | FAIL: stale suite counts — docs say 187 files / 3,970 tests, derived truth is 188 / 4,094 (`README.md:55`, `docs/TDD.md:1406,1412`, `docs/perf-baseline.md` ×5 sites) |

`pnpm verify` attempts: 1 (no fix applied within Phase 6 scope, so no whole-gate re-run; the brief allows one re-run after an in-scope fix). The check-layer
failures are pre-existing relative to Phase 6: `git diff --name-only HEAD~1 HEAD` at 84a610f5 lists only the three P6.T1 files, and the failing files
(`src/components/WatchMeDemo.ts` format, `src/scenes/GameSceneBase.ts` format + optional-chain lint, `src/scenes/WordBuilderScene.ts` import order) are
identical at base 3c3df10f.

## P6.T1 — Coverage guard flip

- `WATCH_ME_DEMO_GAME_IDS` extended from 12 to all 25 ids (12 originals + shape-sorter, animal-trace, story-order, number-order, word-builder,
  pattern-builder, decode-it, memory-match, musical-memory, robot-path, fix-it-machine, repeat-machine, pop-freeze), canonical ids from
  `src/game/gameRegistry.ts`. Doc comment updated to state the every-game purpose. No other production behavior changed.
- `EXPECTED_WIRED` in `watchMeDemoScenes.test.ts` flipped from exact-12 to the full 25-id set. New helpers `wiredGameIds()` (behavioural tables:
  `CHOICE_CASES` + the standalone/drag/custom tables) and `noGlyphGameIds()` (registry ids absent from the exported set) make the guard a three-way
  equality — `wiredGameIds() == EXPECTED_WIRED == new Set(WATCH_ME_DEMO_GAME_IDS)` — plus exported-set == registry set, duplicate check, and
  `noGlyphGameIds()` empty. The old "exported 12 ∪ wave-2 == behavioural" assertion and per-id registry probes are subsumed by the registry equality.
- Caption guard: `captionFallbackScenes.test.ts` already asserted an explicit outcome per registry id (8 prompt cases, 14 static-rule cases,
  word-builder, feelings-faces, musical-memory) with a registry-coverage equality test. The single N/A is now explicit code:
  `CAPTION_NOT_APPLICABLE = ["musical-memory"]` with a comment citing the Phase 5 evidence (no spoken text; guidance is the played melody), used by the
  coverage test. No assertion weakened.
- No scene was found missing demo/caption wiring by the flip — the full suite passes unchanged, so no `blocked`-on-gap stop was triggered for P6.T1.

## P6.T2 — Integrated verification

Cumulative evidence is in `verification/integrated.md` (per-phase links, FR/AC mapping with the numbering drift flagged, final guard state, all recorded
deviations). The gate result is blocked for the out-of-scope reasons in the Commands table: Biome formatting/import/lint in three Phase 1–5 files, the
`WatchMeDemo.ts` module-size failure, and stale living-docs suite counts. Fixing any of these is outside the Phase 6 Touches list (module-size needs a
production split of `WatchMeDemo.ts`; docs counts are the post-review docs-sync step), so per the brief they are recorded here as blockers for the primary
rather than fixed in this phase.

## Deviations

- Export site: the brief names `src/components/WatchMeDemo.ts` as the `WATCH_ME_DEMO_GAME_IDS` site; the constant actually lives in
  `src/scenes/ChoiceRoundScene.ts` (as plan.md Phase 6 Touches lists). Edited there; `WatchMeDemo.ts` untouched.
- Guard helpers: no `wiredGameIds`/`noGlyphGameIds` helpers existed at base 3c3df10f (brief prose); both were implemented inside the guard describe as
  described above.
- `pnpm verify` whole-gate re-run: not performed (attempts = 1). No in-scope fix was available for the check-layer failures, and downstream layers were
  run individually once instead, on identical code.

## Evidence paths

- `conductor/tracks/20261212-watch-me-wave-two/verification/phase-6.md` (this file)
- `conductor/tracks/20261212-watch-me-wave-two/verification/integrated.md`
- `src/__tests__/scenes/watchMeDemoScenes.test.ts`, `src/__tests__/scenes/captionFallbackScenes.test.ts`, `src/scenes/ChoiceRoundScene.ts`
