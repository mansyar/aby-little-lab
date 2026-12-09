# Phase 3 verification — Tap-only browser journeys and docs

- **Result:** verified (orchestrator re-ran the full Phase 3 chain independently)
- **Checkpoint:** `cdc058af` test(e2e): add tap-only journeys and sync tap-alternative docs
- **Files:** `e2e/journeys/tap-to-place.spec.ts` (new), `e2e/fixtures/trace.ts`, `docs/PRD.md`, `docs/TDD.md`, `README.md`, `docs/perf-baseline.md`

## Evidence
- P3.T1: Shape Sorter round completed by taps alone (press/release, zero pointer travel; re-reads geometry after each placement). P3.T2: Animal Trace all three pairs completed by tapping the next ring alone (`tapCurrentPathByRings()` asserts the remaining tail strictly shrinks each tap). No `src/` change needed — the existing e2e bridge publishes piece/slot centres and the remaining waypoint tail.
- P3.T3: PRD mechanic lines + §5.2 "Tap instead of drag" paragraph; TDD §7.1/§9.3/§10.5 updated; derived test counts corrected 3,674 → 3,717 (TDD ×2, README ×1, perf-baseline ×5; README/perf-baseline are validator-required deviations outside the plan Touches, accepted by orchestrator); TDD Chromium roster corrected to verified 41 cases / 24 specs.

## Verification (orchestrator)
`pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js && pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts e2e/journeys/animal-trace.spec.ts e2e/journeys/shape-sorter.spec.ts e2e/journeys/story-order.spec.ts` — EXIT=0: biome clean (405 files), typecheck clean, 171 files / 3,717 tests pass, coverage 96.83/89.68/95.96/98.01 (gates 90/85/88/95), build OK, bundle PASS (shell 199.2/200 kB), module-size PASS (5 warnings, none failing), textures PASS, PWA PASS 16/16, docs PASS 5/5, Playwright 5/5 (tap-to-place 2, animal-trace 1, shape-sorter 1, story-order 1).
