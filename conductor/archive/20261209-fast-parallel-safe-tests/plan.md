# Make the test, e2e, and verification workflow fast and parallel-safe — Implementation Plan

> **Branch:** `t3/fast-parallel-safe-tests`
> **Base:** `master` @ `44af514c84fee9731f32ac54f785f0d5e8c6bbf5`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.
>
> Phase gates run the workflow `verify_phase` (the current chain until Phase 2
> lands `pnpm verify`, then `pnpm verify`) in addition to each phase's
> verification command below.

## Phase 1: Parallel-safe e2e server

- **Goal:** The managed e2e preview server never collides with, or silently reuses, another worktree's server, and post-build journey iteration needs no rebuild.
- **Depends on:** none
- **Covers:** FR-1, FR-4, AC-1, AC-2
- **Touches:** `playwright.config.ts`, `package.json`, `scripts/e2ePort.mjs` (new), `src/__tests__/utils/e2ePort.test.ts` (new)
- **Verification:** `pnpm check && pnpm typecheck && pnpm exec vitest run src/__tests__/utils/e2ePort.test.ts && pnpm build && pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts && node scripts/validate-docs.js`
- **Status:** verified

- [x] **P1.T1: Spike the port resolver and add failing tests** — covers: FR-1
  - [x] **P1.T1.1: Decide the probe mechanism (config-time async probe vs runner script) and place the resolver where it is unit-testable with `node:net` only; record the choice in phase evidence**
  - [x] **P1.T1.2: Cover `E2E_PORT` override (valid honored, invalid fails loud) and free-port selection when unset**
  - [x] **P1.T1.3: Cover managed-mode semantics: `reuseExistingServer` always false; external `E2E_BASE_URL` mode keeps no managed server**
- [x] **P1.T2: Implement auto-port managed server** — covers: FR-1, AC-1
  - [x] **P1.T2.1: Wire the resolver into `playwright.config.ts` (webServer command port and base URL follow the resolved port)**
  - [x] **P1.T2.2: Fail loud on invalid override or bind race; no fallback to reuse or to the default port**
  - [x] **P1.T2.3: **Proof:** two concurrent targeted runs with `E2E_PORT` unset select distinct ports and both pass; record ports/output in phase evidence**
- [x] **P1.T3: Add the no-build iteration command** — covers: FR-4, AC-2
  - [x] **P1.T3.1: Add `test:e2e:run` (Chromium roster, no build) beside the build-always `test:e2e*` scripts**

## Phase 2: Unified verify and quick loop

- **Goal:** One `pnpm verify` gate runs the suite once with coverage and every validator, locally and in CI; `pnpm verify:quick` gives a changed-tests inner loop.
- **Depends on:** none
- **Covers:** FR-2, FR-3, AC-3, AC-4, AC-8
- **Touches:** `package.json`, `conductor/workflow.md`, `.github/workflows/ci.yml`
- **Verification:** `node scripts/validate-docs.js && pnpm verify`
- **Status:** verified

- [x] **P2.T1: Add `verify` and `verify:quick` scripts** — covers: FR-2, FR-3
  - [x] **P2.T1.1: `verify` = check + typecheck + one coverage run + build + validate-bundle/module-size/textures/pwa/docs**
  - [x] **P2.T1.2: `verify:quick` = check + typecheck + Vitest changed/related since merge-base with `origin/master`**
  - [x] **P2.T1.3: **Evidence:** time `pnpm verify` (one suite execution in output); demonstrate quick loop on a one-file scratch change (related-only file count, then revert the scratch change)**
- [x] **P2.T2: Point the gates at the scripts** — covers: FR-2, AC-3
  - [x] **P2.T2.1: Set `verify_phase` in `conductor/workflow.md` to `pnpm verify`**
  - [x] **P2.T2.2: CI Quality Gates code tier runs the coverage run plus `validate-module-size` and `validate-textures`; boot and Docker headers steps unchanged**

## Phase 3: CI parallelism, caches, and docs

- **Goal:** E2e jobs start immediately in parallel, browser/Docker installs are cached, classify logic lives in one composite action, and docs describe the new topology.
- **Depends on:** Phase 2
- **Covers:** FR-5, FR-7, AC-5, AC-6, AC-8
- **Touches:** `.github/workflows/ci.yml`, `.github/actions/classify-change/action.yml` (new), `docs/TDD.md`, `README.md`
- **Verification:** `pnpm verify && node scripts/validate-docs.js`
- **Status:** verified

- [x] **P3.T1: Un-serialize e2e jobs and add caches** — covers: FR-5, AC-5
  - [x] **P3.T1.1: Remove `needs: quality-gates` from `e2e-shard` and `e2e-matrix`; aggregate `e2e` job and required check names unchanged**
  - [x] **P3.T1.2: Cache Playwright browsers (key: OS + Playwright version from the lockfile) in e2e jobs; system-deps install still runs on a hit**
  - [x] **P3.T1.3: Add Buildx gha layer cache (`cache-from`/`cache-to`) to the Docker headers build**
- [x] **P3.T2: Extract the classify-change composite action** — covers: FR-5
  - [x] **P3.T2.1: Create `.github/actions/classify-change/action.yml` preserving outputs and logic exactly**
  - [x] **P3.T2.2: Replace the three duplicated classify blocks with the action**
- [x] **P3.T3: Sync docs** — covers: FR-7, AC-6
  - [x] **P3.T3.1: `docs/TDD.md`: script table (verify, verify:quick, test:e2e:run, coverage enforced in CI), CI/topology and testing-chapter text**
  - [x] **P3.T3.2: `README.md`: test commands and CI paragraph match the new topology**

## Phase 4: Mega-file test splits (stretch)

- **Goal:** The two largest test files are split by subject with identical assertions, cutting targeted-run latency and parallel-track merge conflicts.
- **Depends on:** Phase 2
- **Covers:** FR-6, AC-7, AC-8
- **Touches:** `src/__tests__/components/SettingsPanel.test.ts`, `src/__tests__/utils/storage.test.ts`, new sibling split files beside them
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P4.T1: Record baselines** — covers: AC-7
  - [x] Record total test count, coverage summary, and targeted run times for both mega-files before splitting
- [x] **P4.T2: Split `SettingsPanel.test.ts` by subject** — covers: FR-6
  - [x] Moves only; extract a shared helper file verbatim only where ≥2 split files need it
- [x] **P4.T3: Split `storage.test.ts` by subject** — covers: FR-6
  - [x] Moves only; same helper rule as P4.T2
- [x] **P4.T4: Re-measure and compare** — covers: AC-7, AC-8
  - [x] Test count equal, coverage unchanged in variance, targeted split-file runs faster; record all numbers in phase evidence
