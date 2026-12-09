# Integrated Verification

- **Track:** `20261209-parent-first-run-guidance`
- **Phase:** Integrated (all phases 1-3)
- **Date:** `2026-12-09T02:56:11Z`
- **Branch:** `t3/conductor-parent-first-run-guidance`
- **Base commit:** `4321386e474935ca9db40d0047020b77c807bd83` (track marked in progress)
- **Head commit:** `d64788a4839f712f8e0c1143c394c1d7e3d6ce70`
- **Result:** `verified`

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| lint | `pnpm check` | 0 | Biome 402 files clean |
| typecheck | `pnpm typecheck` | 0 | tsc app+e2e clean |
| unit | `pnpm test -- --run` | 0 | 170 files / 3628 tests passed |
| coverage | `pnpm test:coverage` | 0 | Statements 96.85% (gate 90), branches 89.98% (gate 85), functions 96% (gate 88), lines 97.99% (gate 95) |
| build | `pnpm build` | 0 | Vite build + PWA precache (67 entries) green |
| bundle | `node scripts/validate-bundle.js` | 0 | Phaser chunk present; shell entry 199.7 kB <= 200 kB |
| module-size | `node scripts/validate-module-size.js` | 0 | Passed with 4 warnings (>400 lines: SettingsPanel, e2eBridgeTypes, HubScene, RepeatMachineScene) |
| textures | `node scripts/validate-textures.js` | 0 | 321 SVGs; typical tiered 76.42 MiB <= 80 MiB |
| pwa | `node scripts/validate-pwa.js` | 0 | 16 passed, 0 failed |
| docs | `node scripts/validate-docs.js` | 0 after fix | First run failed: living docs stated stale suite counts (166 files / 3,576 tests vs derived truth 170 / 3,628). Refreshed README.md, docs/TDD.md, docs/perf-baseline.md counts (commit d64788a4) and reran green (5 passed, 0 failed) |

The full `verify_phase` chain from `conductor/workflow.md` was run as one command; it reached the final `validate-docs.js` step (exit 1 there), so every earlier layer exited 0 in that combined run. After the docs-count refresh, `validate-docs.js` was rerun standalone and passed.

Phase-level primary reruns (independent of subagent reports): Phase 1 chain exit 0 (3592 tests at that point); Phase 2 chain incl. build + parent-guide e2e 5/5 exit 0; Phase 3 chain incl. build + parent-guide e2e 8/8 exit 0.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Fresh profile shows the card on Hub | `e2e/journeys/parent-guide.spec.ts` journey 1; `verification/phase-2.md` | pass |
| AC-2 | Legacy save without the seen flag shows the card again | e2e journey 2; Phase 1 storage migration tests | pass |
| AC-3 | Dismiss persists across reload | e2e journey 3 | pass |
| AC-4 | Opening Settings marks the guide seen | e2e journey 6; `Settings.parentGuide.test.ts` | pass |
| AC-5 | Reset clears the seen flag so guidance returns | e2e journey 7; `ResetModal.test.ts` | pass |
| AC-6 | Guide button opens Settings → Help at `parental-lock` | e2e journey 4; `HelpOverlay.test.ts` | pass |
| AC-7 | Settled no-voice: card notice + tile launches; Settings unavailable line | e2e journeys 5, 8 | pass |
| AC-8 | `voiceschanged` clears both surfaces live without reload | e2e journey 8 | pass |
| AC-9 | No premature unavailable notice before voices settle | `voiceAvailability.test.ts` pending semantics; Phase 1 tests | pass |
| AC-10 | Card never steals focus / keyboard-dismissible | `ParentGuideCard.test.ts`; `verification/phase-2.md` | pass |

## Evidence

- `conductor/tracks/20261209-parent-first-run-guidance/verification/phase-1.md`
- `conductor/tracks/20261209-parent-first-run-guidance/verification/phase-2.md`
- `conductor/tracks/20261209-parent-first-run-guidance/verification/phase-3.md`

## Deviations

- Docs suite-count refresh (`d64788a4`) was pulled into the integrated gate because `validate-docs.js` is part of `verify_phase` and failed on stale living-doc counts after this track added tests. Post-review doc sync will re-verify counts if review fixes change the suite.

## Notes

- Module-size warnings are pre-existing style warnings (fail threshold >600 lines); none of the touched files exceed it except pre-existing `SettingsPanel.ts` at 581 lines (warning only).
- Coverage: new modules are well covered (`voiceAvailability.ts` 100% lines, `ParentGuideCard.ts` 100% lines, `ResetModal.ts` 100% lines).
