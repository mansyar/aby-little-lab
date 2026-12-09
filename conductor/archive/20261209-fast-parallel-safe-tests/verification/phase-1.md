# Phase 1 Verification — Parallel-safe e2e server

- Track: 20261209-fast-parallel-safe-tests — Make the test, e2e, and verification workflow fast and parallel-safe
- Phase: 1 — Parallel-safe e2e server
- Date: 2026-12-09
- Branch: `t3/fast-parallel-safe-tests`
- Base: `fa5678eb8bbdf3d377d274c413a5a4af203425c2`
- Head at verification: `d9360edb` (evidence committed separately on top)
- Result: **verified**

## Probe-mechanism decision (P1.T1.1)

**Config-time async probe via top-level await in `playwright.config.ts`**,
calling `resolveE2ePlan(process.env)` from `scripts/e2ePort.mjs` (pure
`node:net` bind-0 probe). Alternatives considered and rejected:

- **Async/Promise default export — rejected on loader evidence.**
  Playwright 1.65.1's `loadUserConfig`
  (`node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/lib/common/index.js:1360-1365`)
  does `object = "default" in object ? object["default"] : {...object}` with
  no `await` on `.default`; `validateConfig` only checks
  `typeof config === "object"`, which a Promise passes — an async config
  would silently become an empty config.
- **Top-level await — spiked and adopted.** A temporary spike config using
  TLA + `node:net` loaded and listed tests under
  `pnpm exec playwright test --config <spike> --list` (exit 0); the spike
  file was deleted before committing.
- **Runner script — rejected.** The phase verification command invokes
  `pnpm exec playwright test` directly; a wrapper would leave direct
  invocations on the fixed port and still colliding.

Empirical refinement during verification: Playwright workers re-evaluate
`playwright.config.ts` in their own processes, so each evaluation initially
probed a different port (attempt 1: main 60157, workers 60162/60167 →
`ERR_CONNECTION_REFUSED`). Fix (commit `d9360edb`): after the first managed
probe, pin the port into `process.env.E2E_PORT`; forked workers inherit it
and every evaluation agrees on one webServer. Later runs show identical
ports across main and worker evaluations (e.g. 59081, 60459, 59343).

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| unit (red, P1.T1) | `pnpm exec vitest run src/__tests__/utils/e2ePort.test.ts` | 1 | Failed to resolve import `../../../scripts/e2ePort.mjs` — test-first red before implementation existed |
| unit (green) | `pnpm exec vitest run src/__tests__/utils/e2ePort.test.ts` | 0 | 22 tests passed (override valid/invalid, unset free-port selection, concurrent distinctness, managed/external plan semantics) |
| lint | `pnpm check` | 0 | Biome checked 406 files, no fixes |
| types | `pnpm typecheck` | 0 | `tsc --noEmit` (src) and `tsc --noEmit -p e2e/tsconfig.json` (incl. `playwright.config.ts` TLA + `.mjs` import via `.d.mts`) |
| build | `pnpm build` | 0 | Vite production build + PWA generation |
| e2e (in chain) | `pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts` | 0 | 2 passed; managed server at probed port 60459, main and worker agree |
| docs | `node scripts/validate-docs.js` | 0 | 5 passed, 0 failed — living docs state current suite truth |
| proof: invalid port | `E2E_PORT=abc pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts` | 1 (expected) | `Error: Invalid E2E_PORT "abc": expected an integer port in 1-65535.` thrown at config load (`parseE2ePort` ← `resolveE2ePort` ← `resolveE2ePlan` ← `playwright.config.ts:44`), before any server starts |
| proof: concurrent (P1.T2.3) | Two concurrent `pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts` processes, `E2E_PORT` unset | 0 / 0 | Run 1 selected `http://127.0.0.1:59398`, 2 passed (19.9s); run 2 selected `http://127.0.0.1:59397`, 2 passed (20.5s) — distinct ports, both pass |
| proof: no-build (P1.T3) | `pnpm test:e2e:run e2e/journeys/tap-to-place.spec.ts` | 0 | Echo shows `$ playwright test --project=chromium …` with no `pnpm build` and no vite build output; 2 passed against existing `dist` |
| full verification chain | `pnpm check && pnpm typecheck && pnpm exec vitest run src/__tests__/utils/e2ePort.test.ts && pnpm build && pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts && node scripts/validate-docs.js` | 0 | All layers green in one foreground run (attempt 3; attempts 1–2 failed on the worker-port divergence and stale doc counts respectively, both fixed and recorded) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 (semantics) | Managed mode: `reuseExistingServer` always false; invalid/occupied override fails loud via `--strictPort`; no fallback to reuse or the default port | Unit tests in `src/__tests__/utils/e2ePort.test.ts` (managed plan asserts `reuseExistingServer === false`, `--strictPort`, `--port <resolved>`); `parseE2ePort` throws on `abc`, `41.5`, `0`, `-1`, `65536`, `99999`, `4173x`; invalid-port proof above (exit 1 at config load). Occupied-port loud failure is by construction: vite `--strictPort` exits and Playwright reports webServer start failure — no probe fallback exists in code | PASS |
| FR-1 (external mode) | External `E2E_BASE_URL` mode unchanged: no managed server | Unit test: `resolveE2ePlan({ E2E_BASE_URL })` → `webServer: undefined`, `port: null`, `baseURL` verbatim | PASS |
| AC-1 | Two concurrent managed e2e runs with `E2E_PORT` unset auto-select distinct free ports and both pass | Concurrent proof: ports 59398 and 59397, both exit 0, 2 passed each (`.conductor/evidence/concurrent1.*`, `concurrent2.*`) | PASS |
| AC-2 / FR-4 | `test:e2e:run` runs the Chromium roster with no build step, beside the build-always `test:e2e*` scripts | `package.json` adds `"test:e2e:run": "playwright test --project=chromium"`; no-build proof above (exit 0, no build in output) | PASS |

## Evidence paths

- `conductor/tracks/20261209-fast-parallel-safe-tests/verification/phase-1.md` (this file)
- `.conductor/evidence/invalid-e2e-port.out.txt` — invalid `E2E_PORT` loud-failure output
- `.conductor/evidence/concurrent1.out.txt` / `.err.txt`, `concurrent2.out.txt` / `.err.txt` — concurrent-run outputs with selected ports
- `.conductor/evidence/test-e2e-run.out.txt` — `test:e2e:run` no-build output
- Implementation: `scripts/e2ePort.mjs`, `scripts/e2ePort.d.mts`, `playwright.config.ts`, `src/__tests__/utils/e2ePort.test.ts`, `package.json`

## Deviations

1. **`scripts/e2ePort.d.mts` (new file, outside Touches).** Sibling type
   declarations for the `.mjs` resolver, following the existing
   `scripts/firstTapStats.d.mts` / `firstTapReport.d.mts` precedent.
   Required so the TypeScript test and `playwright.config.ts` can import
   the resolver and pass `pnpm typecheck` (the `src` tsconfig carries no
   Node types, and untyped `.mjs` imports would be implicit-`any` errors).
2. **`README.md`, `docs/TDD.md`, `docs/perf-baseline.md` suite counts
   (171→172 files, 3,717→3,739 tests).** Outside Touches and normally
   later-phase territory, but the phase verification gate includes
   `node scripts/validate-docs.js`, which derives suite truth from the
   test files and instructs refreshing the living docs rather than
   changing code. The new test file necessarily shifts the derived
   counts; only the flagged count strings were changed (commit
   `d9360edb`), no other doc content touched.

Also within a Touched file but beyond the literal task text:
`playwright.config.ts` pins the first probed port into
`process.env.E2E_PORT` so worker processes re-evaluating the config agree
on the managed webServer (see probe-mechanism decision above).

## Notes

- Probe mechanism: `listen(0, "127.0.0.1")` → read assigned port → close →
  vite preview binds it with `--strictPort`. A lost race (another process
  takes the port in between) fails loud rather than serving a foreign
  build, per FR-1; a rerun re-probes.
- Test-first: the vitest file was committed red (`379a2fb4`, exit 1 —
  module missing) and turned green with the implementation (`ab59ab4f`).
  One adjustment during P1.T2: the test dropped a `node:net` bind-check
  helper because the `src` tsconfig has no Node types; freeness is the
  probe's contract and is proven behaviorally by the concurrent runs.
- Verification attempts: (1) failed — workers probed divergent ports
  (60157/60162/60167, `ERR_CONNECTION_REFUSED`); fixed by env-pinning.
  (2) failed — `validate-docs` suite counts stale; fixed by the counts
  sync. (3) exit 0 for the exact verification command.
- Out of scope per spec and untouched: single-run operator scripts
  (`scripts/validate-boot.js`, `scripts/measure-first-tap.mjs`) keep the
  default port 4173; no new dependencies; `test:e2e*` build-always
  scripts unchanged.
- Commits: `379a2fb4` (P1.T1 tests), `ab59ab4f` (P1.T2 resolver + config),
  `d3b1945c` (P1.T3 script), `d9360edb` (worker port pinning + doc counts
  deviation).

## Primary verification (orchestrator)

- Orchestrator independently re-ran the exact phase verification chain on
  the phase head: `pnpm check && pnpm typecheck && pnpm exec vitest run
  src/__tests__/utils/e2ePort.test.ts && pnpm build && pnpm exec playwright
  test --project=chromium e2e/journeys/tap-to-place.spec.ts && node
  scripts/validate-docs.js` — EXIT=0 (Biome clean; typecheck both projects;
  22 resolver tests pass; managed server auto-selected port 60485, workers
  agreed, 2 journeys pass; docs validator 5 passed). `phase_guard.py`
  reported `ok:true`, `can_squash:true`, no state/secret violations; the
  outside-Touches files are the deviations recorded above
  (`scripts/e2ePort.d.mts`, validator-prescribed doc count syncs).
- Accepted and squashed by the orchestrator into the single phase commit
  `feat(fast-parallel-safe-tests): Parallel-safe e2e server` on top of base
  `fa5678eb`. Phase 2 may now proceed.
