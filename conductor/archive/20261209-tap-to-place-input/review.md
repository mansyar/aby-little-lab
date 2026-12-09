# Review: Add a tap-to-place alternative input for drag and trace games

- **Track:** `20261209-tap-to-place-input`
- **Type:** `feature`
- **Branch:** `t3/tap-to-place-input`
- **Range:** `c90877c081252015d0ec17cee2033036e64091a5..76f282fe`
- **Date:** `2026-12-09T17:54:00+11:00`
- **Verdict:** `PASS`

## Summary

All FR-1..FR-5 and AC-1..AC-5 are covered: DragBoard tap-select/tap-place routes through the exact drag drop + validation path (identical outcome, timing, and wrong-answer feedback), with forgiving selection (re-tap/empty-tap deselect, retarget switch, tap-withdraw preserved, lock/shutdown clear, drag trailing pointerups never complete as taps); Animal Trace taps advance only the next unvisited ring via the shared `tryAdvancePath` progression, ignoring all other taps without penalty. No settings toggle, auto-switch, new audio, counters, or storage/schema change (`SCHEMA_VERSION` stays 1). Tap-only Playwright journeys pass for Shape Sorter and Animal Trace alongside the existing drag/trace journeys. Two Low findings from the review were fixed in round 1 (`76f282fe`).

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| lint | `pnpm check` | pass | `verification/integrated.md` (Biome 405 files); re-run after fix `76f282fe` pass |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md`; re-run after fix pass |
| test | `pnpm test -- --run` | pass | `verification/integrated.md` (171 files / 3,717 tests); targeted `dragBoard.test.ts` 68/68 after fix |
| coverage | `pnpm test:coverage` | pass | `verification/integrated.md` (96.83 / 89.68 / 95.96 / 98.01 vs gates 90/85/88/95) |
| build | `pnpm build` | pass | `verification/integrated.md` |
| bundle | `node scripts/validate-bundle.js` | pass | `verification/integrated.md` (shell 199.2 kB &lt;= 200 kB — close, noted) |
| module-size | `node scripts/validate-module-size.js` | pass | `verification/integrated.md` (5 warnings, none over hard limit; `dragBoardEngine.ts` 588 lines) |
| textures | `node scripts/validate-textures.js` | pass | `verification/integrated.md` |
| pwa | `node scripts/validate-pwa.js` | pass | `verification/integrated.md` (16/16) |
| docs | `node scripts/validate-docs.js` | pass | `verification/integrated.md` (5/5) |
| e2e | `pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts e2e/journeys/animal-trace.spec.ts e2e/journeys/shape-sorter.spec.ts e2e/journeys/story-order.spec.ts` | pass | `verification/phase-3.md` (5/5) |

Freshness: integrated gate ran at `597bc265`; since then only the conductor doc-sync (`a5c85e3e`, docs-only) and the reviewed fix (`76f282fe`, re-verified check + typecheck + targeted tests) changed non-test code.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T2 | `src/__tests__/game/dragBoard.test.ts`, `e2e/journeys/tap-to-place.spec.ts` | covered |
| FR-2 | P1.T2 (`handleDrop` + `tryAutoValidate`) | `dragBoard.test.ts` wrong-slot/round-full parity tests, tap journey | covered |
| FR-3 | P1.T2 | `dragBoard.test.ts` (deselect/retarget/withdraw/lock/clear/shutdown) | covered |
| FR-4 | P2.T2 (`tryAdvancePath`, `TAP_MAX_MOVE_PX`) | `animalTraceLogic.test.ts`, `animalTraceScene.test.ts`, `animalTraceFlow.test.ts`, tap journey | covered |
| FR-5 | P1.T2, P2.T2 | `dragBoard.test.ts` (armed selection survives drag), `animalTraceFlow.test.ts` (tap+trace coexist), existing drag journeys | covered |
| AC-1 | P1.T1/T2 | `dragBoard.test.ts` tap block (18 tests) | covered |
| AC-2 | P2.T1/T2 | Animal Trace suites (96 tests) | covered |
| AC-3 | P3.T1 | `tap-to-place.spec.ts` Shape Sorter (zero pointer travel) | covered |
| AC-4 | P3.T2 | `tap-to-place.spec.ts` Animal Trace + `tapCurrentPathByRings` | covered |
| AC-5 | P3.T3 | `verification/integrated.md` full chain EXIT=0 | covered |

## Findings

| ID | Severity | File | Summary | Disposition |
| --- | --- | --- | --- | --- |
| F1 | Low | `src/game/dragBoardEngine.ts` (`releaseState`) | Selection nulled without restoring base scale; a lifted piece kept 1.1x scale if shutdown landed mid-selection. | Fixed round 1 (`76f282fe`): `releaseState` calls `clearSelection()`. |
| F2 | Low | `src/game/dragBoardEngine.ts` (lift constants) | `SELECT_LIFT_SCALE` mirrors `attachDragLift` factors as raw constants; silent drift risk. | Fixed round 1 (`76f282fe`): comment ties constants to `attachDragLift` in `src/utils/dragJuice.ts` (values already pinned by tests at 1.1/1.05). |

## Accepted deviations

- `src/__tests__/utils/dragJuice.test.ts` unchanged (listed in plan Touches): tap-select lift mirrors drag-lift scale factors inside the engine with no tween, because out-of-Touches NumberOrder/StoryOrder scene tests assert a tray tap creates no tween.
- `README.md` / `docs/perf-baseline.md` count fixes (3,674 → 3,717) outside plan Touches but required by `validate-docs.js`; TDD Chromium roster corrected to the verified 41 cases / 24 specs.
- Size watch (not deviations): bundle shell 199.2/200 kB and `dragBoardEngine.ts` at 588 lines (hard fail &gt;600) — both pass; future DragBoard work should expect to split the engine or trim elsewhere.

## Rounds

- Round 1: review PASS with 2 Low findings; both fixed in `76f282fe` and re-verified (check, typecheck, targeted tests). No second review round required for Low-severity fixes.

**Verdict: PASS** — ready for PR.
