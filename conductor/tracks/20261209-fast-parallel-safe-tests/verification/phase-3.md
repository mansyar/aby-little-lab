# Phase 3 Verification — CI parallelism, caches, and docs

- Track: 20261209-fast-parallel-safe-tests — Make the test, e2e, and verification workflow fast and parallel-safe
- Phase: 3 — CI parallelism, caches, and docs
- Date: 2026-12-09
- Branch: `t3/fast-parallel-safe-tests`
- Base commit: `531bb562`
- Head commit: `f0e01011` (docs task commit; this evidence file is committed immediately after, so it is not its own head)

## Result

verified (local gate green; the track-PR CI run still has to prove AC-5's wall-time/cache-hit evidence — see Notes)

## What changed

- P3.T1 (`cf016e1c`): removed `needs: quality-gates` from `e2e-shard` and `e2e-matrix` so both start in parallel with Quality Gates; the aggregate `e2e` rollup, its `needs`, and the required check names are unchanged. Added `actions/cache@v4` browser caches to both e2e jobs (browser binaries only; `playwright install-deps` still runs unconditionally on the code tier). Added `docker/setup-buildx-action@v3` and Buildx gha layer caching (`--cache-from type=gha --cache-to type=gha,mode=max --load`) to the Docker headers build, keeping the docker-missing error guard and `validate-headers.js` against the locally loaded image.
- P3.T2 (`7c3d59e2`): extracted the duplicated classify script into `.github/actions/classify-change/action.yml` (`using: composite`, `shell: bash`, one `tier` output mapped from the inner step) and replaced all three call sites with identical `uses: ./.github/actions/classify-change` steps keeping `id: changes`, so every `steps.changes.outputs.tier` reference is unchanged.
- P3.T3 (`f0e01011`): synced `docs/TDD.md` (script table gains `verify`, `verify:quick`, `test:e2e:run` and the CI-enforced coverage note; §10.5 and §11.4 describe the parallel topology, caches, composite classifier, the coverage run and the module-size/textures steps; layout tree lists the new action) and `README.md` (verify/verify:quick/test:e2e:run commands, coverage paragraph, CI paragraphs). Suite counts (172 files / 3,739 tests) were not changed.

## Job graph (needs edges)

Before (`531bb562`):

| Job | needs |
| --- | --- |
| quality-gates | — |
| e2e-shard | quality-gates |
| e2e-matrix | quality-gates |
| e2e (rollup, `if: always()`) | [quality-gates, e2e-shard, e2e-matrix] |
| deploy | quality-gates |

After (`f0e01011`):

| Job | needs |
| --- | --- |
| quality-gates | — |
| e2e-shard | — (starts immediately, in parallel) |
| e2e-matrix | — (starts immediately, in parallel) |
| e2e (rollup, `if: always()`) | [quality-gates, e2e-shard, e2e-matrix] (unchanged) |
| deploy | quality-gates (unchanged) |

## Cache keys chosen

| Job | Action | Key | Restore keys |
| --- | --- | --- | --- |
| e2e-shard | `actions/cache@v4`, path `~/.cache/ms-playwright` | `${{ runner.os }}-playwright-shard-chromium-${{ hashFiles('pnpm-lock.yaml') }}` | `${{ runner.os }}-playwright-shard-chromium-` |
| e2e-matrix | `actions/cache@v4`, path `~/.cache/ms-playwright` | `${{ runner.os }}-playwright-matrix-${{ matrix.browser }}-${{ hashFiles('pnpm-lock.yaml') }}` | `${{ runner.os }}-playwright-matrix-${{ matrix.browser }}-` |
| quality-gates (Docker) | Buildx gha cache | `type=gha` (keyed by the Dockerfile/build context by Buildx) | `--cache-from type=gha --cache-to type=gha,mode=max` |

The lockfile hash makes a Playwright version bump invalidate; the shard/matrix segments and the per-browser matrix segment keep the entries apart so they do not evict each other. Cache-miss installs run `playwright install <browser>` without `--with-deps`; `playwright install-deps <browser>` runs on every code-tier run regardless of hit or miss, per FR-5.

## Classify equivalence evidence

Parsed `.github/workflows/ci.yml` at base `531bb562` and the new `.github/actions/classify-change/action.yml` with PyYAML and compared the `run:` script bodies verbatim:

- Base call sites with `id: changes`: quality-gates, e2e-shard, e2e-matrix (3). All three scripts are identical to each other.
- The action's inner script is byte-identical to each of the three originals: `quality-gates == True`, `e2e-shard == True`, `e2e-matrix == True`; sha256 prefix `4fc013c15f3c4252` for both original and extracted script; 19 lines; normalized unified diff is empty.
- The script keeps `${{ github.event.pull_request.base.sha }}` and the `$GITHUB_OUTPUT` `emit()` writes; GitHub context interpolation works inside composite `run:` steps, and the composite maps the inner step's output to the action's `tier` output (`value: ${{ steps.classify.outputs.tier }}`).
- Note: at the base commit the classifier publish­es only the `tier` output; there are no `root`/`homepage`/`docker` outputs in the workflow, so none were invented — the action preserves exactly the output that exists.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| unit (guard, after P3.T1) | `pnpm exec vitest run src/__tests__/guard/toolchain.test.ts` | 0 | 8 passed — new cache/buildx actions inside the reviewed set |
| unit (guard, after P3.T2) | `pnpm exec vitest run src/__tests__/guard/toolchain.test.ts` | 0 | 8 passed — local classify action allowed; three identical call sites |
| YAML parse | `python` + PyYAML on `.github/workflows/ci.yml` and `.github/actions/classify-change/action.yml` | 0 | Both parse; jobs/needs graph and cache keys as tabulated above |
| equivalence | `python` + PyYAML comparing base `531bb562` classify scripts to the action script | 0 | Byte-identical (see above) |
| docs stale-claim sweep | grep for `after Quality Gates`, `CI=true pnpm test`, `local gate`, stale e2e `needs` in `docs/TDD.md`/`README.md` | 0 | No stale claims remain in touched docs; only the Deploy `needs: quality-gates` row remains (correct); 172 files / 3,739 tests unchanged |
| phase gate | `pnpm verify && node scripts/validate-docs.js` | 0 | check (406 files) + typecheck + one coverage run (172 files, 3,739 tests passed; statements 96.82%, branches 89.64%, functions 95.96%, lines 98.01%) + build + bundle/module-size/textures/PWA/docs validators all pass; `validate-docs.js` green again after the gate |
| diff scope | `git diff --stat 531bb562..HEAD` | 0 | 5 files: `.github/actions/classify-change/action.yml`, `.github/workflows/ci.yml`, `README.md`, `docs/TDD.md`, `src/__tests__/guard/toolchain.test.ts` (deviation) — no `package.json`/`pnpm-lock.yaml`/`vite.config.ts` change |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-5 | e2e jobs start without `needs: quality-gates`; rollup and required check names unchanged; browser caches keyed by OS + Playwright version; Buildx gha cache; classify extracted once with identical behavior | Job-graph table above (PyYAML parse of the workflow); cache-key table above; byte-identical classify-script comparison | verified locally; PR-run timing/cache-hit evidence pending track-PR CI |
| AC-5 | On the track PR's CI run, e2e jobs begin without waiting, a browser cache hit is visible, total wall time ≤ 6 min, required checks pass under existing names | No workflow run was executed in this phase (no CI available locally); the YAML structure guarantees the immediate start and the cache steps are in place for the PR run to prove | deferred to track-PR CI (repo rules require that run green before merge) |
| FR-7 / AC-6 | TDD, README (and Phase-2's workflow.md) describe the new commands/topology; `validate-docs.js` green; no stale "local gate"/"after Quality Gates" claims | TDD §1.2/§10.5/§11.4 and README Testing/CI-CD edits; stale-claim grep clean; `pnpm verify && node scripts/validate-docs.js` exit 0 | verified (workflow.md `verify_phase` landed in Phase 2; its remaining prose sync is the integrated-verification step, outside this phase's Touches) |
| AC-8 (NFR-1/2) | No new dependencies; coverage thresholds unchanged; no new skip/only/fixme; e2e roster unchanged | Diff scope excludes `package.json`, `pnpm-lock.yaml`, `vite.config.ts` and all `e2e/` files; the single coverage run in the gate reports the same 172 files / 3,739 tests | verified locally |

## Evidence paths

- This file: `conductor/tracks/20261209-fast-parallel-safe-tests/verification/phase-3.md`
- Workflow: `.github/workflows/ci.yml`
- Composite action: `.github/actions/classify-change/action.yml`
- Docs: `docs/TDD.md`, `README.md`
- Task commits: `cf016e1c` (P3.T1), `7c3d59e2` (P3.T2), `f0e01011` (P3.T3)

## Deviations

- `src/__tests__/guard/toolchain.test.ts` (outside Touches): added `actions/cache`, `docker/setup-buildx-action` and `./.github/actions/classify-change` to `ALLOWED_ACTIONS`. Required: the guard test fails any `uses:` outside the reviewed set, so the FR-5 caches and the local composite action cannot land without it. Smallest necessary change (3 lines); no assertion was weakened — the allowlist check now also covers the new actions.

## Notes

- No GitHub Actions run was executed in this phase; both YAML files were validated by parsing and by the guard test. The track-PR CI run must prove AC-5 (immediate start, visible cache hit, ≤ 6 min wall time) before merge.
- Only the two e2e jobs lost their `needs`; the Docker headers step still runs inside Quality Gates (which still needs nothing) and Deploy still needs Quality Gates, as briefed.
- System dependencies are never cached: `playwright install-deps` runs on every code-tier e2e run, hit or miss; only the browser-binary install is skipped on a cache hit.
- The Docker build keeps `--load` so `validate-headers.js` still asserts against a locally present image; layer reuse comes from the gha cache keyed by Dockerfile/context, so a changed snippet still rebuilds its layer.
- Phase 2's `pnpm verify`, `verify_phase: pnpm verify`, and the CI code-tier coverage/module-size/textures steps were not altered.

## Primary verification (orchestrator, independent)

- Classify equivalence re-checked by the primary with PyYAML: all three base scripts and the composite-action script hash identically and compare equal; action exposes only the `tier` output (the only output the base workflow publishes — spec FR-5's `root`/`homepage`/`docker` outputs do not exist at base and were correctly not invented); `e2e-shard`/`e2e-matrix` needs removed; aggregate `e2e` rollup needs unchanged; three `uses: ./.github/actions/classify-change` call sites; both YAML files parse.
- Gate rerun by the primary (a first attempt was killed by a daemon stop mid-build, after tests/coverage had passed; rerun completed): `pnpm verify && node scripts/validate-docs.js` → exit 0. One coverage run: 172 files / 3,739 tests passed; statements 96.83%, branches 89.68%, functions 95.96%, lines 98.01% (thresholds 90/85/88/95); build + bundle (shell 199.2/200 kB) + module-size (5 pre-existing warnings) + textures + PWA (16/16) + docs (5/5) all pass.
- Deviation accepted: `src/__tests__/guard/toolchain.test.ts` allowlist extension (3 lines) is required by the FR-5 actions; no assertion weakened.
- AC-5 wall-time/cache-hit evidence remains deferred to the track-PR CI run (repo rules require that run green before merge); locally verified: job graph, cache steps/keys, YAML validity, and the full local gate.
