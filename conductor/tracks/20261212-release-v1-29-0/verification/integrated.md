# Integrated Verification — Release v1.29.0

- Track: 20261212-release-v1-29-0
- Date: 2026-12-12
- Branch: t3/implement-release-v1-29-0
- Base: 8f304437a327fae7c9c7709eaad4fd932a64d1e5 (master at track creation)
- Head at verification: 8ade10ece7f480f7f58443a57018a3860d8b3338
- Verdict: **PASS (candidate)** — full gate green; browser-journey matrix is CI-authoritative on the release PR (expected `code` tier); physical-device smoke remains the recorded accepted gap.

## Diff inspection (primary)

- Working tree clean before the gate run.
- `git diff 8f304437..HEAD`: 22 files — documentation, Conductor state/evidence, `package.json` version line only (`1.28.0` → `1.29.0`, verified by direct diff), and `scripts/measure-first-tap.mjs` harness grid constants only.
- No added `console.log`/`debugger`/`TODO`/`FIXME`/`XXX` lines in the diff; no `.env` files touched; no production source, asset, dependency, lockfile, or schema change (canonical classification in `phase-4.md` §1.4).

## Commands run by primary

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Static + unit + build artifact | `pnpm verify` | 0 | Full gate green at head `8ade10ec`: check, typecheck, tests, coverage, build, and bundle/module-size/texture/PWA/docs validators all pass (tail of run: bundle PASS, module-size PASS with 10 pre-existing warnings, texture PASS, PWA 16/0, docs 5/0). Test/coverage figures identical to the retained Phase 3/4 logs (187 files / 3,970 tests; coverage 96.53 / 88.87 / 95.76 / 97.91) — only documentation changed after those runs, and the emitted shell hash `index-sLckoyDZ.js` is unchanged. |
| Docs (doc-sync, §6) | `node scripts/validate-docs.js` (inside gate; also run standalone in Phases 4/5 primary checks) | 0 | 5 passed / 0 failed. README, release notes, and perf-baseline agree with the candidate (Phases 2–4 sync; primary README wording correction in Phase 4). No product-doc change is in scope for a version/docs-only release; pre-existing product.md drift is tracked separately as RM-41. |
| Smoke (headed first-tap) | Phase 3 retained evidence: `TAP_HEADED=1 TAP_INERT_IDLE=1 node scripts/measure-first-tap.mjs --with-preview --json --warm-aware --samples 10` | 0 (canonical rerun) | 50 cold / 0 warm; worst cold 395.4 ms ≤ 400 ms budget (Add It Up); aggregate p95 total 358.2 ms. Preceding attempt at 409.5 ms retained in evidence (`first-tap-headed-attempt1.*`); budget unchanged. Build output since then is docs-only with identical shell hash, so the measurement stands for this candidate. |
| Smoke (browser journeys) | — not run locally — | n/a | Expected `code` tier roster on the release PR CI: `Quality Gates` + `Browser Journeys (shard 1 of 2)`, `(shard 2 of 2)`, `(engine webkit)`, `(engine firefox)`, `(engine mobile-chromium)`, rollup `Browser Journeys`. CI is authoritative (Phase 3 P3.T3 / Phase 4 §3). |
| Tag absence preflight | `git tag -l v1.29.0`; `git ls-remote --tags origin v1.29.0` | 0 / 0 | Both empty — tag absent locally and on origin (Phase 5 primary re-confirmation). |

## Requirement coverage

- FR-1 version 1.29.0 — PASS (`package.json` diff; `__APP_VERSION__` derives from it).
- FR-2 DRAFT notes, 16 PRs in merge order — PASS (Phase 1 inventory + Phase 4 cross-check).
- FR-3 README link + dated row — PASS (Phase 2; Phase 4 primary wording correction).
- FR-4 perf-baseline candidate + shell watch — PASS with follow-up: shell 191.9 kB ≤ 200 kB gate, >190 kB watch → RM-42 filed (non-blocking).
- FR-5 verification — PASS locally as tabulated above; browser matrix CI-authoritative; headed first-tap ≤400 ms on retained rerun; physical-device smoke `SKIPPED — accepted gap`.
- FR-6 strict review — next gate (§7); merge only after explicit authorization (tower-run post-merge).
- FR-7 issue closures — inventory complete: zero open issues (Phase 4, live read-only); nothing to close.
- FR-8/FR-9 tag + live verification + FINAL flip — runbook-only (Phase 5); tower-executed post-merge steps, not claimed here.

## Known gaps (recorded, not waived silently)

- Browser-journey matrix result pending release-PR CI (authoritative there).
- Physical-device smoke skipped — accepted gap (spec).
- First-tap margin thin on this host (395.4 ms passed vs 409.5 ms preceding run; budget 400 ms unchanged).
- Shell bundle 191.9 kB above the 190 kB watch (≤200 kB gate passes) — RM-42.
