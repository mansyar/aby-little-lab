# Phase 2 Verification — Comparison generation

- **Track:** 20261210-procedural-pools — Generate procedural question pools at runtime
- **Phase:** 2 — Comparison generation
- **Date:** 2026-12-10
- **Branch:** feat/20261210-procedural-pools
- **Base commit:** 60d1bbd8ba33a5a6f303304cb4b55a2868c167a9
- **Head commit:** 9eca718a (test commit; evidence commit follows this report)
- **Result:** verified (phase contract); full gate `pnpm verify` fails only on stale product-doc test counters outside Touches — see Notes.

## Summary

`moreLessLogic` already generated comparison rounds at runtime (seeded shuffle of
band counts 1..max and `COUNT_ITEMS` textures; shuffled 3×"more"/3×"less" mode
mix; `shiftLadder(BASE_LADDER, shift)` for the band ladder). Phase 2 hardens that
generator — mirroring the Phase 1 `countLogic` pattern — so degenerate inputs can
never produce an unsolvable round, throw, or loop:

- `normalizeBand`: non-finite → band 1, truncates + clamps to 1..3.
- `normalizeShift`: non-finite → 0, truncates + clamps to −1..1 (bands stay 1..3).
- `normalizeMode`: anything other than exact `"less"` → `"more"` (today's draw).
- `sanitizeRng`: compliant draws in [0, 1) pass through untouched (seeded
  sequences byte-identical to before); throwing / non-finite / ≤0 draws collapse
  to 0 and ≥1 collapses to just under 1, keeping every shuffle index in range.

Generation stays shuffle-and-slice (no rejection loops), and distinct counts
guarantee exactly one correct side under the existing `evaluateRound`, so every
generated round is solvable with a determinable correct answer. Public API
compatible; no caller changes; `adaptiveLogic` untouched.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| unit (red, pre-implementation) | `pnpm vitest run src/__tests__/game/moreLessLogic.test.ts` | 1 | 20 passed / 4 failed — all failures in the new fallback suite (invalid band threw `Cannot read properties of undefined (reading 'max')`, invalid mode stored verbatim, throwing rng propagated). Confirms tests pin the gap. |
| unit + types (phase verification, final run) | `pnpm vitest run src/__tests__/game/moreLessLogic.test.ts && pnpm typecheck` | 0 | 24/24 tests pass; `tsc --noEmit` (app + e2e configs) clean. Run twice: before and after the Biome-format fix below, both green. |
| full gate (first run) | `pnpm verify` | 1 | Biome format errors on the two touched files only (line-width). Fixed by reformatting those two spots; no logic change. |
| full gate (second run, after format fix) | `pnpm verify` | 1 | check, typecheck, coverage suite (181 files / 3,789 tests, all pass), build, bundle, module-size, texture and PWA validators all PASS. Sole failure: `validate-docs` — documented test counters say 3,782, derived truth is 3,789 (8 spots: README.md, docs/TDD.md ×2, docs/perf-baseline.md ×5). Product docs are outside Touches; primary to re-sync (see Notes). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-2 | Comparison rounds generated within `moreLessLogic` band rules; every generated round solvable with determinable correct answer under today's rules | `createRound` composes two distinct counts from 1..band.max and two distinct `COUNT_ITEMS` textures at runtime; tests assert per-seed-per-band counts/textures in range, `left.count !== right.count`, and exactly one side correct via `evaluateRound` (max for "more", min for "less") across 7 seeds × 3 bands × 2 modes plus full playthroughs | verified |
| FR-5 | Unsatisfiable constraints fall back deterministically to today's curated draw; generation never throws | Degenerate bands (0/−3/4/99/2.5/NaN/±Infinity), shifts (NaN/±Infinity/±5/±1.9/0.9), modes (""/"MORE"/"banana"/"up" → same-seed "more" draw) and rngs (throwing, NaN, Infinity, 1, 42, −0.5, 0) all yield valid solvable rounds with the 3/3 mode mix; no rejection loops (shuffle-and-slice terminates by construction) | verified |
| FR-6 | Generators consume existing `Rng` interface; deterministic under seeded RNG | `mulberry32`-seeded draws reproduce identical rounds/playthroughs across all 3 shifts in tests; compliant rng draws pass through `sanitizeRng` untouched, so valid seeded sequences are unchanged | verified |
| AC-2 | Seeded unit proofs show generated comparison rounds respect band rules and are always solvable | `runtime generation under seeded rng (procedural proofs)` suite in `moreLessLogic.test.ts`: band rules + always-solvable across seeds; full count coverage per band over 200 seeds; both correct sides occur; textures drawn from the pool | verified |
| AC-5 | Forcing unsatisfiable constraints yields today's curated draw deterministically; no throw in a live session | `fallback for unsatisfiable constraints` suite: degenerate band/shift/mode/rng matrices above, incl. invalid-mode equality with the same-seed "more" draw | verified |
| AC-6 | Same seed produces identical generated rounds (determinism per generator); existing e2e journeys pass | Determinism test per shift (identical playthroughs for repeated seeds) + variety check (different seeds diverge); full coverage suite in `pnpm verify` (3,789 tests incl. e2e journeys) passes — gate exit 1 is the docs-counter drift only, outside Touches | verified |
| NFR-2 | Difficulty bands/ranges and `adaptiveLogic` semantics unchanged | `ROUND_BANDS`, `BASE_LADDER` usage and `shiftLadder` untouched; existing band-ladder tests still pass unmodified | verified |

## Evidence paths

- `src/game/moreLessLogic.ts` — hardened generator (commit a6249ea2)
- `src/__tests__/game/moreLessLogic.test.ts` — procedural proofs + fallback suites (commit 9eca718a)
- `conductor/tracks/20261210-procedural-pools/verification/phase-2.md` — this report

## Deviations

None. Only the two Touches files changed; public API compatible, no caller or
`adaptiveLogic` changes required.

## Notes

- **Docs counter drift (primary action):** the new tests raise the derived suite
  truth from 3,782 to **3,789 tests** (181 files unchanged). `pnpm verify` fails
  solely at `validate-docs` on 8 documented spots (README.md:55, docs/TDD.md:1362
  and :1368, docs/perf-baseline.md:3, :643, :982, :1015, :1076). Product docs are
  outside this phase's Touches, so they were not edited — same pattern as Phase 1.
- The phase verification command (`pnpm vitest run … && pnpm typecheck`) exits 0.
- Pre-existing module-size warnings (7 files >400 lines) are unchanged and unrelated.

## Primary verification

- Date: 2026-12-10
- `pnpm vitest run src/__tests__/game/moreLessLogic.test.ts` — 24/24 passed (primary re-run)
- `pnpm typecheck` — clean (app + e2e projects)
- `pnpm check` — Biome clean (418 files)
- Docs counters synced by primary (`3,782` → `3,789 tests` in README.md, docs/TDD.md, docs/perf-baseline.md); `node scripts/validate-docs.js` — 5 passed, 0 failed
- Result: accepted
