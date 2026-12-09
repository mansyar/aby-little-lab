# Phase 3 Verification — Browser journey proof

**Track:** 20261209-progress-interpretation
**Phase:** 3
**Branch:** feat/20261209-progress-interpretation
**Date:** 2026-12-09

## Task checklist

- [x] **P3.T1.1: Expect four Overview lines with existing statements, page count, and paging unchanged** — the seeded journey now expects exactly four page-0 lines, keeps every pre-guidance first-three-statement assertion, still asserts page count 7, and still pages forward (page 1 lines empty) and back to identical page-0 lines.
- [x] **P3.T1.2: Assert seeded Shape Sorter low-accuracy guidance and neutral wording** — asserts `lines[3]` is the exact seeded low-accuracy line (5 correct / 14 answers = 36%) and does not match `/avoided|weak|behind|failing/i`.
- [x] **P3.T2: Add the low-evidence journey** — seeds every one of the 25 registry games settled at 1 play / 1 win / 9 correct / 1 wrong played today (so no game qualifies as low-accuracy, rarely finished, stale, or untried), then asserts page count 7, four lines, the exact fallback as `lines[3]`, and that it names no game (`not.toMatch(/together next/)`).

## Exact strings asserted

- Seeded guidance (`lines[3]`): `Try Shape Sorter together next · answers there have been trickier so far (36% correct from 14 answers)`
- Low-evidence fallback (`lines[3]`): `Keep exploring together — not enough play yet to suggest a focus game.`

## Commits

- `cc1faba6` test(e2e): assert seeded Shape Sorter guidance on Overview
- `6de6ea5f` test(e2e): add low-evidence fallback journey (also carries the `pnpm format` alignment of the two long test-title lines in the same file)

## Commands run

Primary gate, run exactly as written in the brief from the repository root:

```
pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js && pnpm exec playwright test e2e/journeys/insights.spec.ts --project=chromium
```

Result: **exit 0**. Highlights from the output:

- `pnpm check`: biome clean (397 files).
- `pnpm typecheck`: pass (app + e2e projects).
- `pnpm test -- --run`: 167 files, 3621 tests passed.
- `pnpm test:coverage`: 167 files, 3621 tests passed; statements 96.93%, branches 90.13%, functions 96.26%, lines 98.09%.
- `pnpm build`: pass.
- `validate-bundle.js`: pass. `validate-module-size.js`: pass (3 pre-existing >400-line warnings). `validate-textures.js`: pass. `validate-pwa.js`: 16 passed, 0 failed. `validate-docs.js`: 5 passed, 0 failed.
- Playwright: **2 passed** — "a parent reads the insight statements and guidance on the first Progress page" (11.4s) and "a parent on a settled profile reads the neutral fallback naming no game" (9.8s), chromium project.

Iteration commands before the gate:

- `pnpm check` (first run): exit 1 — formatter wanted the two long test-title lines and one long `new Date(...)` line in `e2e/journeys/insights.spec.ts` wrapped. No lint findings.
- `pnpm format`: exit 0 — formatted 397 files, fixed 1 file (the insights spec only).

## Deviations

None. Only `e2e/journeys/insights.spec.ts` was touched (plus this evidence file). No shared e2e helper changed, and `validate-docs` passed unchanged, so no documented-counts deviation was needed.

## Primary verification

- Primary inspected the `e2e/journeys/insights.spec.ts` diff against spec FR-4/FR-5/FR-7 and AC-10: seeded journey expects four page-0 lines with the exact Shape Sorter low-accuracy line, page count 7 and paging unchanged; the settled-profile journey seeds all 25 games above every threshold and asserts the exact fallback naming no game.
- Primary independently re-ran `pnpm exec playwright test e2e/journeys/insights.spec.ts --project=chromium`: **2 passed** (11.8s + 9.8s).
- Guard script run after this section was appended; see run file for the recorded result.
