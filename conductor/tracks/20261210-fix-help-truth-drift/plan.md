# Fix parent Help truth drift and derive counts from the registry — Implementation Plan

> **Branch:** `fix/20261210-fix-help-truth-drift`
> **Base:** `master` @ `9f3f841f1da7d78941963349cb1ab77994b5aca5`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Derive Help truth and correct product.md

- **Goal:** The progress Help topic renders counts/wording derived from the
  registry and mastery constants (red-to-green regression test), and
  `product.md` no longer claims a 24-game suite/report.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, NFR-1, AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
- **Touches:** `src/components/settings/helpContent.ts`, `src/__tests__/components/settings/helpContent.test.ts`, `conductor/product.md`
- **Verification:** `pnpm exec vitest run src/__tests__/components/settings/helpContent.test.ts && pnpm typecheck && node scripts/validate-docs.js`
- **Status:** verified

- [x] **P1.T1: Derive the progress-adaptive Help copy** — covers: FR-1, FR-2, FR-3
  - [x] **P1.T1.1: Compute counts from `GAME_REGISTRY` minus the declared fixed-design set (`robot-path`, `fix-it-machine`); remove count literals from the topic**
  - [x] **P1.T1.2: Build tier wording from the mastery tier constants/phrases; intro names the 3-win star and the tiers**
- [x] **P1.T2: Rewrite the pinning test to derive expectations independently** — covers: FR-4
  - [x] **P1.T2.1: Replace stale literal assertions with registry/constant-derived expectations; confirm red against pre-fix copy, green after P1.T1**
- [x] **P1.T3: Correct stale facts in product.md** — covers: FR-5
  - [x] **P1.T3.1: Fix the suite-size claim (line 11) and report description (line 59) against code constants; grep-clean for stale 24-game claims**

- [x] **Verification:** `pnpm exec vitest run src/__tests__/components/settings/helpContent.test.ts && pnpm typecheck && node scripts/validate-docs.js`

### Notes

- **2026-12-10 — Phase 1 accepted.** Implementation commit `95534cc87b254fa680ef4288f406be704932cb4f` (`fix(help): derive Help truth and correct product.md suite claims`); primary verification passed on the exact accepted tree (targeted tests 11/11, typecheck, validate-docs 5/0, `pnpm check`; subagent full gate `pnpm verify` green on the same tree). Evidence: `conductor/tracks/20261210-fix-help-truth-drift/verification/phase-1.md`. Deviation recorded: `product.md` §3.1 heading updated to Twenty-Five but the table still lists 24 rows (no Repeat Machine row) — out of scope for this phase.
