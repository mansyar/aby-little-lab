# Review: Fix the Thinking hub board overlapping the theme chips

- **Track:** `20261211-thinking-hub-overlap-fix`
- **Type:** `bug`
- **Branch:** `fix/20261211-thinking-hub-overlap-fix`
- **Range:** `60ac491c..02018ac8`
- **Date:** `2026-12-11T15:13:00+11:00`
- **Verdict:** `PASS`

## Summary

Clean, minimal, in-spec fix. The shared `groupTilePosition` clamp derives the chip-band bottom from `CHIP_ROW_CENTER_Y + CHIP_HEIGHT / 2` (no magic 108), moving the 9-tile Thinking board from top y=70 (overlapping the chips) to y=108..736 while leaving counts 1–6 positions unchanged (their centred `startY` ≥ 178). Registry-derived regression coverage fails pre-fix at y=70 and passes post-fix. No Critical, High, Medium, or Low findings.

## Verification

Freshness reuse: `verification/integrated.md` passed all layers and no non-`conductor/` code changed since its commit (`02018ac8`), so the configured checks were reused rather than re-run.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` (contains `pnpm test:coverage`) | pass | 187 files / 3,961 tests passed |
| coverage | `pnpm test:coverage` (in `pnpm verify`) | pass | 96.53% statements |
| lint | `pnpm check` (in `pnpm verify`) | pass | Biome 434 files clean |
| typecheck | `pnpm typecheck` (in `pnpm verify`) | pass | app + e2e `tsc --noEmit` clean |
| build | `pnpm build` + validators (in `pnpm verify`) | pass | bundle, module-size, texture, PWA, docs validators pass |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T2 | `src/__tests__/game/hub/groupLayout.test.ts` (real-size + 1..6 sweep) | covered |
| FR-2 | P1.T2 | shared `groupTilePosition`; `gridShelf.ts` untouched via shared helper | covered |
| FR-3 | P1.T2 | retained exact-centre tests for counts 1–6; clamp is a no-op there | covered |
| FR-4 | P1.T1 | registry-derived sweep pinning 9; `verification/phase-1.md` pre-fix red at y=70 | covered |
| FR-5 | P1.T1, P1.T2 | `pnpm verify` exit 0 (`verification/integrated.md`) | covered |
| AC-1 | P1.T2 | new bounds sweep (top ≥ band bottom, bottom ≤ canvas) | covered |
| AC-2 | P1.T2 | sweep over real counts 2, 4, 5, 9 plus 1..6 | covered |
| AC-3 | P1.T2 | unchanged exact-centre expectations | covered |
| AC-4 | P1.T2 | `rerenderStickerShelf` shares `groupTilePosition`; verify green | covered |
| AC-5 | P1.T1, P1.T2 | `pnpm verify` + `validate-docs` 5/5 | covered |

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

Single-phase track. Phase 1 has Result, Checkpoint (`1731a7a5`), and Evidence (`verification/phase-1.md`); both tasks are implemented and verified. The code diff stays within the phase `Touches`; the README/TDD/perf-baseline counter syncs are the expected post-verify living-docs sync, not scope expansion. No deviations recorded and none found.

## Out of scope

A hypothetical future group of more than 9 tiles (4 rows, 844px) cannot fit the 660px below the chip band at the current tile size. The spec explicitly defers that design decision; the registry-derived test will flag it when a group grows. Correctly not handled in this track — not a finding.

## Debt

- <none>

## Doc sync

`updated` — living test counters synced 3,960 → 3,961 in `README.md`, `docs/TDD.md`, and `docs/perf-baseline.md` (commit `311bfc16`); no `product.md`/`tech-stack.md` statement becomes wrong, because the fix restores the documented chip behaviour.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS | 0 | 0 | 0 | 0 | 0 |
