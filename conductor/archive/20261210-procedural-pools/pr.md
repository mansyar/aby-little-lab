# PR: Generate procedural question pools at runtime

**Title:** Generate procedural question pools at runtime

## Summary

RM-18 (roadmap): generate the counting, comparison (More or Less), and
pattern question pools at runtime within existing band configs, instead of
relying on curated draws — with deterministic curated fallback preserved.

Audit finding: all three generators already composed rounds procedurally at
runtime from existing band configs/primitives under the seeded `Rng`. The
real gaps were degenerate-input handling. This track hardens all three
generators so unsatisfiable constraints (invalid band/shift/mode/target/
round-count, degenerate `Rng`) fall back deterministically to today's
curated draw — never throwing, never looping unboundedly — while every
compliant seeded sequence stays byte-identical. No new textures, no new
dependencies, no public API change.

## Changes

- `src/game/countLogic.ts` — band/shift/target/RNG normalization,
  per-band pool reset on exhaustion, curated fallback (Phase 1)
- `src/game/moreLessLogic.ts` — band/shift/mode/RNG normalization,
  deterministic fallback (Phase 2)
- `src/game/patternBuilderLogic.ts` — band/shift/round-count/RNG
  normalization, default-draw guard (Phase 3)
- Tests: +26 seeded/determinism/fallback proofs across the three suites
  (27 / 24 / 31 tests)
- Docs: living test-suite counters synced (3,772 → 3,798 tests) in
  README.md, docs/TDD.md, docs/perf-baseline.md

## Test plan

- [x] `pnpm verify` passes (Biome, typecheck, coverage 181 files /
  3,798 tests, build, bundle/module-size/texture/PWA/docs validators)
- [x] E2E `launch-all.spec.ts` (chromium) 3/3 — all 25 games launch and
  return, including How Many, More or Less, Pattern Builder
- [x] Seeded determinism + fallback suites per generator

## Review

Conductor review round 1: **PASS**, no findings.
Evidence: `verification/phase-{1,2,3,4}.md`, `verification/integrated.md`,
`review.md`.
