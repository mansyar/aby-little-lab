# Phase 3 Verification — Pattern generation

- **Track:** 20261210-procedural-pools — Generate procedural question pools at runtime
- **Phase:** 3 — Pattern generation
- **Date:** 2026-12-10
- **Branch:** feat/20261210-procedural-pools
- **Base commit:** b60714a21a9bab232c55e34a266640eb3658bfa1
- **Head commit:** 605f2e4ad2f596de36c7b32b30c082fa583716b3
- **Commit:** `feat(game): Harden runtime pattern generation against degenerate inputs (Phase 3)`
- **Result:** verified

## Summary

`patternBuilderLogic` already generated pattern rounds at runtime from the
existing primitives (per-band pattern types and gap positions, confusable-family
distractor guard, always-correct choice). Phase 3 hardens that generator without
changing its public API or any compliant draw:

- `normalizeBand` truncates and clamps band ids to 1..3 (non-finite serves
  band 1); `normalizeShift` truncates and clamps shifts to −1..1 (non-finite
  means no shift); `sanitizeRng` passes compliant [0, 1) draws through
  untouched (seeded sequences preserved exactly) and collapses throwing,
  non-finite, or out-of-range draws to a safe in-range value;
  `normalizeRoundCount` truncates fractions and falls back to today's default
  draw of 6 rounds for negative or non-finite counts, so a playthrough can
  never throw or loop unboundedly.
- Unsatisfiable constraints therefore fall back deterministically to the
  canonical draw for the normalized band/shift (proven by equality against
  `generateRound(expectedBand, seededRng)` /
  `generatePlaythrough(6, expectedShift, seededRng)`), and every generated
  round remains completable: the correct shape is offered exactly once and no
  distractor completes the visible row under any pattern type.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Unit + types (phase verification) | `pnpm vitest run src/__tests__/game/patternBuilderLogic.test.ts && pnpm typecheck` | 0 | 31 tests passed (22 pre-existing + 9 new); `tsc --noEmit` (app + e2e) clean. Run before and after the format pass; both runs passed. |
| Format | `pnpm format` | 0 | Biome formatted 418 files, fixed 1 file (the Phase 3 test file). |
| Full gate | `pnpm verify` | 1 | `check`, `typecheck`, `test:coverage` (181 files / 3,798 tests passed), `build`, bundle, module-size, texture, and PWA validators all passed. The only failure is `validate-docs`: living docs still state 3,789 tests while the derived truth is now 181 files / 3,798 tests (8 occurrences in `README.md`, `docs/TDD.md`, `docs/perf-baseline.md`). Product docs are outside this phase's Touches and were not edited; the counter sync is left to the primary. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-3 | Runtime pattern generation follows the existing per-band rules (band 1: ABAB + end gap; band 2: any type + end gap; band 3: any type + end/middle gap), is always completable, and covers every pattern type, gap position, and shape across seeds. | `runtime generation (seeded rng)` suite in `patternBuilderLogic.test.ts`: per-band + completability proofs over 200 `mulberry32` seeds × bands 1–3; band-3 coverage of all 3 types, gap indexes {1,2,3}, and all `ALL_SHAPES`; band-1/band-2 restriction proofs; ladder-conforming completable playthroughs for shifts −1/0/+1. Phase verification exit 0. | Pass |
| AC-5 | Generation is deterministic under the existing seeded `Rng` interface: the same seed reproduces the same round/playthrough, and different seeds vary the draw. | Determinism cases in the seeded suite (repeated `mulberry32(seed)` rounds/playthroughs deep-equal; 20 seeds yield more than one distinct round). Sanitizer pass-through keeps compliant seeded sequences byte-identical to today's draw. | Pass |
| AC-6 | Unsatisfiable constraints fall back deterministically to today's canonical draw, generation never throws, and it never loops unboundedly. | `fallback for unsatisfiable constraints` suite: degenerate bands (−3…99, fractions, NaN/±Infinity) and shifts clamped to the canonical band/shift draw (deep-equal to the canonical seeded draw); degenerate rngs (throwing, NaN, Infinity, 1, 42, −0.5, 0) still return valid, band-conforming, completable rounds without throwing; NaN/±Infinity/negative round counts serve the default 6-round canonical playthrough, 2.5 truncates to 2, 0 serves none. | Pass |

Coverage note: in the full-gate coverage run, `patternBuilderLogic.ts`
reported 100% statements / 97.05% branches.

## Evidence paths

- `src/game/patternBuilderLogic.ts` (commit `605f2e4ad2f596de36c7b32b30c082fa583716b3`)
- `src/__tests__/game/patternBuilderLogic.test.ts` (same commit; 9 new tests)
- `conductor/tracks/20261210-procedural-pools/verification/phase-3.md` (this file)

## Deviations

None. Only the two Touches files changed; the public API is unchanged in shape
(`generateRound`, `generatePlaythrough`, `buildPatternRow`, `getCorrectShape`
keep their signatures and compliant-draw behavior). `adaptiveLogic` was not
modified.

## Notes

- **Docs counter drift (for the primary):** the new tests move the derived
  suite truth from 3,789 to **3,798 tests** (181 files unchanged; +9 tests).
  `pnpm verify` fails only at `validate-docs` for this reason (8 stale
  occurrences). Per instructions, product docs were not edited.
- Degenerate-input semantics mirror Phases 1–2 (`normalizeBand`,
  `normalizeShift`, `sanitizeRng`): clamp/truncate, non-finite band → 1,
  non-finite shift → 0, collapsing rng draws → 0 (or just under 1 for ≥ 1).
  The round-count guard is the one Phase 3 addition: unsatisfiable counts
  serve today's default 6-round draw.
- This evidence file is left uncommitted for the primary's state commit.

## Primary verification

- Date: 2026-12-10
- `pnpm vitest run src/__tests__/game/patternBuilderLogic.test.ts` — 31/31 passed (primary re-run)
- `pnpm typecheck` — clean (app + e2e projects)
- `pnpm check` — Biome clean (418 files)
- Docs counters synced by primary (`3,789` → `3,798 tests` in README.md, docs/TDD.md, docs/perf-baseline.md); `node scripts/validate-docs.js` — 5 passed, 0 failed
- Result: accepted
