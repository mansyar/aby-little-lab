# Integrated Verification — Make the test, e2e, and verification workflow fast and parallel-safe

- **Track:** `20261209-fast-parallel-safe-tests`
- **Phase:** integrated verification (all phases)
- **Date:** 2026-12-09
- **Branch:** `t3/fast-parallel-safe-tests`
- **Base commit:** `44af514c84fee9731f32ac54f785f0d5e8c6bbf5` (master)
- **Head commit:** `df5492e5` (before this file and the workflow.md doc sync)
- **Result:** `verified` (local); AC-5 partial on the track-PR CI run (see AC-5 row — parallel start and cache hit proven, ≤6 min wall not met due to the shard-1 outlier)

## Phase results

| Phase | Squash commit | Result |
| --- | --- | --- |
| 1 — Parallel-safe e2e server | `c01fffea` | verified |
| 2 — Unified verify and quick loop | `9372c501` | verified |
| 3 — CI parallelism, caches, and docs | `3c4696be` | verified |
| 4 — Mega-file test splits (stretch) | `402bdc46` | verified |

Per-phase evidence: `verification/phase-1.md` … `phase-4.md` (each with an
independent primary-verification section).

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| unit + coverage | `pnpm verify` (integrated rerun by the primary) | 0 | 180 files / 3,739 tests passed, exactly one coverage run; statements 96.83%, branches 89.68%, functions 95.96%, lines 98.01% (thresholds 90/85/88/95) |
| static | `pnpm check` and `pnpm typecheck` (inside `pnpm verify`) | 0 | Biome 415 files clean; `tsc --noEmit` (src + e2e) clean |
| build | `pnpm build` (inside `pnpm verify`) | 0 | Built in ~0.6 s; PWA precache generated |
| validators | bundle / module-size / textures / PWA / docs (inside `pnpm verify`) | 0 | Bundle PASS (shell 199.2/200 kB); module-size PASS (5 pre-existing warnings); textures PASS; PWA 16/16; docs 5/5 |
| e2e (Phase 1 gate) | `pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts` | 0 | 2 passed; two concurrent runs on distinct auto-assigned ports (59398/59397), both exit 0 (phase-1 evidence) |
| quick loop (Phase 2) | `pnpm verify:quick` on a scratch change | 0 | 21 of 172 files / 593 tests in 13.0 s; scratch reverted, not committed (phase-2 evidence) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 (FR-1) | Two concurrent managed e2e runs with `E2E_PORT` unset select distinct ports and both pass; invalid override fails loud; no silent reuse | Phase 1: concurrent runs on ports 59398 and 59397, both exit 0; `E2E_PORT=abc` exits 1 at config load; `reuseExistingServer: false` in managed mode, `vite preview --strictPort` | pass |
| AC-2 (FR-4) | The no-build command runs journeys against the existing dist without rebuilding | Phase 1: `pnpm test:e2e:run` exit 0, 2 passed, no build step in output; `test:e2e*` scripts remain build-always | pass |
| AC-3 (FR-2) | `pnpm verify` is green with exactly one unit-suite execution and every validator; CI Quality Gates runs coverage + module-size/textures | Phase 2 gate + integrated rerun above: one `RUN v5.1.1` coverage execution, all validators pass; ci.yml code tier runs `test:coverage` + module-size/textures (Phase 2) | pass |
| AC-4 (FR-3) | On a one-source-file change, `verify:quick` runs only related tests | Phase 2 scratch demo on `src/utils/dragJuice.ts`: 21 of 172 files / 593 tests in 13.0 s, exit 0; literal `vitest related --changed` was probed a no-op on Vitest 5.1.1 and replaced with an equivalent inline-node composition (recorded deviation) | pass |
| AC-5 (FR-5) | On the track PR's CI run, e2e jobs begin without waiting, a Playwright browser cache hit is visible, total wall time ≤ 6 min, required checks pass under existing names | PR #118 run 48288401828: attempt 1 (cold cache) all jobs started 11:08:53Z, wall 8m26s, all checks pass; attempt 2 (warm rerun, same head) all jobs started 11:21:57–58Z, wall 7m38s, all checks pass. Cache hit visible in attempt 2 logs: shard 1 `Cache hit for: Linux-playwright-shard-chromium-e11bc48b…` (restored 11:22:33Z, no browser download; deps install still ran), shard 2 hit likewise. Every job except shard 1 finished in ≤4m43s; shard 1 is an outlier in both attempts (8m18s cold incl. download, 7m32s warm) and alone determines the wall time — the ≤6 min bound is not met (vs ~9.5 min serialized baseline) | partial: parallel start ✓, cache hit ✓, checks ✓, ≤6 min wall ✗ (shard-1 outlier) |
| AC-6 (FR-7) | TDD, README, and workflow docs match the new commands and CI topology; `validate-docs.js` green | Phase 3: TDD script table/topology/testing chapters + README synced; integrated doc sync: `conductor/workflow.md` gate chain now `pnpm verify` with `verify:quick`/`test:e2e:run` in Daily Development and the Commands table; docs validator 5/5 in the integrated run | pass |
| AC-7 (FR-6) | After splits, total unit test count equals the recorded baseline, coverage unchanged in variance, targeted split-file runs faster | Phase 4: baselines recorded first (172 files / 3,739 tests; mega-files 3,781 and 2,489 lines); after: 180 files / 3,739 tests, coverage 96.83/89.68/95.96/98.01 vs baseline 96.82/89.64/95.96/98.01; SettingsPanel splits ~2.7× wall vs mega-file; storage splits startup-floor-bound (recorded honestly); title multisets and runtime sums (136/176) preserved | pass |
| AC-8 (NFR-1/2) | The lockfile diff adds no dependencies; coverage thresholds unchanged; no new skip/only/fixme; no roster cuts | Phase diffs touch no `pnpm-lock.yaml`; thresholds untouched (verified above); suite count 3,739 before and after; phase evidence records no skip/only additions | pass |

## Evidence

- Per-phase: `conductor/tracks/20261209-fast-parallel-safe-tests/verification/phase-1.md` … `phase-4.md`
- Raw run artifacts (gitignored worktree-local): `.conductor/evidence/` (phase 1 concurrent-run logs, phase 4 title inventories and verbatim checks)
- This file: `conductor/tracks/20261209-fast-parallel-safe-tests/verification/integrated.md`

## Deviations

- Phase 1: new `scripts/e2ePort.d.mts`; living-doc suite-count syncs (validator-prescribed).
- Phase 2: `verify:quick` inline-node composition instead of the literal `vitest related --changed origin/master` (probed no-op / forced full suite on Vitest 5.1.1; Windows cmd has no `$(...)` expansion).
- Phase 3: `src/__tests__/guard/toolchain.test.ts` allowlist extended by 3 entries for the new FR-5 actions; spec FR-5's `root`/`homepage`/`docker` classify outputs do not exist at base (only `tier`) and were correctly not invented.
- Phase 4: `SettingsPanel.support.ts` verbatim helper extraction (≥2 rule met by all six files); living-doc file counts 172 → 180 at validator-prescribed lines.

## Notes

- AC-5 evidence came from the track-PR CI run (48288401828, attempts 1–2): immediate parallel start and the browser cache hit are proven, all required checks pass under their existing names, but the ≤6 min wall bound is not met — shard 1 ran 8m18s (cold) / 7m32s (warm) while shard 2 ran 3m30s in both attempts, suggesting uneven shard load or a slow runner rather than serialization. Recorded honestly as partial for the merge decision; rebalancing the chromium shards is follow-up work outside this track's phases.
- `pnpm verify` wall time locally is ~90 s end-to-end (check + typecheck + one coverage run + build + five validators); the pre-track local chain ran the suite twice plus a separate coverage-less pass.
- The doc-sync edit to `conductor/workflow.md` lands with this file's commit; `node scripts/validate-docs.js` is re-run after it (see review.md for the post-sync gate record).
