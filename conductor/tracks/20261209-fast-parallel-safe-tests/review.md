# Review — 20261209-fast-parallel-safe-tests

- Track: Make the test, e2e, and verification workflow fast and parallel-safe
- Branch: `t3/fast-parallel-safe-tests`
- Reviewed range: `44af514c` (base) .. `412a29bc` (integrated verification), plus review-fix `f1c91fa6`
- Reviewer: independent read-only delegate (opencode/muse-ember-1.1-free), findings adjudicated by the primary
- Date: 2026-12-09

## Verdict: PASS

Mergeable once the track-PR CI run proves AC-5 (e2e jobs start immediately in
parallel, visible Playwright browser cache hit, ≤6 min PR wall). All other
ACs are covered by phase/integrated local evidence; AC-5 is structurally
impossible to prove locally and repo rules require the PR run green before
merge.

## Findings and disposition

Review round 1 (no blockers; 2 minor, 4 nit). All six fixed in `f1c91fa6`
"fix(fast-parallel-safe-tests): Address review minors and nits" without
re-review (reviewer-confirmed in-flight fixes):

| # | Severity | Location | Finding | Disposition |
|---|----------|----------|---------|-------------|
| 1 | minor | `playwright.config.ts:50` | Worker port-pinning guard tested raw env truthiness while `parseE2ePort` trims, so a whitespace-only `E2E_PORT` could diverge worker ports | Fixed: guard is now `!process.env.E2E_PORT?.trim()`; re-proven with `E2E_PORT=' '` (probed 49675, worker agreed, 2 passed) |
| 2 | minor | `.github/workflows/ci.yml:104` | Buildx `--cache-to type=gha,mode=max` hard-fails the headers step on a cache quota/reservation error (not a present fork-PR failure under this workflow's triggers) | Fixed: `ignore-error=true` added; layer cache stays perf-only, never masks `validate-headers.js` |
| 3 | minor | `conductor/tech-stack.md:116` | Living stack doc still described one shared fixed-4173 sequentially-run server (and the CI-gate bullet implied the old needs chain) | Fixed: Server and CI-gate bullets now describe the per-run probed port / `E2E_PORT` / `--strictPort` / no-reuse topology and the immediate-start e2e jobs |
| 4 | nit | `scripts/e2ePort.mjs:78` | Managed command used `pnpm exec vite preview`, adding an undocumented pnpm-on-PATH requirement vs the base node-direct form | Fixed: restored `node node_modules/vite/bin/vite.js preview …` (base form, verified at `44af514c`); journey re-proven |
| 5 | nit | `conductor/workflow.md:130` | "Before Committing" snippet showed the pre-unification partial chain above the `pnpm verify` paragraph | Fixed: snippet is now `pnpm verify` |
| 6 | nit | `README.md:55`, `docs/perf-baseline.md` (4 rows), `docs/TDD.md:1358` | Suite-count rows synced by this track still carried "verified 2026-11-28" labels | Fixed: labels refreshed to 2026-12-09 at exactly the synced rows |

## Reviewer-confirmed spec coverage

FR-1 implemented and locally proven; FR-2 delivered (one coverage run,
`verify_phase` delegates, CI code tier); FR-3 delivered via the accepted
inline-node related composition (probe-verified safe on deleted paths);
FR-4 delivered (`test:e2e:run` build-free); FR-5 delivered structurally
(needs removed, rollup/required names unchanged, caches, byte-identical
classify extraction); FR-6 splits independently verified moves-only
(identical it/expect/describe counts, zero assertion/title diffs — the review
independently reproduced the phase-4 title/count checks); FR-7 delivered in
the enumerated living docs (counts 180 files / 3,739 tests consistent).
NFRs hold: `pnpm-lock.yaml` and vite/vitest configs untouched, no new
`.skip`/`.only`/`fixme`, `e2e/` untouched, toolchain guard allowlist grew by
exactly the three FR-5 entries.

## Post-fix re-verification (primary, 2026-12-09)

- `pnpm check && pnpm typecheck && pnpm exec vitest run src/__tests__/utils/e2ePort.test.ts && node scripts/validate-docs.js` — exit 0 (22 resolver tests; docs 5/5)
- `E2E_PORT=' '` journey run — exit 0, probed port 49675 agreed by worker, 2 passed (proves findings 1 and 4 fixes)
- PyYAML parse of `ci.yml` and `classify-change/action.yml` — OK

## Overrides

None. No finding was waived; the two plan-sanctioned deviations (Phase 2
guard flag on `conductor/workflow.md`, recorded in `verification/phase-2.md`)
stand as documented.
