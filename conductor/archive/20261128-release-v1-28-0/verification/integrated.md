# Integrated Verification — Release v1.28.0

- **Track:** `20261128-release-v1-28-0`
- **Branch:** `chore/20261128-release-v1-28-0`
- **Verified tree:** `71ec286c`
- **Base:** `39df7f5b7c4fc994475156c9affd1a4da8bec4f1`
- **Result:** **PASS** — the release candidate was locally verified and reviewed; the later authorized post-merge ship gates also passed, and the notes are FINAL.

## Exact full gate

Run on the final pre-PR tree:

```powershell
pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js
```

| Check | Result |
| --- | --- |
| `pnpm check` | PASS — Biome checked 393 files; no fixes. |
| `pnpm typecheck` | PASS — app and e2e TypeScript projects clean. |
| `pnpm test -- --run` | PASS — **165 files / 3,559 tests**. |
| `pnpm test:coverage` | PASS — **96.91 statements / 90.23 branches / 96.22 functions / 98.06 lines**; gates 90/85/88/95. |
| `pnpm build` | PASS — **501 modules**; shell `index-B7LXOJIw.js`, 194.87 kB raw / 48.95 kB gzip. |
| `validate-bundle.js` | PASS — shell 190.3 kB ≤ 200 kB; Phaser vendor chunk present. |
| `validate-module-size.js` | PASS — 3 pre-existing warn-only module notes; no hard failures. |
| `validate-textures.js` | PASS — 321 SVGs; 76.42 / 321.00 MiB; ratio 0.238. |
| `validate-pwa.js` | PASS — 16/0; 55/55 JavaScript chunks precached; 67 entries. |
| `validate-docs.js` | PASS — 5/0; links, registry truth, Conductor paths and living counts current. |

## Version and diff proof

- `package.json` reports **1.28.0**; the built shell contains `1.28.0` through the existing `__APP_VERSION__` define.
- No runtime source, asset, dependency, schema or storage file changed.
- Non-Conductor release diff: `README.md`, `docs/perf-baseline.md`, new `docs/release-notes-v1.28.0.md`, `package.json`, and the first-tap measurement harness.
- Release notes cover #109 → #110 → #111 in actual merge order and are FINAL with completed ship evidence.
- Physical-device smoke remains **`SKIPPED — accepted gap`** per the approved spec.

## Measured performance evidence

The corrected headed measurement passed on the candidate build:

```powershell
$env:TAP_HEADED="1"; $env:TAP_INERT_IDLE="1"; node scripts/measure-first-tap.mjs --with-preview --json --warm-aware --samples 10
```

- **50 cold / 0 warm**, exactly 10 per unchanged target.
- Aggregate cold p95 response / finished / total: **40.9 / 32.4 / 265.2 ms**.
- Cold median total: **202.4 ms**.
- Worst cold total: **Find the Word, 273.2 ms ≤ 400 ms**.
- Boot median 450.1 ms; 4×-throttled boot median 1957.1 ms.
- Raw evidence: `conductor/archive/20261128-release-v1-28-0/verification/first-tap-headed.json` and `first-tap-headed.stdout.log`.

## Local browser matrix

The four production-preview Playwright projects ran sequentially with zero local retries:

| Project | Result |
| --- | --- |
| Chromium | 30/30 PASS |
| WebKit | 10/10 PASS |
| Firefox | 10/10 PASS |
| Mobile Chromium | 10/10 PASS |
| **Total** | **60/60 PASS** |

Attempt 1's single Chromium boot-toast timeout was diagnosed as a transient readiness-notification delay, retained, and followed by the single caused rerun permitted by NFR-3. The passing rerun is authoritative; no test or runtime behavior was weakened.

## Review and requirement status

- Strict read-only review: **PASS** after one fix round; one Low README consistency finding resolved and targeted re-review returned no findings.
- AC-1..AC-5: covered by version, FINAL notes, README, measured perf, full gate, first tap and browser evidence.
- AC-6: review passed and required PR CI passed before merge.
- AC-7..AC-9: completed post-merge — issue #108 closed, immutable tag published, tag CI/Coolify/live checks passed, and notes are FINAL.
- Tag preflight: no local or remote `v1.28.0` tag existed at verification time. Tagging requires separate explicit authorization after merge.

## Evidence and completed operations

- Phase evidence: `verification/phase-1.md` through `phase-5.md` plus `phase-R1.md`.
- Review: `review.md` — final verdict PASS.
- Measured baseline: `docs/perf-baseline.md#v1280-release-candidate-2026-11-28`.
- Ship runbook and final evidence: `docs/release-notes-v1.28.0.md#post-merge-ship-runbook` and `verification/phase-5.md#post-merge-ship-execution-2026-11-30`.
- Completed external operations: PR CI, user-approved merge and branch cleanup, issue #108 closure, separately authorized annotated tag push, tag CI/Coolify, live verification and FINAL notes.

No external mutation was performed during the original integrated verification. The later authorized ship is recorded in the post-merge addendum below.

## Post-merge ship addendum (2026-11-30)

- **Authorization:** the owner selected **Close #108 and ship v1.28.0** after the pre-tag assessment.
- **Merge preflight:** clean `master` and `origin/master` at `4ed96ace5a686049b10b0f3ea8f984db37105875`; no local or remote `v1.28.0` tag existed.
- **Issue:** #108 closed at `2026-11-30T09:36:14Z` with the prepared completion comment linking PR #110 and PR #112.
- **Tag:** annotated object `1497a58086f2bc9f6c2b19d76b5e1b9bccbb6e0d` targets `4ed96ace5a686049b10b0f3ea8f984db37105875`; pushed once as `v1.28.0`.
- **CI:** master run `46212620326` and tag run `46392272693` passed Quality Gates and the full browser matrix; the tag run also passed Deploy to Coolify.
- **Live:** HTTP 200 and title `Aby's Little Lab`; shell `assets/index-B7LXOJIw.js`, `application/javascript`, 194874 bytes, embedded `1.28.0`, SHA-256 `38C975B5726894CE38926434C242894A677A32551139AD7E5C0B9DB736C715C3` matching the local build; `sw.js` names the shell; manifest name/short name are `Aby's Little Lab` / `Aby Lab`.
- **Scope:** release notes are FINAL; post-tag changes are documentation/Conductor-only. The published tag and runtime artifact are unchanged. Physical-device smoke remains `SKIPPED — accepted gap`.
