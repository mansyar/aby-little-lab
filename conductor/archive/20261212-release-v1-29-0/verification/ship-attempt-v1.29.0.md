# Ship attempt — v1.29.0 tag (2026-12-12)

Post-merge runbook record (plan Phase 5). Tower-executed after PR #129 merged
at `a87e6ed5`. Outcome: **tag created; deploy blocked by Coolify-side TLS
failure; release notes remain DRAFT; no retag** (runbook rollback rule).

## Tag facts

- Annotated tag `v1.29.0` (object `88a1ffab…`), message `Release v1.29.0`,
  target commit `a87e6ed56f868a5563b180b072f61b0213501797` (merge PR #129),
  created once and pushed to `origin` after separate user authorization.
- Candidate shell verified pre-tag: `index-sLckoyDZ.js`, 191.9 kB,
  embedded version `1.29.0`, `sw.js` 200 naming the candidate shell.

## Tag CI — run 48943777689 (attempts 1–3)

| Job | Attempt 1 | Attempt 2 | Attempt 3 |
|---|---|---|---|
| Quality Gates | pass | pass (carried) | pass (carried) |
| Browser Journeys shard 1 | pass | pass (carried) | pass (carried) |
| Browser Journeys shard 2 | pass | pass (carried) | pass (carried) |
| Engine firefox | pass | pass (carried) | pass (carried) |
| Engine mobile-chromium | pass | pass (carried) | pass (carried) |
| Engine webkit | **fail** (strict evidence) | **fail** (strict evidence) | **pass** |
| Browser Journeys rollup | fail | fail | **pass** |
| Deploy to Coolify | **fail** (curl 35) | **fail** (curl 35) | **fail** (curl 35) |

- Webkit failures (attempts 1–2): smoke suite passed but strict-evidence
  policy failed on one retry-only pass — `the first half launches and
  returns` flaky (passed only after retry 1). Attempt 3 passed clean on the
  identical code: nondeterministic flake, not a regression. No code change.
- Deploy failures (all attempts): webhook step exit 35 —
  `curl: (35) TLS connect error: error:00000000:lib(0)::reason(0)` /
  `tlsv1 alert internal error`. Three consecutive attempts over ~25 minutes:
  persistent endpoint failure, not transient.

## Live baseline (2026-12-12, tower host)

- `https://aby-little-lab.ansyar-world.top` DNS resolves (`2.57.91.92`).
- HTTPS handshake fails server-side: `curl: (35) … SEC_E_INTERNAL_ERROR`
  with and without `-k` — same internal-error class as the GitHub-runner
  webhook failures. The Coolify host's TLS termination is down; both the
  deploy webhook and the live site HTTPS are affected.
- The installed PWA on the tablet continues to serve v1.28.0 from its
  service-worker cache while the server TLS is down; refreshes/updates are
  blocked until repaired. (Assessment from PWA precache design, not a
  device observation.)

## Disposition

- Release notes stay `Status: DRAFT`; README pending markers unchanged.
- Tag `v1.29.0` is **not** moved, deleted, or recreated.
- Browser/Quality Gates evidence is green (attempt 3). The only missing
  ship evidence is a successful deploy + live checks.
- Next step: repair Coolify TLS on the host (user infrastructure), then
  re-run the Deploy job on this same tag run (`gh run rerun --job …`),
  verify live root/shell/`sw.js`/manifest against the candidate, then land
  the FINAL flip (notes status, README cell, delta, status row).
