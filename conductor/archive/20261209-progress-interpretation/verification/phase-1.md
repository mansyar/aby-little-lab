# Phase 1 Verification — Pure guidance derivation

**Track:** 20261209-progress-interpretation
**Phase:** 1
**Status:** verified

## Task checklist

- [x] **P1.T1.1: Define guidance result/evidence types and thresholds** — `InsightsGuidance`, `GuidanceEvidence`, `GuidanceCategory` and the five exported `GUIDANCE_*` threshold constants in `src/game/insightsGuidance.ts`.
- [x] **P1.T1.2: Normalize progress and compute DST-safe local-day gaps** — every record goes through `normalizeProgressMap`; day gaps convert the local year/month/day through `Date.UTC(...)/86400000`, so a 23/25-hour daylight-saving day still counts as one calendar day.
- [x] **P1.T2.1: Build per-game evidence with clamped wins and scored taps only** — one pass over `GAME_REGISTRY`; `clampedWins = min(wins, plays)`; `taps = correct + wrong` (probes counted in evidence, never scored).
- [x] **P1.T2.2: Classify low-accuracy, rarely-finished, stale, and untried candidates** — FR-2 rules with strict integer cross-multiplied threshold comparisons.
- [x] **P1.T2.3: Apply evidence-first priority, deterministic tie-breaks, and fallback** — priority low-accuracy > rarely-finished > stale > untried; intra-category ordering documented in the module header and pinned by tests (see below); exact FR-5 fallback.
- [x] **P1.T3.1: Test thresholds, priority conflicts, boundaries, and ties** — 40 tests in `src/__tests__/game/insightsGuidance.test.ts` (AC-1..AC-5).
- [x] **P1.T3.2: Test no-answer games, probes, malformed records, purity, and fallback** — AC-6, AC-7, AC-9 suites in the same file.

## Intra-category ordering (AC-5, documented in code and tests)

- Low accuracy: lowest accuracy ratio, then most answer taps, then registry order.
- Rarely finished: lowest clamped finish share, then most plays, then registry order.
- Stale: most calendar days since played, then most plays, then registry order.
- Untried: registry order (evidence is identical by definition).

## Threshold/boundary values exercised

All instants derive from a fixed local noon (`new Date(2026, 10, 8, 12)`) or an explicit local date; expected day counts use the `Date` constructor's calendar stepping.

| Rule | Values exercised | Result |
| --- | --- | --- |
| Low accuracy (≥10 taps, <60%) | 9 taps at 0% | not low (tap floor) |
| | 10 taps at exactly 60% (6/10) | not low |
| | 10 taps at 50% (5/10); 100 taps at 59% (59/100) | low |
| Rarely finished (≥3 plays, clamped share <50%) | 2 plays, 0 wins | not rarely-finished (play floor) |
| | 3 plays, 1 win (33%) | rarely-finished |
| | 4 plays, 2 wins (exactly 50%) | not rarely-finished |
| | 3 plays, 99 stored wins | clamped to 3 wins / 100% in evidence |
| Stale (>14 local calendar days) | exactly 14 days ago | not stale |
| | 15 days ago | stale, `daysSincePlayed: 15` |
| | 00:30 today vs 23:00 on day −14 / day −15 | 14 = not stale, 15 = stale (calendar days, not elapsed hours) |
| | Dec 18 → Jan 2 | 15 days, stale (year boundary) |
| | tomorrow's timestamp | never stale; evidence reports `daysSincePlayed: -1` |
| | `"not-a-date"` timestamp | never stale |
| Untried (no plays/wins/answers, no valid played day) | two untried games | earlier registry game (Animal Trace before Pop & Freeze) |
| | `{}`, `null`, `undefined` progress | Shape Sorter (first registry game) |
| | zero counters + valid played day | not untried |
| | zero counters + invalid timestamp | untried, `daysSincePlayed: null` |
| | wins > 0 / answer taps > 0 with 0 plays | not untried |
| Priority (AC-1) | low + rarely-finished + stale + untried games in one profile | low accuracy wins despite later registry order |
| | rarely-finished vs stale vs untried; stale vs untried | rarely-finished, then stale, each win in turn |
| Ties (AC-5) | equal accuracy ratio, 10 vs 20 taps | more taps wins (later registry game) |
| | equal ratio and taps | registry order |
| | equal finish share, 3 vs 6 plays | more plays wins; equal plays → registry order |
| | equal days since played, 1 vs 5 plays | more plays wins; equal plays → registry order |
| No scored answers / probes (AC-6) | Pop & Freeze: 0 taps, 3 plays, 0 wins | rarely-finished, `accuracyPercent: null` |
| | Animal Trace: 0 taps, stale | stale, `accuracyPercent: null` |
| | Fix-It: 40 probes, 0 scored taps | rarely-finished, never low-accuracy |
| | Fix-It: 40 probes + 5/10 scored answers | low-accuracy with `taps: 10` (probes excluded from the denominator) |
| Fallback (AC-7) | all games settled (90%, finished, played today) | exact FR-5 line, `category`/`gameId`/`label`/`evidence` all null |
| | single highly accurate ranked game (29/30) among settled games | same fallback, names no game |
| Malformed / purity (AC-9) | `plays: NaN`, `wins: Infinity`, `correct: -4`, `wrong: 2.5`, string probes, numeric timestamp, string `recent` | no throw; read as zeros; finite-number scan (`expectTotal`) clean |
| | deep-frozen input, two calls | equal outputs; input JSON unchanged |
| | settled vs struggling progress maps | different guidance (no stored state) |

Every category line is also asserted free of the forbidden deficit words
(avoided / weak / behind / failing).

## Commands run

| Command | Exit | Notes |
| --- | --- | --- |
| `pnpm test -- --run src/__tests__/game/insightsGuidance.test.ts` (before implementation) | 1 | Expected TDD red: `insightsGuidance` module did not exist yet. |
| `pnpm test run src/__tests__/game/insightsGuidance.test.ts` | 0 | 40/40 guidance tests pass (narrower iteration form of the brief's suggested command). |
| `pnpm format` | 0 | Biome formatted the new test file (1 file fixed). |
| `pnpm check` | 0 | After formatting (first run exited 1 on formatting only). |
| `pnpm typecheck` | 0 | `tsc --noEmit` for app and e2e projects. |
| Primary gate (first run) | 1 | Everything passed except `validate-docs`: documented suite counts (166 files / 3,576 tests) predated the 40 new tests. See Deviations. |
| Primary gate (final run, exact command below) | 0 | All steps pass. |
| `git status` / `git diff --stat` spot checks | 0 | Only the phase files (plus the primary's pre-existing uncommitted `plan.md` status change, untouched) ever appeared. |

Primary command (exact, final run exit 0):

```
pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js
```

Final-run results:

- `pnpm check`: 397 files clean.
- `pnpm typecheck`: clean (app + e2e).
- `pnpm test -- --run`: **167 test files / 3,616 tests passed** (3,576 baseline + 40 new).
- `pnpm test:coverage`: same 167 / 3,616 passed; totals 96.93% statements, 90.13% branches, 96.26% functions, 98.08% lines. `insightsGuidance.ts`: 96.15% statements, 83.11% branches, 100% functions, 100% lines.
- `pnpm build`: built (502 modules; pre-existing Phaser chunk-size warning only).
- `validate-bundle`: PASS (Phaser vendor chunk present; shell entry 191.7 kB ≤ 200 kB).
- `validate-module-size`: PASS with 3 pre-existing warnings on unrelated files (`SettingsPanel.ts` 411, `e2eBridgeTypes.ts` 459, `RepeatMachineScene.ts` 463 lines). The new module is 317 lines.
- `validate-textures`: PASS.
- `validate-pwa`: 16 passed / 0 failed.
- `validate-docs`: 5 passed / 0 failed (after the count sync below).

## Commits

- `95e6b8ff` — `feat(game): derive one deterministic insights guidance from progress` (`src/game/insightsGuidance.ts`)
- `9f6c3349` — `test(game): pin guidance thresholds, priority, ties, and totality` (`src/__tests__/game/insightsGuidance.test.ts`)
- `5c0a4fd4` — `docs: sync documented test-suite counts to 167 files / 3,616 tests` (see Deviations)

## Deviations

- **`README.md`, `docs/TDD.md`, `docs/perf-baseline.md`** (outside the brief's `Touches`): the eight suite-count claims (166 files / 3,576 tests) were refreshed to 167 files / 3,616 tests. Reason: `validate-docs` derives the suite truth from the test files themselves and the brief's primary gate cannot pass after adding a test file until the living docs state the current counts; the previous track's precedent (`13d2ba52`) synced exactly these numbers the same way. Only the numbers changed — verified dates and coverage figures were left untouched, mirroring that precedent. Committed separately as `5c0a4fd4` so the primary can drop or fold it independently.
- No other files outside `Touches` were modified. In particular `insightsSummary.ts` was **not** edited: its small helpers (label map, pluralisation, percent) are mirrored locally in the new module, the same pattern `adaptiveSummary.ts` already follows, so nothing needed exporting.
- The brief's context paths `src/game/types.ts` / `src/game/registry.ts` do not exist in this tree; the real homes are `src/types/index.ts` (`GameId`, `GameProgress`) and `src/game/gameRegistry.ts` (`GAME_REGISTRY`). The derivation follows the actual modules, as recorded here for the primary.
- A pre-existing uncommitted `plan.md` change was present in the worktree before this phase started (the track status flip to `in_progress`, owned by the primary). It was left untouched and is not part of any commit above.

## Design notes for later phases

- `deriveInsightsGuidance(progress, now = new Date())` accepts a progress map (`Partial<Record<GameId, GameProgress>> | null | undefined`), mirroring `summariseAdaptiveSpread`'s signature, and returns a flat result `{ category, gameId, label, line, evidence }` with nulls on the fallback, mirroring `InsightsSummary`. Phase 2 can print `line` directly and read `gameId`/`evidence` for any affordance without recomputing.
- A parseable future timestamp counts as a valid played day (negative `daysSincePlayed`, never stale, and it disqualifies untried) — documented in code and pinned by tests.
- Threshold comparisons cross-multiply integers (`correct * 100 < 60 * taps`, `clampedWins * 100 < 50 * plays`) so the strict "below" boundaries are exact and never rounded-percent artefacts.

## Primary verification

- Primary independently re-ran `pnpm test -- --run src/__tests__/game/insightsGuidance.test.ts`: exit 0, **167 test files / 3,616 tests passed** (the run executed the full suite).
- Primary inspected `src/game/insightsGuidance.ts` (types, thresholds, priority, tie-break documentation) and this evidence file against spec FR-1/FR-2/FR-3/FR-5 and AC-1..AC-7, AC-9.
- Deviations accepted: the numbers-only suite-count sync in `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` is required by the `validate-docs` gate after adding a test file and mirrors precedent `13d2ba52`; committed separately (`5c0a4fd4`) and folded into the phase squash.
- Guard script run after this section was appended; see run file for the recorded result.
