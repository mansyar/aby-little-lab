# Phase 4 Evidence — Review readiness, PR body, and merge/issue runbook preparation

- Track: `20261212-release-v1-29-0` — Release v1.29.0
- Phase: 4
- Date: 2026-12-12
- Branch: `t3/implement-release-v1-29-0`
- Phase base: `7a088d81422d8a7aeb59cc637bf89dea3f9936c4`
- Head at gate: `c0cd3f676366a841102423b988a2619b13f3a468` (evidence commit follows after the gate)
- Subagent commits: `b436cb5525b39634d7c2d9f90dabfacf2321cbee` (P4.T1 doc drift fixes), `c0cd3f676366a841102423b988a2619b13f3a468` (P4.T3 PR-body draft); this evidence file is committed separately.

## Result

VERIFIED — preliminary evidence was written before the Phase 4 verification gate, per brief, then finalized after the foreground gate run passed (exit 0).

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Classification | `git diff --name-status 8f304437..HEAD` (at phase base) | 0 | 19 files changed, 4,109 insertions / 15 deletions; table in §1 |
| Classification | `git diff 8f304437..HEAD -- package.json` | 0 | Version line only: `1.28.0` → `1.29.0` |
| Classification | `git diff 8f304437..HEAD -- scripts/measure-first-tap.mjs` | 0 | Harness constants only: `GRID_COLS 6→7`, `GRID_ROWS 5→4`, `TILE_WIDTH 144→120`, `WIDE_BOARD_TOP 108→242` |
| Issues (read-only) | `gh issue list --state open --limit 200 --json number,title,url,labels,body` | 0 | `[]` — zero open issues in `mansyar/aby-little-lab` |
| Issues (read-only) | `gh issue list --state closed --limit 200 --json number,title,url` | 0 | One closed issue only: #108 (v1.28.0-era, already closed) |
| Trailers | `git log --format="%H%n%B%n---END---" v1.28.0..8f304437` searched for `Closes #\|Fixes #\|Resolves #` | 0 | No issue-close trailers in range |
| Gate (Phase 4) | `pnpm verify && node scripts/validate-docs.js` | 0 | Foreground at head `c0cd3f67`: Biome 434 files clean, typecheck clean, 187 test files / 3,970 tests passed, coverage 96.53 / 88.87 / 95.76 / 97.91 %, build 523 modules, shell `index-sLckoyDZ.js` = 191.9 kB ≤200 kB, module-size PASS (10 warnings), textures PASS (330 SVGs), PWA 16 passed / 0 failed, docs validation 5 passed / 0 failed (run twice: inside `pnpm verify` and standalone) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-6 | Changelog, README, and perf-baseline statements honest at candidate head | §1 cross-check; two in-Touches drift fixes committed (`b436cb55`); README drift recorded precisely at §1.3 | PASS with recorded README deviation (outside Touches) |
| FR-7 | Known gaps visible (first-tap margin, shell watch, device smoke) | Notes Known Issues + Release Verification; perf-baseline dated section; PR-body risk notes | PASS |
| NFR-1 | No tag/deploy/live result claimed before its gate | Notes remain `DRAFT`, tag `v1.29.0 (pending)`; `git tag -l v1.29.0` empty and `git ls-remote --tags origin v1.29.0` returned no tag at Phase 4 start; PR draft states tag requires separate post-merge authorization | PASS |
| NFR-3 | Candidate contains no production source, asset, dependency, or schema change | §1 canonical classification table | PASS |
| NFR-5 | Release stays DRAFT until the full ship gate | Notes header/lede unchanged in status; no merge, tag, comment, or close performed in this phase | PASS |
| P4.T1 | Cross-check notes/baseline/README vs `git diff 8f304437..HEAD`; classify every changed file | §1 | PASS (README drift recorded, not edited, per brief) |
| P4.T2 | Live open-issue closure inventory with prepared comments; read-only | §2 — inventory empty (0 open issues); no comments prepared or posted | PASS |
| P4.T3 | Strict-review evidence pack + PR body draft `chore(release): ship v1.29.0` with expected `code`-tier CI roster | §3; `verification/pr-body-draft.md` (`c0cd3f67`) | PASS |
| P4.T4 | Merge/closure/tag runbook boundaries recorded; no mutation in phase | §4 | PASS |

## 1. P4.T1 — Cross-check and candidate-diff classification

### 1.1 Inventory ↔ release notes ↔ README

- The 16 PRs merged since `v1.28.0` (merge order #113, #114, #116, #115, #117, #118, #119, #120, #121, #122, #123, #124, #125, #126, #127, #128; tag target `4ed96ace5a686049b10b0f3ea8f984db37105875`) match the 16 `### PR #` sections of `docs/release-notes-v1.29.0.md` in the same order.
- `README.md:248` (Releases row, **v1.29.0**, 2026-12-12, tag cell "`v1.29.0` (pending)") and `README.md:300` (Documentation link) both point at `docs/release-notes-v1.29.0.md`; the 16 highlights trace to the same PR list in the same order.
- Notes header truth: Status `DRAFT`, Tag `v1.29.0 (pending — not yet tagged)`, base `v1.28.0` `1497a580 → 4ed96ace`, date 2026-12-12 — consistent with Phase 1.
- Release Verification figures match Phase 3 canonical evidence exactly: gate PASS at `d3d8d782` (Biome 434 files, 187 test files / 3,970 tests, coverage 96.53 / 88.87 / 95.76 / 97.91 %, build 523 modules, shell 191.9 kB ≤200 kB, 60 JS chunks / 72 precache entries); retained first-tap rerun worst cold 395.4 ms (Add It Up) with the preceding 409.5 ms run disclosed; expected `code` CI tier; tag/deploy/live `PENDING`; device smoke `SKIPPED — accepted gap`.

### 1.2 Perf baseline ↔ candidate

- Living header (refreshed 2026-12-12) and dated `## v1.29.0 release candidate (2026-12-12)` section agree with the notes and Phase 3: shell 191.9 kB watch breach inside the 200 kB gate, first-tap 395.4 / 409.5 ms pair, `code`-tier roster, device smoke `SKIPPED — accepted gap`.
- **Drift fixed in-branch (within Touches, commit `b436cb55`):** the dated section said `conductor/roadmap.md` "was not edited in this phase", but the candidate now files the watch as RM-42 in `conductor/roadmap.md` (primary state commit). Reworded to record RM-42 as filed.
- **Drift fixed in-branch (within Touches, commit `b436cb55`):** release-notes Installation said the served shell filename/hash "will be recorded here when the candidate is measured and shipped", although the candidate shell (`index-sLckoyDZ.js`, 191.9 kB) is already measured. Reworded to record the measured candidate shell and keep only the served confirmation for the ship gate.

### 1.3 README drift — recorded, not edited (outside Phase 4 Touches)

`README.md` is outside the Phase 4 Touches list, so this drift is recorded precisely for the primary instead of edited:

- `README.md:248` — Releases row still says "DRAFT — candidate verification pending; no CI, tag, deploy or live result claimed". After Phase 3, candidate verification is **PASS** (canonical rerun); only CI, tag, deploy, and live verification remain pending.
- `README.md:300` — Documentation link still says "pending release verification, tag and deploy". Same staleness.

Suggested primary replacement wording (state/integrated sync):

- Line 248 clause → "DRAFT — candidate gate PASS; CI, tag, deploy and live verification pending; physical-device smoke remains `SKIPPED — accepted gap`."
- Line 300 clause → "(candidate gate passed 2026-12-12; CI, tag, deploy and live verification pending; physical-device smoke recorded as an accepted gap)".

No other README drift was found: date, PR highlights and order, tag cell, and Documentation link target are correct.

### 1.4 Canonical candidate-diff classification (`git diff 8f304437..HEAD` at phase base: 19 files)

| File | Change | Class |
|---|---|---|
| `README.md` | Modified | Documentation |
| `conductor/roadmap.md` | Modified | Conductor state |
| `conductor/tracks.md` | Modified | Conductor state |
| `conductor/tracks/20261212-release-v1-29-0/index.md` | Added | Conductor state |
| `conductor/tracks/20261212-release-v1-29-0/metadata.json` | Added | Conductor state |
| `conductor/tracks/20261212-release-v1-29-0/plan.md` | Added | Conductor state |
| `conductor/tracks/20261212-release-v1-29-0/spec.md` | Added | Conductor state |
| `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed.json` | Added | Verification artifact |
| `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed.stdout.log` | Added | Verification artifact |
| `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed-attempt1.json` | Added | Verification artifact |
| `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed-attempt1.stdout.log` | Added | Verification artifact |
| `conductor/tracks/20261212-release-v1-29-0/verification/phase-1.md` | Added | Phase evidence |
| `conductor/tracks/20261212-release-v1-29-0/verification/phase-2.md` | Added | Phase evidence |
| `conductor/tracks/20261212-release-v1-29-0/verification/phase-3.md` | Added | Phase evidence |
| `conductor/tracks/20261212-release-v1-29-0/verification/pnpm-verify.log` | Added | Verification artifact |
| `docs/perf-baseline.md` | Modified | Documentation |
| `docs/release-notes-v1.29.0.md` | Added | Documentation |
| `package.json` | Modified | **Non-doc exception 1 — version line only** (`1.28.0` → `1.29.0`); no dependency change |
| `scripts/measure-first-tap.mjs` | Modified | **Non-doc exception 2 — first-tap harness sync only** (grid constants); measurement tooling, not shipped code |

Phase 4 additions on top of that base diff, same classes: `docs/perf-baseline.md` and `docs/release-notes-v1.29.0.md` (documentation drift fixes, `b436cb55`), `verification/pr-body-draft.md` and this `verification/phase-4.md` (phase evidence).

**Explicit statement (P4.T1 + P4.T4): the whole candidate diff contains no production source (`src/**`), no asset, no dependency or lockfile change, and no schema/storage change. The only non-documentation changes are the `scripts/measure-first-tap.mjs` harness sync and the `package.json` version line.**

## 2. P4.T2 — Open-issue closure inventory (live, read-only)

- Live open issues (`gh issue list --state open --limit 200 --json number,title,url,labels,body`, repo `mansyar/aby-little-lab`): **`[]` — zero open issues.**
- Live closed issues: only #108 (the v1.28.0-era wide-hub issue, already closed before this release).
- Trailer search over `v1.28.0..8f304437` for `Closes #` / `Fixes #` / `Resolves #`: no matches (the #-references in range are PR numbers #113–#128).

**Inventory result: there is currently no open issue whose fix shipped in this release, so no evidence-comment texts are prepared and nothing is to be closed at merge.** This is a complete (not partial) result: `gh` was available and read-only. No GitHub mutation of any kind was performed in this phase (no comments, closes, PRs, or merges).

## 3. P4.T3 — Strict-review evidence pack

- **Diff summary:** at phase base, 19 files / 4,109 insertions / 15 deletions vs `8f304437` (table §1.4); Phase 4 adds the two documentation drift fixes and the two verification files. No production behaviour change.
- **Gate results:** Phase 3 `pnpm verify` exit 0 at `d3d8d782` (log retained beside this file's siblings: `pnpm-verify.log`); headed first-tap retained rerun exit 0, worst cold 395.4 ms, with the 409.5 ms preceding run preserved. Phase 4 gate (`pnpm verify && node scripts/validate-docs.js`) exit 0 at `c0cd3f67` with figures identical to Phase 3, including the same shell hash `index-sLckoyDZ.js` — confirming the Installation drift fix records the filename this build actually emits.
- **First-tap facts:** canonical rerun 50 cold / 0 warm, exactly 10 per target game; aggregate cold p95 response/finished/total 69.5 / 38.9 / 358.2 ms; cold median total 232.2 ms; boot median 816.9 ms; 4×-throttled boot median 4209.1 ms. Harness sync changed only grid constants to 7×4 / 120px / top 242.
- **Expected CI classification (supersedes the plan's older docs-only assumption): `code` tier.** Required roster: `Quality Gates`; `Browser Journeys (shard 1 of 2)` and `(shard 2 of 2)` (Chromium); `Browser Journeys (engine webkit)`, `(engine firefox)`, `(engine mobile-chromium)`; rollup `Browser Journeys`. CI is authoritative; no local browser-matrix pass is claimed.
- **Known gaps:** physical-device smoke `SKIPPED — accepted gap`; shell 191.9 kB above the 190 kB watch (RM-42 filed); first-tap margin thin (395.4 ms retained vs 400 ms gate, 409.5 ms on the preceding run — both preserved, budget unchanged); README pending-verification wording stale (§1.3, primary to correct outside Phase 4 Touches).
- **PR body:** `conductor/tracks/20261212-release-v1-29-0/verification/pr-body-draft.md`, title `chore(release): ship v1.29.0`, with changelog link, test plan, risk notes, expected `code`-tier roster, and the empty open-issue closure statement.

## 4. P4.T4 — Merge, closure, and tag runbook boundaries (preparation only)

Nothing in this section was executed in Phase 4. There was no merge, tag mutation, issue comment, or issue closure.

1. Open the PR from `t3/implement-release-v1-29-0` into `master` (`conductor/workflow.md` PR settings) titled `chore(release): ship v1.29.0` with the body from `verification/pr-body-draft.md`. Configured merge method: **`merge`** (merge commit).
2. Wait for the authoritative CI roster (§3, `code` tier) and strict review. Fix review findings on the branch; do not merge on red CI.
3. At `awaiting-merge`, the tower asks the user; **merge only after the user explicitly answers "Merge now"**. Never self-merge.
4. After merge: verify the merge commit landed on `master`, then clean up the branch per the Conductor workflow (delete `t3/implement-release-v1-29-0` locally and remotely once merged).
5. Tagging is a separate authorization after merge: annotated `v1.29.0` tag on the release merge commit, pushed once. Never move or force-push an existing tag.
6. Post-tag ship gate: green tag CI → Coolify deploy → live checks (HTTP 200, served shell embedding `1.29.0` and matching the candidate shell `index-sLckoyDZ.js`, `sw.js`, web manifest) → finalize notes from `DRAFT` to `FINAL` and the README row.
7. Issue closures at merge: **none** — the live open-issue inventory is empty (§2); no prepared comments exist to post. If the primary supplements the inventory from live state before merge, attach the evidence comment (fixing PR + release evidence) to each such issue at that point, still read-only until the merge authorization.
8. Rollback boundary: before tagging, revert the release commits; after tagging, never move the tag — fix forward with a patch release.

## Evidence paths

- `docs/release-notes-v1.29.0.md` (drift fix `b436cb55`)
- `docs/perf-baseline.md` (drift fix `b436cb55`)
- `conductor/tracks/20261212-release-v1-29-0/verification/pr-body-draft.md` (`c0cd3f67`)
- `conductor/tracks/20261212-release-v1-29-0/verification/phase-1.md`
- `conductor/tracks/20261212-release-v1-29-0/verification/phase-2.md`
- `conductor/tracks/20261212-release-v1-29-0/verification/phase-3.md`
- `conductor/tracks/20261212-release-v1-29-0/verification/pnpm-verify.log`
- `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed.json`
- `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed.stdout.log`
- `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed-attempt1.json`
- `conductor/tracks/20261212-release-v1-29-0/verification/first-tap-headed-attempt1.stdout.log`
- This file: `conductor/tracks/20261212-release-v1-29-0/verification/phase-4.md`

## Deviations

- `README.md:248` and `README.md:300`: stale "candidate verification pending" / "pending release verification" wording recorded precisely in §1.3 with suggested replacement text; **not edited** because README is outside Phase 4 Touches (per brief). Primary to correct at state/integrated sync.
- No other deviations. `gh` read-only access worked (no P4.T2 partial), and both in-Touches drift fixes were made inside `docs/perf-baseline.md` and `docs/release-notes-v1.29.0.md`.

## Notes

- Phase 3 evidence supersedes the plan's older "docs-only expected" CI assumption; all Phase 4 artifacts state the expected `code` tier with CI authoritative.
- The candidate remains `DRAFT`: no tag exists locally or on `origin` (`git tag -l v1.29.0` empty; `git ls-remote --tags origin v1.29.0` returned nothing at phase start), and nothing was deployed, merged, commented, or closed in this phase.

## Primary verification

- Date: 2026-12-12
- Guard: `phase_guard.py` reported `can_squash: true`, no secret violations; it flags `verification/pr-body-draft.md` as a state violation because the script only exempts `phase-*.md`/`integrated.md`, but the file is inside the plan-declared Touches `verification/**` and is the brief-required P4.T3 artifact — manual ownership check passes.
- README drift (subagent-recorded, outside Phase 4 Touches): primary applied the §1.3 suggested wording at `README.md:248` and `README.md:300` ("candidate gate PASS; CI, tag, deploy and live verification pending"), included in the squashed Phase 4 commit as a primary correction. Notes/PRD status remains `DRAFT` — truthful, since tag/deploy/live are tower post-merge steps.
- Issue inventory: independently accepted as recorded (live `gh` read-only returned `[]` open issues; no closure comments needed, nothing closed).
- Own check: `node scripts/validate-docs.js && pnpm check` → exit 0 (5/0; Biome 434 clean) after the README correction. Full `pnpm verify` re-run owned by integrated verification.
- Disposition: accepted. Task commits (`b436cb55`, `c0cd3f67`, `179f5649`) plus the primary README correction squashed into single Phase 4 commit `65dcc5994f2f8987c4c868e2034329a542bc4466`; evidence/draft/plan/metadata committed separately as conductor state.
