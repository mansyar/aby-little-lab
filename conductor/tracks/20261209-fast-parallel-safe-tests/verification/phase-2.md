# Phase 2 Verification — Unified verify and quick loop

- **Track:** 20261209-fast-parallel-safe-tests — Make the test, e2e, and verification workflow fast and parallel-safe
- **Phase:** 2 — Unified verify and quick loop
- **Date:** 2026-12-09
- **Branch:** `t3/fast-parallel-safe-tests`
- **Base commit:** `859c3955` (phase base)
- **Head (implementation):** `ed59fc06` (P2.T1 scripts), `a517edb0` (P2.T2 gates) — this evidence file is committed on top as a separate docs commit
- **Result:** verified

## What changed

- `package.json` — added `verify` (check + typecheck + **one** `test:coverage` run + build + bundle/module-size/textures/PWA/docs validators) and `verify:quick` (check + typecheck + related-unit-tests for source files changed since the merge-base with `origin/master`; see Deviations for the implementation form and fallback behavior). E2E scripts untouched (Phase 1).
- `conductor/workflow.md` — `verify_phase` is now exactly `pnpm verify` (the old chain ran the unit suite twice: `test -- --run` then `test:coverage`). Only that value changed, per brief.
- `.github/workflows/ci.yml` — Quality Gates code tier: Tests step now runs `pnpm test:coverage`; new Module-size and Textures validation steps (code tier) after Bundle validation, mirroring the `verify` order. Boot-time validation and the Docker Security-headers step are byte-identical; all e2e jobs untouched (Phase 3 owns those).

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Gate (phase verification) | `node scripts/validate-docs.js && pnpm verify` | 0 | Docs 5/5. `pnpm verify`: biome check 406 files clean; typecheck clean; **exactly one** `RUN v5.1.1` header — single coverage execution, 172 files / 3,739 tests passed (37.50 s test duration); coverage All files: statements 96.83%, branches 89.68%, functions 95.96%, lines 98.01% (thresholds pass); build OK (68 precache entries); bundle PASS (phaser chunk present, shell 199.2 kB ≤ 200 kB); module-size PASS with 5 pre-existing >400-line warnings (SettingsPanel 581, dragBoardEngine 591, e2eBridgeTypes 491, HubScene 490, RepeatMachineScene 463); textures PASS; PWA 16/16; docs 5/5. **Wall-clock 95.9 s** for the combined command (validate-docs itself ~1 s, so `pnpm verify` ≈ 95 s), measured with a PowerShell stopwatch. |
| Inner loop (probe) | `pnpm verify:quick` (branch state, no scratch) | 0 | check + typecheck pass; merge-base `44af514c` (`origin/master`); 3 changed files (`scripts/e2ePort.d.mts`, `scripts/e2ePort.mjs`, `src/__tests__/utils/e2ePort.test.ts`) → related **3 of 172** test files, 33 tests passed, 6.9 s wall. |
| Inner loop (P2.T1.3 demo) | scratch comment appended to `src/utils/dragJuice.ts`, then `pnpm verify:quick` | 0 | 4 changed files since merge-base (3 branch + 1 scratch) → related **21 of 172** test files, 593 tests passed, 13.0 s wall (vs full suite 172 files / 3,739 tests / ~95 s). Scratch change then fully reverted via edit; `git diff -- src/utils/dragJuice.ts` empty and `git status` showed only the 3 touched files. Not committed. |
| CI shape | `python -c "import yaml; ..."` over `.github/workflows/ci.yml` quality-gates steps | 0 | YAML parses. Step order: Checkout, Classify, Setup pnpm, Setup Node, Install, Document validation, Lint & format, Typecheck, **Tests with coverage**, Production build, Bundle validation, **Module-size validation**, **Textures validation**, PWA validation, Boot-time validation, Security headers. |
| Design probes (evidence for deviation) | `vitest related --run --coverage.enabled=false --changed origin/master`; `vitest run --coverage.enabled=false --changed origin/master`; `vitest related --run package.json`; temporary pnpm script using `$(git rev-parse ...)` | 0 | `related --changed` → “No changed files found”, 0 tests (no-op). `run --changed origin/master` → full suite 172/3,739 because Vitest 5.1.1 default `forceRerunTriggers` (`**/package.json`, `**/{vitest,vite}.config.*`) matches the committed `package.json` in this branch's diff. `related package.json` likewise full suite. `$(...)` substitution in a pnpm script is echoed literally under the Windows cmd script-shell (pnpm `script-shell` unset, no `sh` on PATH here), so a Unix-substitution composition would be broken on the primary dev machine. All probes were transient; final diff contains none of them. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-2 | One `pnpm verify` gate: check, typecheck, one coverage run, build, bundle/module-size/textures/PWA/docs validators; CI Quality Gates runs the same core plus existing boot + Docker steps | Gate command above (exit 0, single `RUN`, all validators in-chain); `verify` script composition is exactly that chain with a single `test:coverage`; CI step list above (coverage + module-size + textures added; boot/Docker unchanged) | pass |
| FR-3 | `pnpm verify:quick`: check + typecheck + Vitest on tests changed/related since merge-base with `origin/master`; never a phase gate or CI | Both `verify:quick` runs above print the merge-base and run `vitest related --run --coverage.enabled=false --passWithNoTests` over the changed source files; `verify_phase` and CI do not reference `verify:quick` | pass |
| AC-3 | `pnpm verify` green with exactly one unit-suite execution; `verify_phase` is `pnpm verify`; CI quality job runs coverage plus module-size/textures validators | Gate run: one `RUN` header, 172/3,739 passed. `conductor/workflow.md`: `verify_phase: "pnpm verify"`. CI: `Tests with coverage` (`pnpm test:coverage`) + Module-size + Textures steps (code tier) | pass |
| AC-4 | On a one-source-file change, `verify:quick` runs only related tests far below the full suite and passes | Scratch demo: `src/utils/dragJuice.ts` one-line comment → 21 of 172 files, 593 tests, 13.0 s, exit 0 (full suite: 172 files / 3,739 tests / ~95 s). Scratch reverted completely, not committed | pass |
| AC-8 | No script step runs the unit suite twice; lockfile gains no dependencies; coverage thresholds unchanged; no new `.skip`/`.only`/`fixme`; e2e roster spec count unchanged | `verify` contains exactly one test step (`test:coverage`); diff touches only `package.json` scripts, `conductor/workflow.md` `verify_phase`, and `.github/workflows/ci.yml` — no lockfile, no `vite.config.ts` thresholds, no test files, no e2e specs changed | pass |

## Evidence paths

- This file: `conductor/tracks/20261209-fast-parallel-safe-tests/verification/phase-2.md`
- Implementation commits: `ed59fc06` (scripts), `a517edb0` (gates)
- No raw logs stored; command summaries above carry the key lines (single `RUN` header, counts, timings, validator verdicts).

## Deviations

- **`package.json` (`verify:quick` form).** The brief's parenthetical form — `vitest related --run --coverage.enabled=false --changed origin/master` — was tested and is a no-op in Vitest 5.1.1 (0 tests run), and `vitest run --changed origin/master` forces the full suite on this branch via the default `forceRerunTriggers` matching `package.json`. A Unix `$(git diff ...)` substitution composition is also broken under pnpm's Windows cmd script-shell (probed: echoed literally). Chosen implementation, still a `package.json` `&&` composition with no new files: an inline `node --input-type=module -e` step computes `git merge-base HEAD origin/master`, takes `git diff --name-only <merge-base>` plus untracked files (`git ls-files --others --exclude-standard`), filters to `src/`/`scripts/`/`e2e/` (trigger files such as `package.json`/`vite.config.*` are excluded so the quick loop stays related-only; a config-only change therefore runs no unit tests in the quick loop — acceptable because `verify:quick` is a non-gate inner loop and the phase gate always runs the full coverage suite), then spawns `vitest related --run --coverage.enabled=false --passWithNoTests` over that file list. Fallback behavior (recorded per brief): if `origin/master` is unavailable the merge-base lookup fails and the script prints a message and uses working-tree changes vs `HEAD`; if the merge-base equals `HEAD` the same diff naturally reduces to working-tree changes; if the filtered set is empty it prints a clear no-op message and exits 0 after check+typecheck. The inline code contains no `$`, backticks, inner double quotes, or `!`, so it parses under cmd, PowerShell, and sh.

## Notes

- `conductor/workflow.md` prose elsewhere (e.g. the “Before Committing” long chain) still describes the old gate; per brief this phase changes only the `verify_phase` value. Doc-prose sync belongs to the integrated-verification doc pass.
- CI Tests step renamed “Tests” → “Tests with coverage” for clarity; the run command is `pnpm test:coverage` (already non-watch via `vitest run`, so the old `CI=true` prefix is unnecessary).
- Module-size validator reports 5 pre-existing >400-line warnings (fail threshold >600 unaffected); unchanged by this phase.
- YAML validity of `ci.yml` checked by parsing (step list above); no CI run was performed locally (no Docker/GitHub run in this phase's scope).

## Primary verification (orchestrator)

- Orchestrator independently re-ran the exact phase verification chain:
  `node scripts/validate-docs.js && pnpm verify` — EXIT=0 (docs 5/5;
  Biome clean; typecheck clean; exactly one `RUN` coverage execution,
  172 files / 3,739 tests pass, coverage 96.83/89.68/95.96/98.01 vs gates
  90/85/88/95; build OK; bundle/module-size/textures/PWA/docs validators
  all pass). Diff inspected: only `package.json` scripts,
  `conductor/workflow.md` `verify_phase`, and the CI code tier changed.
- `phase_guard.py` reported `ok:false` solely because its generic
  forbidden-state list includes `conductor/workflow.md`; the plan's
  Phase 2 Touches explicitly lists that file for P2.T2.1 (`verify_phase`),
  so the change is plan-sanctioned, not a violation — proceeded with this
  rationale recorded. Squash guard `can_squash:true`.
- Accepted; the `verify:quick` inline-node deviation is accepted as
  documented (literal Vitest forms probed broken on this host; the
  implemented form is the FR-3 semantics: related tests since merge-base
  with `origin/master`, check+typecheck first, non-gate). Squashed by the
  orchestrator into `feat(fast-parallel-safe-tests): Unified verify and
  quick loop` on top of base `859c3955`. Phase 3 may now proceed.
