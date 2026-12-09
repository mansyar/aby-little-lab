# Phase 1 Verification — Counting generation

- Track: 20261210-procedural-pools — Generate procedural question pools at runtime
- Phase: 1 — Counting generation
- Date: 2026-12-10
- Branch: feat/20261210-procedural-pools
- Base commit: 336ab01a229676d74aa7eb06dfd3870f98fb9a87
- Head commit: 3b01b90d59eeccb40e8315b50777bfbcdee3ad49 (this evidence file is committed separately on top)
- Result: verified — the phase verification command passes; the full `pnpm verify` gate fails only on stale documented test-suite counters in primary-owned product docs (outside Touches; see Notes)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| unit (red, pre-fix) | `pnpm vitest run src/__tests__/game/countLogic.test.ts` | 1 | 23 passed, 4 failed — the new fallback cases (invalid target, band, shift, degenerate rng) failed against the pre-hardening generator, confirming the gaps |
| unit + types (phase gate) | `pnpm vitest run src/__tests__/game/countLogic.test.ts && pnpm typecheck` | 0 | 27/27 tests passed; `tsc --noEmit` clean for app and e2e projects |
| lint | `pnpm check` | 0 | Biome checked 418 files, no fixes |
| full gate | `pnpm verify` | 1 | Biome, typecheck, 3,782/3,782 tests (coverage), production build, bundle, module-size, texture, and PWA validators all pass; `validate-docs` fails only on stale suite counters (`3,772 tests` documented vs `3,782` derived) in primary-owned docs — see Notes |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Seeded unit proofs show generated counting rounds respect band configs and no-repeat exclusion across seeds | `runtime generation under seeded rng (procedural proofs)` and `createPlaythrough no-repeat exclusion under seeded rng` in `src/__tests__/game/countLogic.test.ts`: band configs, solvability via `evaluateRound`, per-band distinct-until-exhaustion across 30 seeds × 3 shifts; all 27 file tests pass | verified |
| AC-5 | Forcing unsatisfiable constraints yields today's curated draw deterministically; no throw in a live session | `fallback for unsatisfiable constraints` suite: invalid targets fall back identically to the omitted-target seeded draw; degenerate band/shift clamp; degenerate rngs (throwing, NaN, infinite, 1, 42, negative, zero) still yield valid rounds; no throws | verified |
| AC-6 | Same seed produces identical generated rounds (determinism proofs per generator); existing e2e journeys for the three games pass | Seeded determinism/variety proofs pass in the targeted run and the full 3,782-test unit suite in `pnpm verify`. E2E journeys are not part of the phase gate (`pnpm verify` has no e2e layer) and were not run in this phase | verified (unit evidence; e2e deferred to primary gate) |

## Evidence paths

- `conductor/tracks/20261210-procedural-pools/verification/phase-1.md` (this file)
- `src/__tests__/game/countLogic.test.ts` — seeded proofs and fallback cases
- `src/game/countLogic.ts` — runtime generator with normalization/sanitization and curated fallback

## Deviations

None. Only the two `Touches` files were modified; `adaptiveLogic` is untouched and no caller changes were needed (public API and all valid-input seeded sequences are unchanged).

## Notes

- The counting generator was already procedural (target + distinct distractors/textures composed per round from `ROUND_BANDS`/`COUNT_ITEMS` under the seeded `Rng`); this phase hardened it against degenerate inputs instead of replacing it. Invalid explicit targets now fall back to the exact omitted-target seeded draw (today's curated draw); invalid band/shift values are truncated/clamped (non-finite band → 1, non-finite shift → 0); degenerate `Rng` draws are sanitized without consuming extra draws for compliant sources, so seeded sequences stay byte-identical. The per-band used-target set now actually resets on pool exhaustion, per its existing comment.
- `pnpm verify` failure is documentation-only: `validate-docs` reports found `3,772 tests` vs derived `3,782 tests` at `README.md:55`, `docs/TDD.md:1362`, `docs/TDD.md:1368`, and `docs/perf-baseline.md:3,643,982,1015,1076`. This phase added 10 tests (17 → 27 in `countLogic.test.ts`). Product docs are primary-owned and outside this phase's Touches, so the counters were not edited here; the primary should sync `3,772 tests` → `3,782 tests` in those files and re-run `pnpm verify`.
- Pre-existing build warning (Phaser chunk > 500 kB) and module-size warnings are unchanged by this phase.

## Primary verification

- Date: 2026-12-10
- `pnpm vitest run src/__tests__/game/countLogic.test.ts` — 27/27 passed (primary re-run)
- `pnpm typecheck` — clean (app + e2e projects)
- `pnpm check` — Biome clean (418 files)
- Docs counters synced by primary (`3,772` → `3,782 tests` in README.md, docs/TDD.md, docs/perf-baseline.md); `node scripts/validate-docs.js` — 5 passed, 0 failed
- Result: accepted
