# Review: Procedural round two: programming games and thin pools

- **Track:** `20261210-procedural-pools-round-two`
- **Type:** feature
- **Branch:** `feat/20261210-procedural-pools-round-two`
- **Range:** `3fe4a485538e992dca0cf6d5870c1d86aa54febf..9352b90740fb920a2f559937a2a84c9c474e44ba`
- **Date:** 2026-12-10
- **Verdict:** `PASS`

## Summary

The cross-phase diff (42 files excluding `conductor/`, reviewed per phase
checkpoint plus the integration diff) substantively meets FR-1, FR-3–FR-7 and
NFR-1–NFR-4, and the recorded deviations (texture cap 331 MiB, Big & Small
`items` preload, Animal generated paths, Robot back-and-forth padding, the
6-tool Fix-It catalogue) are acceptable. Two findings block PASS under strict
mode: F1 (High) — the Fix-it related band can deal a tape containing
`undefined` and one card short of the grammar length, violating FR-2; and F2
(Low) — TDD snapshot counts and the art-chunk claim were not refreshed by the
FR-8 sync.

## Verification

Freshness reuse: `verification/integrated.md` passed all required layers at
commit `40adcb25`; the non-`conductor/` diff since is empty, so the reused
results stand. Layer results below are the Phase 4 `pnpm verify` run (exit 0)
cited by `integrated.md`, checkpoint `8d6c14d7`.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm test -- --run` (in `pnpm verify`) | pass (3,833 tests) | `verification/phase-4.md`, `verification/integrated.md` |
| coverage | `pnpm verify` coverage gate | pass (above thresholds) | `verification/phase-4.md` |
| lint | `pnpm check` (in `pnpm verify`) | pass | `verification/phase-4.md` |
| typecheck | `pnpm typecheck` (in `pnpm verify`) | pass | `verification/phase-4.md` |
| build | `pnpm build` (in `pnpm verify`) | pass (bundle/shell/texture/PWA/module-size/docs validators) | `verification/phase-4.md` |
| smoke | boot smoke via `vite preview` + `scripts/validate-boot.js` | pass (median 0.73s) | `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1 | seeded band-3 reachability tests, `verification/phase-2.md` | covered |
| FR-2 | P2.T2 | invariant sweeps + length/membership assertions (F1 fix, phase-R1) | covered |
| FR-3 | P2.T3 | seeded cycle tests, `verification/phase-2.md` | covered |
| FR-4 | P1.T2, P3.T1 | preload/group + completable-path tests | covered |
| FR-5 | P3.T2 | word-pool floor tests | covered |
| FR-6 | P3.T3 | toy-type + preload parity tests | covered |
| FR-7 | P1.T3, P3.T4 | swatch-fill equality + dealing tests | covered |
| FR-8 | P4.T1 | `validate-docs` 5/5 + snapshot counts (F2/F3 fixes, phase-R1/R2) | covered |
| NFR-1 | all phases | filename audit in `verification/integrated.md` | covered |
| NFR-2 | P2.T1–T3 | degenerate-rng tests | covered |
| NFR-3 | P1 | SVG contract + preload/group tests | covered |
| NFR-4 | all phases | `package.json` untouched in diff | covered |
| AC-1 | P2.T1 | `verification/phase-2.md` | covered |
| AC-2 | P2.T2 | `verification/phase-2.md` + F1 length/membership assertions (phase-R1) | covered |
| AC-3 | P2.T3 | `verification/phase-2.md` | covered |
| AC-4 | P1, P3 | pool-floor tests | covered |
| AC-5 | P4 + integrated | `pnpm verify` + `validate-docs` + build | covered |

## Findings

### Critical

- <none>

### High

- **F1 — Related-band Fix-It program omits the fourth tool (`undefined` card / short tape)**
  - **File:** `src/game/fixItMachineLogic.ts:199`
  - **What:** Related-band `sampleJob` builds a 3-tool program (`shuffle([mate, right, filler])`) but draws `bugIndex` from `spec.programLength` (4), i.e. 1..3. In roughly 1/3 of related rounds `bugIndex=3` swaps with `program[3]` (`undefined`), writing `undefined` into the program and extending it to length 4; in the remaining related rounds the tape has only 3 cards instead of the grammar's 4. Confirmed by primary inspection of lines 182–205.
  - **Why:** Violates FR-2 (lengths 3,3,4,4,5,5; distinct tools; wrong tool outside the program). The tape contains `undefined` in place of a tool (missing/placeholder card in the scene) or is one card short. Existing sweeps pass vacuously: they compare distinct-count and bug range against `program` itself and never assert `program.length === spec.programLength` or membership in `ACTION_ICONS`; a Set counts `undefined` as a fourth distinct element.
  - **Fix:** Add the fourth distinct tool before shuffling: the filler comes from the third family (excludes wrong and right families), so `familyPartner(filler)` is distinct from wrong/mate/right/filler. Use `shuffle([mate, right, filler, familyPartner(filler)], rng)`, keep the existing swap (now always in-bounds), and correct the comment at lines 164–167.
  - **Requirement:** FR-2, AC-2
  - **Test gap:** Assert for every seed and the degenerate rngs (0 and 0.999999) that `round.program.length === ROUND_SPECS[round.round].programLength` and every `program`/`tape` element ∈ `ACTION_ICONS`. The 0.999999 degenerate case exercises `bugIndex=3` today.

### Medium

- <none>

### Low

- **F2 — TDD snapshot counts and art-chunk claim left stale by FR-8 sync**
  - **File:** `docs/TDD.md:460`
  - **What:** Lines 409/425 still say 209 texture keys / 321 art files instead of 217 / 329 after the eight new SVGs; lines 460/469 still say nine art-group chunks emit and `cutouts`/`shadows`/`faces` inline, while `dist/assets` contains separate chunks for all twelve groups (incl. `cutouts-*`, `faces-*`, `shadows-*`). Confirmed by primary inspection of lines 409, 425, 460, 469.
  - **Why:** Incorrect current-state documentation where a reader looks for corpus size and chunk shape; `validate-docs` checks invariants, not these snapshots, so nothing caught it. No runtime impact.
  - **Fix:** Update lines 409/425 to 217 texture keys and 329 art files; replace the nine-chunk/inline claim at lines 460 and 469 with the measured chunk count and totals from the current build output, or drop the snapshot numbers.
  - **Requirement:** FR-8
  - **Test gap:** None required; `validate-docs` intentionally does not pin snapshot counts.

## Overrides

- <none>

## Plan compliance

Every planned phase and task is accounted for: Phases 1–4 are `verified` with
checkpoint and evidence commits, and all 11 tasks are implemented. Recorded
deviations (art-group modules and hub parity tables in Phase 1, Robot slot
layout and back-and-forth padding in Phase 2, Big & Small `items` preload in
Phase 3, deferred global art totals in Phase 4) are evidence-backed and
in-scope. FR-2 is defective per F1 and FR-8 partially incomplete per F2.

## Out of scope

- Repeat Machine's dealt `action` is not surfaced in `RepeatMachineScene`'s UI (palette/chips unchanged); FR-3/AC-3 require logic-level seeded dealing only, which is implemented and tested. Noted by the reviewer, not filed.
- Dated historical figures in `docs/perf-baseline.md` (prior tracks' chunk counts and the old 322 MiB cap in old sections) left as history, per that document's stated convention.

## Debt

- <none — strict mode: F1 and F2 are fixed in the review-fix round; no deferrals>

## Doc sync

`updated` — Pre-review §6 sync (`conductor/product.md`, `conductor/product-guidelines.md`, dated `conductor/tech-stack.md` note; commit `9352b907`) plus review-fix TDD snapshot corrections (F2/F3; `verification/phase-R1.md`, `phase-R2.md`). The fixes changed no behavior or contract beyond restoring FR-2 as specified.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 1 | 0 | 1 | 2 |
| 2 | PASS | 0 | 0 | 0 | 1 | 1 |
