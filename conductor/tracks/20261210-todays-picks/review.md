# Review: Add a 'Today's picks' session ritual to the Hub

- **Track:** `20261210-todays-picks`
- **Type:** `feature`
- **Branch:** `feat/20261210-todays-picks`
- **Range:** `fdae9de9cb1964ed8caec418e71f029f5e590669..2684865efe7b8750274aebca0698b874c3010371`
- **Date:** `2026-12-10T02:20:09+11:00`
- **Verdict:** `PASS`

## Summary

The track implements RM-19 as specified: a derivation module computing exactly 3 deterministic daily picks from existing signals (`src/game/hub/todaysPicks.ts`), a silent textless ribbon above the wide Hub grid reusing the grid launch path, hidden while a group filter is active, plus the Chromium journey, docs notes, and gate-forced e2e-bridge support. All configured checks pass on the reviewed tree (primary re-run of the full gate + journey, exit 0), every FR/NFR/AC maps to an implementing task with passing evidence, and the read-only reviewer found no defects — including on the five scrutiny points (lazy `?e2e=1` bridge split, ribbon-object exclusions in scene suites, 6→7-column wide board, low `hubE2E.ts` file coverage, clock-independence). No findings at any severity.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` (includes `pnpm test:coverage`) | pass — 182 files / 3,821 tests | `verification/phase-3.md` (primary verification) |
| coverage | `pnpm test:coverage` | pass — statements 96.74 / branches 89.37 / functions 95.83 / lines 97.98 vs thresholds 90/85/88/95 | `verification/phase-3.md` |
| lint | `pnpm check` (biome, part of `pnpm verify`) | pass — 423 files clean | `verification/phase-3.md` |
| typecheck | `pnpm typecheck` | pass (app + e2e programs) | `verification/phase-3.md` |
| build | `pnpm build` + bundle/module-size/textures/PWA/docs validators | pass — shell entry 190.7 kB ≤ 200 kB, HubScene 591 ≤ 600 lines | `verification/phase-3.md` |
| e2e | `pnpm test:e2e:run e2e/journeys/hub-todays-picks.spec.ts` | pass — 1 passed (Chromium) | `verification/phase-3.md` |

Checks were re-run by the primary on the reviewed tree (code-identical squash, tree hash `1652385c4424cc026a5f8b238c7ecf766a404806`); no application or test code changed between the check run and this review (`git diff 2684865e..HEAD -- . ':!conductor/'` empty).

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 | `src/__tests__/game/hub/todaysPicks.test.ts` seeded proofs | covered |
| FR-2 | P1.T1.2 | `todaysPicksDayKey` day-key tests in same suite | covered |
| FR-3 | P2.T1 | `hubScene.test.ts` ribbon tests + Chromium journey | covered |
| FR-4 | P2.T2 | `hubScene.test.ts` launch tests + journey (`ShapeSorter` via ribbon) | covered |
| FR-5 | P2.T1 | filter-hide test; no settings surface added | covered |
| AC-1 | P1.T3.1 | seeded mix/tie-break proofs (17/17) | covered |
| AC-2 | P1.T3.2 | same-day stability + next-day re-derivation under injected date | covered |
| AC-3 | P3.T1 | `e2e/journeys/hub-todays-picks.spec.ts` (ribbon renders, pick launches, grid unaffected) | covered |
| AC-4 | P1.T2 + P3.T1 | edge-profile unit tests + journey seed (3 unique picks) | covered |
| NFR-1 | P3.T3 | `SCHEMA_VERSION` stays 1 (`src/utils/storageEngine.ts:16`); no dependency changes in diff | covered |
| NFR-2 | P2/P3 | silent textless ribbon; no streak/goal/notification code in diff | covered |
| NFR-3 | P3.T3 | ribbon geometry fits landscape Hub; full `pnpm verify` green, thresholds unchanged | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- <none>

### Low

- <none>

## Overrides

- <none>

## Plan compliance

Every phase has a Result, Checkpoint, and Evidence entry; every task is marked complete with verification. Phase 1 stayed exactly within Touches. Phase 2's wider layout (wide board 6→7 columns, ribbon at tile height, hidden under group filters, paged re-anchor) was a recorded primary decision after the attempt-1 layout blocker, with expanded Touches in the plan; its two outside-Touches test edits (144→120 width-filter fixes) are the minimal required consequence. Phase 3's gate-forced deviations (lazy `?e2e=1` bridge split for the bundle gate 202.9→190.7 kB, `ribbonRow.ts` extraction for the module-size gate 647→591 lines, ribbon-object exclusions in three scene suites, suite-count refreshes) are each documented with before/after gate evidence, and `phase_guard` returned `ok: true` with `can_squash: true` for every phase. No task was silently dropped; no scope beyond the recorded deviations.

## Out of scope

- <none>

## Debt

- <none>

## Doc sync

`updated` — completed in P3.T2 before this review and verified by the primary: behaviour notes in TDD §4.10 and PRD §1.5 (silent textless daily picks above the grid on the unfiltered Hub, derived from stored signals, nothing extra saved, same launch path as a grid tile, hidden under group filters) plus validator-required suite-count refreshes (182 files / 3,821 tests) in README.md, TDD.md, and docs/perf-baseline.md. No post-review doc changes needed.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS | 0 | 0 | 0 | 0 | 0 |
