# Review: Interpret Learning Progress for parents with avoided-game and home-practice suggestions

- **Track:** `20261209-progress-interpretation`
- **Type:** `feature`
- **Branch:** `feat/20261209-progress-interpretation`
- **Range:** `0ea602f914ef392f8c5cd0953d1888810dcaf670..88d5ea25f8546bafa987506da46998da45070ef7`
- **Date:** `2026-12-09`
- **Verdict:** `PASS`

## Summary

The track adds a purely derived, neutral Fourth-block guidance suggestion to the Learning Progress Overview: `deriveInsightsGuidance` classifies low accuracy, rarely finished, stale, and untried candidates with deterministic tie-breaks and an exact no-game fallback; the overlay renders the single derived line from the viewed profile; and browser journeys prove both the seeded Shape Sorter line and the settled-profile fallback. The read-only reviewer found no findings at any severity, no coverage disputes, and no plan-compliance issues. Per-phase diffs match the plan's Touches exactly except the reported numbers-only docs count syncs required by `validate-docs` (167 files / 3,621 tests), which were accepted at the phase gates. Volume (large) was reviewed per phase checkpoint (`68343afb..0dcd9e22`, `48d48695..36d3d35a`, `8c561af2..88dffe0f`) plus the cross-phase/docs delta (`c9131827..HEAD`).

## Verification

Configured checks were reused from integrated verification (§3.1 freshness): `verification/integrated.md` passed the full combined chain at integrated HEAD `25c3b6d2`, and the only change since is the docs-only sync (`88d5ea25`), so zero application or test code changed after integrated verification.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm test -- --run` | pass — 167 files / 3,621 tests | `verification/integrated.md` |
| coverage | `pnpm test:coverage` | pass — 96.92/90.10/96.26/98.09 vs gate 95/88/85/90 | `verification/integrated.md` |
| lint | `pnpm check` | pass — Biome clean, 397 files | `verification/integrated.md` |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md` |
| build | `pnpm build` + bundle/module-size/textures/PWA/docs validators | pass | `verification/integrated.md` |
| e2e | `pnpm exec playwright test e2e/journeys/insights.spec.ts --project=chromium` | pass — 2/2 journeys | `verification/phase-3.md`, `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 — pure `deriveInsightsGuidance(progress, now)` in `src/game/insightsGuidance.ts` | P1 purity tests (deep-frozen input, repeat-identical output) | covered |
| FR-2 | P1.T2.1/T2.2 — `GUIDANCE_*` thresholds, wins clamp, scored-tap-only accuracy, DST-safe day gaps | P1 boundary tests (9 taps, exact 60%, 2 plays, exact 50%, day 14/15, future/invalid, probes) | covered |
| FR-3 | P1.T2.3 — priority low > rarely > stale > untried, deterministic tie-breaks | P1 priority-conflict and tie tests (AC-1, AC-5) | covered |
| FR-4 | P2.T1 — overlay prints derived `line` as fourth block | P2 exact-string/low-accuracy test; P3 seeded journey (36% line) | covered |
| FR-5 | P1 fallback constant; P2 render; P3 settled-profile journey | P1 AC-7 tests; P2 fallback test; P3 Playwright journey | covered |
| FR-6 | P2.T1.1 — derived from `getProgress(viewedId)`, shared `now` with summary | P2 AC-8 switch test (active profile + storage unchanged) | covered |
| FR-7 | P2/P3 — minimal overlay/spec changes only | P2 AC-10 invariants; P3 paging/page-count assertions | covered |
| NFR-1 | No storage writes, fields, or network in derivation/render path | Code inspection in phase evidences | covered |
| NFR-2 | Normalization + clamping | P1 malformed-record suite (NaN/Infinity/negative/string counters) | covered |
| NFR-3 | Single registry pass | Code inspection | covered |
| NFR-4 | Same 24px centered 430px wrap as statements | P2 style assertions | covered |
| AC-1..AC-7, AC-9 | P1 | `src/__tests__/game/insightsGuidance.test.ts` (`verification/phase-1.md`) | covered |
| AC-8 | P2 | `src/__tests__/components/settings/ProgressOverlay.test.ts` (`verification/phase-2.md`) | covered |
| AC-10 | P2 + P3 | P2 invariants test; P3 journeys incl. Playwright (`verification/phase-3.md`) | covered |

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

All 3 phases are `verified` with checkpoint and evidence; all 20 tasks are checked and were implemented. Phase 1 and Phase 2 each carried one reported outside-Touches deviation — a numbers-only suite-count sync (`README.md`, `docs/TDD.md`, `docs/perf-baseline.md`) required by `validate-docs` after adding tests, committed separately by the phase subagents and accepted at the phase gates. No other scope deviations; the final diff stays within the union of phase Touches plus those accepted syncs and Conductor state.

## Out of scope

- <none recorded>

## Debt

- <none>

## Doc sync

`updated` — living docs were synced before this review (commit `88d5ea25`): PRD §4.7 gained the guidance-block sentence, TDD §5.9 gained the `insightsGuidance.ts` derivation paragraph, `conductor/product.md` §3.2 gained the dated 2026-12-09 clause, and `docs/changelog.md` gained the 2026-12-09 entry. `validate-docs` passes (5/5).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS | 0 | 0 | 0 | 0 | 0 |
