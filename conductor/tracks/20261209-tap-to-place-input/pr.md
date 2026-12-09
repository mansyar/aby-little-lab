## Summary

Adds an always-on tap alternative to the five DragBoard games (tap a piece to select it lifted, tap a slot to place it through the exact drag drop/validation path) and to Animal Trace (tap the next unvisited ring to advance), so every drag/trace round is completable by taps alone with identical outcomes, feedback, and timing — no setting, no auto-switch, no new persistence.

## Track

- **ID:** `20261209-tap-to-place-input`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261209-tap-to-place-input/spec.md`](conductor/archive/20261209-tap-to-place-input/spec.md)
- **Plan:** [`conductor/archive/20261209-tap-to-place-input/plan.md`](conductor/archive/20261209-tap-to-place-input/plan.md)
- **Review:** [`conductor/archive/20261209-tap-to-place-input/review.md`](conductor/archive/20261209-tap-to-place-input/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: DragBoard tap-select/tap-place shell | Forgiving tap selection + tap-place through the drag path for all five DragBoard games | verified | `1c3e7c7f` | `dragJuice.test.ts` untouched (lift factors mirrored in engine; no tween on tray tap per out-of-Touches scene tests) |
| 2: Animal Trace tap-next-ring | Tap next unvisited ring advances via shared `tryAdvancePath`; other taps ignored | verified | `387834dc` | Pointer tracing delegates to the same progression core |
| 3: Tap-only journeys and docs | Browser proof of tap-only completion + PRD/TDD/docs sync | verified | `cdc058af` | Validator-required count fixes in `README.md`/`docs/perf-baseline.md` outside plan Touches |

## Requirements

- [x] `FR-1` — Tap-select/tap-place available in all five DragBoard games (test: `src/__tests__/game/dragBoard.test.ts`)
- [x] `FR-2` — Tap-place reuses the drag drop/validation/wrong-answer path and timing (test: `src/__tests__/game/dragBoard.test.ts`)
- [x] `FR-3` — Forgiving selection: re-tap/empty-tap deselect, retarget switch, tap-withdraw preserved, clear on lock/shutdown (test: `src/__tests__/game/dragBoard.test.ts`)
- [x] `FR-4` — Animal Trace tap-next-ring advances; other taps ignored without penalty (test: `src/__tests__/game/animalTraceLogic.test.ts`)
- [x] `FR-5` — Drag and pointer-trace behavior unchanged; drags never complete as taps (test: `src/__tests__/scenes/animalTraceFlow.test.ts`, existing drag journeys)
- [x] `AC-1` — DragBoard tap flow covered by unit tests (test: `src/__tests__/game/dragBoard.test.ts`)
- [x] `AC-2` — Animal Trace tap flow covered by unit tests (test: `src/__tests__/scenes/animalTraceScene.test.ts`)
- [x] `AC-3` — Shape Sorter round completable tap-only in browser (test: `e2e/journeys/tap-to-place.spec.ts`)
- [x] `AC-4` — Animal Trace completable tap-only in browser (test: `e2e/journeys/tap-to-place.spec.ts`)
- [x] `AC-5` — Full verification gate green (evidence: `conductor/archive/20261209-tap-to-place-input/verification/integrated.md`)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit | `pnpm test -- --run` (171 files / 3,717 tests) | pass | `conductor/archive/20261209-tap-to-place-input/verification/integrated.md` |
| lint | `pnpm check` | pass | `conductor/archive/20261209-tap-to-place-input/verification/integrated.md` |
| typecheck | `pnpm typecheck` | pass | `conductor/archive/20261209-tap-to-place-input/verification/integrated.md` |
| coverage | `pnpm test:coverage` (96.83/89.68/95.96/98.01 vs gates 90/85/88/95) | pass | `conductor/archive/20261209-tap-to-place-input/verification/integrated.md` |
| build | `pnpm build` + bundle/module-size/textures/PWA/docs validators | pass | `conductor/archive/20261209-tap-to-place-input/verification/integrated.md` |
| e2e | `pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts e2e/journeys/animal-trace.spec.ts e2e/journeys/shape-sorter.spec.ts e2e/journeys/story-order.spec.ts` (5/5) | pass | `conductor/archive/20261209-tap-to-place-input/verification/phase-3.md` |

## Media

- Shape Sorter with a piece tap-selected (lifted, centre tray) before tap-place — captured at `597bc265`: ![Shape Sorter tap-selected piece](.conductor/media/20261209-tap-to-place-input/shape-sorter-tap-selected.png)
- Animal Trace advanced part-way by ring taps (bear hopped along the path, green dots behind) — captured at `597bc265`: ![Animal Trace tap progress](.conductor/media/20261209-tap-to-place-input/animal-trace-tap-progress.png)

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 2 findings (both Low: selection scale restore on shutdown; lift-constant drift comment) in `76f282fe`
- **Accepted/deferred:** 0 blocking; accepted deviations recorded in `review.md`

## Deviations and risks

- `src/__tests__/utils/dragJuice.test.ts` unchanged: tap-select lift mirrors drag-lift factors in the engine with no tween, because out-of-Touches NumberOrder/StoryOrder scene tests assert a tray tap creates no tween.
- `README.md` and `docs/perf-baseline.md` test-count fixes (3,674 → 3,717) outside plan Touches but required by `validate-docs.js`; TDD Chromium roster corrected to verified 41 cases / 24 specs.
- Size watch: bundle shell is 199.2/200 kB and `dragBoardEngine.ts` is 588 lines (hard fail >600) — both pass; future DragBoard work should expect an engine split.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration or feature flag: no new persistence is stored (`SCHEMA_VERSION` stays 1), so reverting the merge fully restores prior behavior.
