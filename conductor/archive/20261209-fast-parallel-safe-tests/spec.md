# Make the test, e2e, and verification workflow fast and parallel-safe

## Goal

Make the test, e2e, and verification workflow fast and safe to run from several
parallel worktrees/projects at once: one unified verify gate locally and in CI,
a changed-tests quick loop for inner iteration, collision-proof local e2e
servers, and a parallelized, cache-assisted CI — without weakening any gate.

## Problem (measured baseline, 2026-12-09)

- The local phase gate runs the unit suite **twice**: `verify_phase` in
  `conductor/workflow.md` chains `pnpm test -- --run` and then
  `pnpm test:coverage`.
- CI is not the same gate as local: the Quality Gates job runs tests
  **without coverage** and skips the `validate-module-size` /
  `validate-textures` validators, so coverage is enforced only locally
  (`docs/TDD.md` calls `test:coverage` the "local gate").
- PR CI wall time is ~9.5 min (last six master runs: 8.5–9.6 min, all green):
  the e2e shard/matrix jobs wait on `needs: quality-gates`, every e2e job
  reinstalls Playwright browsers with no cache (Chromium installed three
  times per run), the Docker headers build uses no layer cache, and the
  classify-change block is copy-pasted into three jobs.
- Local e2e is unsafe under parallelism: the managed preview server uses a
  fixed port (4173) with `reuseExistingServer` enabled locally, so a second
  worktree silently tests **another worktree's build**. All six `test:e2e*`
  scripts also rebuild `dist` before every run.
- Targeted runs pay a mega-file tax: 171 unit test files, but
  `SettingsPanel.test.ts` (3,781 lines) and `storage.test.ts` (2,489 lines)
  dominate; a single-file run of `dragBoard.test.ts` took 9.1s.
- There is no quick loop: any check costs a full-suite run.

## Scope

In scope: FR-1 through FR-7 below (e2e port safety, unified verify, quick
loop, no-build e2e iteration, CI parallelism/caches, stretch mega-file
splits, docs sync).

Out of scope: new dependencies or task runners (no Turborepo/Nx), coverage
threshold or scope changes, test roster cuts, runner swaps (Vitest and
Playwright stay), the plain `pnpm test` watch loop, port behavior of the
single-run operator scripts (`validate-boot.js`, `measure-first-tap.mjs`
keep their default port), and any product-code changes (mega-file splits
move test code only).

## Functional Requirements

- **FR-1 Parallel-safe e2e server.** The managed Playwright preview server
  auto-selects a free port at startup; `E2E_PORT` overrides the choice and
  is validated. `reuseExistingServer` is always off in managed mode: an
  invalid or occupied port fails loud, never silently reuses a foreign
  server. External `E2E_BASE_URL` mode (no managed server) is unchanged.
- **FR-2 Unified verify.** `pnpm verify` runs check, typecheck, **one**
  coverage-instrumented unit run, build, and the
  bundle/module-size/textures/PWA/docs validators.
  `conductor/workflow.md` `verify_phase` becomes `pnpm verify`, and the CI
  Quality Gates job runs the same core (plus its existing boot and Docker
  headers steps), so coverage thresholds and all validators fail CI exactly
  as they fail locally.
- **FR-3 Quick loop.** `pnpm verify:quick` runs check, typecheck, and Vitest
  on tests changed/related since the merge-base with `origin/master`, for
  inner-loop iteration only. It requires a fetched `origin/master`
  (documented prerequisite). Phase gates and CI always run full verify.
- **FR-4 E2E iteration.** The `test:e2e*` scripts remain build-always; a
  documented no-build run command (`test:e2e:run`) executes the Chromium
  roster against an existing `dist` for post-build iteration.
- **FR-5 CI parallelism and caches.** The `e2e-shard` and `e2e-matrix` jobs
  no longer declare `needs: quality-gates` and start in parallel with the
  quality gate. The aggregate `e2e` job and the required check names
  (Quality Gates, Browser Journeys) are unchanged. E2e jobs cache
  Playwright browsers keyed by OS and Playwright version; the Docker
  headers build uses Buildx gha layer caching; the duplicated
  classify-change block is extracted into a composite action with identical
  behavior.
- **FR-6 Mega-file splits (stretch).** Split `SettingsPanel.test.ts` and
  `storage.test.ts` by subject with assertion-identical moves, after
  FR-1–FR-5 are verified. Shared helpers are extracted verbatim only when
  at least two split files need them.
- **FR-7 Docs sync.** `conductor/workflow.md`, `docs/TDD.md`, and
  `README.md` test/CI sections describe the new commands, the unified
  gate, the quick-loop prerequisite, and the unserialized CI topology.

## Non-Functional Requirements

- **NFR-1 No new dependencies.** `package.json` / `pnpm-lock.yaml` diffs are
  limited to scripts; `vite.config.ts` coverage thresholds are untouched.
- **NFR-2 No gate weakening.** No test roster cuts, no new
  `.skip`/`.only`/`fixme`, thresholds unchanged, required CI check names
  unchanged, e2e matrix-evidence rules unchanged.
- **NFR-3 Behavior identity.** Splits and refactors are moves only: total
  test count and coverage are preserved (recorded before/after).
- **NFR-4 Evidence over assertion.** Every speed claim is backed by
  recorded before/after timings in the track verification files.

## Acceptance Criteria

- **AC-1 (FR-1):** Two concurrent managed e2e runs with `E2E_PORT` unset
  auto-select distinct free ports and both pass a targeted journey;
  `E2E_PORT` override is honored; an occupied/invalid port fails loud
  without testing a foreign server.
- **AC-2 (FR-4):** The no-build command runs journeys against the existing
  `dist` with no build step (evidence: no rebuild in output), while
  `test:e2e*` scripts still build first.
- **AC-3 (FR-2):** `pnpm verify` is green with exactly one unit-suite
  execution; `verify_phase` is `pnpm verify`; the CI quality job runs the
  coverage run plus module-size/textures validators.
- **AC-4 (FR-3):** On a one-source-file change, `verify:quick` runs only
  related tests (recorded file count/time far below the full suite) and
  passes.
- **AC-5 (FR-5):** On the track PR's CI run, e2e jobs begin without waiting
  for Quality Gates (job timing evidence), a Playwright browser cache hit
  is visible in e2e logs, and total wall time is ≤ 6 min (baseline ~9.5
  min) with all required checks passing under their existing names.
- **AC-6 (FR-7):** TDD, README, and workflow docs match the new commands
  and topology; `node scripts/validate-docs.js` is green; no stale
  "local gate" or "after Quality Gates" claims remain.
- **AC-7 (FR-6):** After splits, total unit test count equals the recorded
  baseline and coverage is unchanged within recorded run variance; a
  targeted split-file run is faster than the mega-file baseline (recorded
  times). If the stretch phase is descoped, `review.md` records the
  override explicitly.
- **AC-8 (NFR-1/2):** The lockfile diff adds no dependencies; coverage
  thresholds are unchanged; no new `.skip`/`.only`/`fixme` exists in test
  sources; the e2e roster spec count is unchanged (25).

## Edge Cases and Risks

- Two concurrent port resolvers can race to the same free port; the loser
  must fail loud at bind time (`--strictPort`), never fall back to reuse.
- `vitest --changed` needs git history and a fetched `origin/master`;
  a missing ref must produce a clear error (documented), and the quick
  loop is never a phase gate.
- Un-serialized CI spends browser minutes when the quality gate fails
  early — accepted tradeoff; merging stays blocked by required checks.
- The browser cache key must include OS and Playwright version, and
  system-deps installation still runs on a cache hit.
- Coverage in CI could in principle flake near thresholds; current
  margins are wide (98.19% lines vs 95% threshold at last recording) and
  thresholds stay unchanged either way.
- Mega-file splits risk helper/import drift; moves only, guarded by the
  count/coverage equality checks.

## Dependencies

None blocking. FR-3 requires a fetched `origin/master` at run time
(developer-side prerequisite, documented in FR-7).

## References

- `conductor/workflow.md` — current `verify_phase` chain
- `package.json` — test/e2e scripts
- `playwright.config.ts` — `PREVIEW_URL`, `webServer` block
- `vite.config.ts` — Vitest pool and coverage thresholds
- `.github/workflows/ci.yml` — `quality-gates`, `e2e-shard`, `e2e-matrix`,
  aggregate `e2e` jobs and the classify-change blocks
- `docs/TDD.md` — testing chapter and script table
- `README.md` — Development and CI sections
- `scripts/validate-*.js` — validator chain composed by FR-2
