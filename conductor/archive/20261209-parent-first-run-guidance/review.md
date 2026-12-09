# Review: Add first-run parent guidance teaching the hold-to-open Settings gesture and checking the TTS voice

- **Track:** `20261209-parent-first-run-guidance`
- **Type:** `feature`
- **Branch:** `t3/conductor-parent-first-run-guidance`
- **Range:** `0ea602f914ef392f8c5cd0953d1888810dcaf670..09845bde5f312d8a2bef1ae1220ee4315a212e7c`
- **Date:** `2026-12-09T02:58:23Z`
- **Verdict:** `PASS`

## Summary

The track fully implements FR-1..FR-7, NFR-1..NFR-3 and AC-1..AC-9: a device-level `parentGuideSeen` settings flag with legacy migration/backfill, a settled/pending/live `voiceAvailability` module, the Hub `ParentGuideCard` (3-second-hold instruction, "Open parent guide" deep-link, dismiss, no-voice notice), `HelpOverlay.open(topicId?)` deep-linking, Settings mark-seen-on-open with a live voice-status line, and Reset clearing the flag. Independent review found no defects; the integrated gate (170 files / 3628 tests, coverage above all gates, build and all validators green, parent-guide e2e 8/8) is credible and consistent with the code.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| lint | `pnpm check` | pass | `verification/integrated.md` (Biome 402 files) |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md` |
| test | `pnpm test -- --run` | pass | `verification/integrated.md` (170 files / 3628 tests) |
| coverage | `pnpm test:coverage` | pass | `verification/integrated.md` (96.85 / 89.98 / 96 / 97.99 vs gates 90/85/88/95) |
| build | `pnpm build` | pass | `verification/integrated.md` |
| bundle | `node scripts/validate-bundle.js` | pass | `verification/integrated.md` (199.7 kB <= 200 kB) |
| module-size | `node scripts/validate-module-size.js` | pass | `verification/integrated.md` (4 warnings only) |
| textures | `node scripts/validate-textures.js` | pass | `verification/integrated.md` |
| pwa | `node scripts/validate-pwa.js` | pass | `verification/integrated.md` (16/0) |
| docs | `node scripts/validate-docs.js` | pass | `verification/integrated.md` (after counts refresh `d64788a4`) |
| e2e | `pnpm exec playwright test --project=chromium e2e/journeys/parent-guide.spec.ts` | pass | `verification/phase-3.md`, `verification/integrated.md` (8/8) |

Checks were reused from `verification/integrated.md` under the freshness rule: no non-conductor code changed between the integrated commit and HEAD.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T3.1 | `e2e/journeys/parent-guide.spec.ts` journey 1, `src/__tests__/components/Hub.parentGuide.test.ts` | covered |
| FR-2 | P2.T1.1, P2.T2.1, P2.T3.2 | journey 4, `ParentGuideCard.test.ts`, `HelpOverlay.test.ts` | covered |
| FR-3 | P1.T1.1, P3.T1, P3.T3 | `storage.test.ts`, `ResetModal.test.ts`, journeys 3, 6, 7 | covered |
| FR-4 | P1.T2.1 | `voiceAvailability.test.ts`, journey 8 | covered |
| FR-5 | P2.T1.1 | journeys 5, 8, `Hub.parentGuide.test.ts` | covered |
| FR-6 | P3.T2 | `Settings.parentGuide.test.ts`, journey 8 | covered |
| FR-7 | P2.T3.3 | journey 5 (tile still launches) | covered |
| NFR-1 | P1.T2.1 | `voiceAvailability.test.ts` pending semantics (AC-9) | covered |
| NFR-2 | P1.T2.1, P2.T1.1 | phase diff stats (no `package.json` change) | covered |
| NFR-3 | P2.T1.2 | `ParentGuideCard.test.ts` (labelled, keyboard-dismissible, no auto-focus) | covered |
| AC-1 | P2.T3.3 | journey 1 | covered |
| AC-2 | P2.T3.3 | journey 2, `storage.test.ts` legacy migration | covered |
| AC-3 | P2.T3.1 | journey 3 | covered |
| AC-4 | P3.T1 | journey 6, `Settings.parentGuide.test.ts` | covered |
| AC-5 | P3.T3 | journey 7, `ResetModal.test.ts` | covered |
| AC-6 | P2.T2.1, P2.T3.2 | journey 4 | covered |
| AC-7 | P2.T3.3, P3.T4 | journeys 5, 8 | covered |
| AC-8 | P3.T4 | journey 8 | covered |
| AC-9 | P1.T2.2 | `voiceAvailability.test.ts`, `Settings.parentGuide.test.ts` pending line | covered |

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

All 3 phases and all 19 tasks are marked `[x]` with Result/Checkpoint/Evidence blocks and matching verification files (`phase-1.md`, `phase-2.md`, `phase-3.md`) plus `integrated.md`. Every task has a corresponding implementation commit and primary-rerun verification. Deviations outside nominal Touches were recorded per phase and are minimal/necessary: `src/types/index.ts` and `src/game/profileLogic.ts` (Phase 1 settings home), real surfaces `HubScene.ts`/`SettingsPanel.ts` instead of the plan's nominal `Hub.ts`/`Settings.ts`, `hubPlayTime.test.ts` tile-filter narrowing, the HelpOverlay deep-link and e2e-bridge plumbing (Phase 2 corrective round against the true plan text), and `ResetModal.ts`/`SettingsRows.ts` split (Phase 3). No task was marked complete without verification.

## Out of scope

- Phase reports mention an extra "AC-10" keyboard-focus criterion beyond the spec's AC-1..AC-9. It is additional coverage supporting NFR-3, not a missing or fabricated requirement; no action.

## Debt

- <none>

## Doc sync

`updated` — living-doc suite counts refreshed pre-review (`d64788a4`). Post-review, `docs/TDD.md` now documents `Settings.parentGuideSeen` (§6.2, including the ResetModal row correction in §5.5), the Hub `ParentGuideCard` first-run guidance and `HelpOverlay.open(topicId?)` deep-link (§5.5), and `voiceAvailability.ts` settled/pending/live semantics (§8.5). No code changed during doc sync; `validate-docs.js` rerun green (5 passed, 0 failed), and all other `verify_phase` layers were already green on this code in `verification/integrated.md`.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS | 0 | 0 | 0 | 0 | 0 |
