# Release v1.29.0 — Implementation Plan

> **How to read this document:** This plan sequences the work to satisfy `spec.md`. It contains phases, tasks, and verification steps. It does not restate requirements — see the spec for `FR-`/`NFR-`/`AC-` IDs. Phase and task IDs (`P1.T1`, …) are stable and referenced by commits, checkpoints, and this track's `metadata.json` progress counts.

**Branch:** `chore/20261212-release-v1-29-0` · **Base:** `master` @ `8f304437a327fae7c9c7709eaad4fd932a64d1e5`

## Phase 1: Version metadata and DRAFT release notes

**Goal:** The candidate reports `1.29.0`, and `docs/release-notes-v1.29.0.md` exists as DRAFT with a parent-facing section for every merged PR since the `v1.28.0` tag.
**Depends on:** Nothing
**Covers:** FR-1, FR-2
**Touches:** `package.json`, `docs/release-notes-v1.29.0.md`, `README.md`
**Verification:** `node scripts/validate-docs.js && pnpm check && pnpm typecheck`
**Status:** verified

### P1.T1 Bump package version to 1.29.0
- [x] Set `package.json` version from `1.28.0` to `1.29.0`; change no other field.
- Subtasks:
  - [x] Confirm the Vite `define` version source reads `package.json` so the built shell embeds `1.29.0` with no second edit.

### P1.T2 Draft DRAFT release notes from the merged-PR inventory
- [x] Create `docs/release-notes-v1.29.0.md` mirroring the `v1.28.0` structure (Status/Tag/Base header showing `DRAFT`, lede, Installation, Release Verification placeholder, Known Issues, no-migration statement, device-smoke `SKIPPED — accepted gap`).
- [x] Inventory merged PRs since the `v1.28.0` tag from git merge history (301 commits; PRs in the #113–#128 era) and write one parent-facing section per PR in merge order; retain the inventory as phase evidence.
- Subtasks:
  - [x] Cross-check the inventory against archived track metadata so no merged track PR is missed or double-counted.

## Phase 2: README release documentation truth

**Goal:** `README.md` points at the new notes and carries the dated `v1.29.0` row.
**Depends on:** Phase 1
**Covers:** FR-3
**Touches:** `README.md`, `docs/release-notes-v1.29.0.md`
**Verification:** `node scripts/validate-docs.js && pnpm check`
**Status:** verified

### P2.T1 Add the Documentation link and Releases row
- [x] Add the v1.29.0 notes to the README Documentation section.
- [x] Add a dated `v1.29.0` row to the Releases table with accurate highlights and the tag name.

### P2.T2 Record link evidence
- [x] Verify every README link resolves and each highlights claim traces to an archived track or merged PR in the Phase 1 inventory; record the check as phase evidence.
- Subtasks:
  - [x] No unmeasured performance claim appears in the README or notes.

## Phase 3: Release-candidate verification and performance baseline

**Goal:** The final candidate passes the full gate and the headed first-tap refresh; perf-baseline living figures (including the shell bundle figure) come from the candidate.
**Depends on:** Phase 2
**Covers:** FR-4, FR-5, NFR-2, NFR-4
**Touches:** `scripts/measure-first-tap.mjs`, `docs/perf-baseline.md`, `docs/release-notes-v1.29.0.md`, `conductor/tracks/20261212-release-v1-29-0/verification/**`
**Verification:** `pnpm verify`, plus the headed run `TAP_HEADED=1 TAP_INERT_IDLE=1 node scripts/measure-first-tap.mjs --with-preview --json --warm-aware --samples 10` (50 cold / 0 warm, worst cold ≤400 ms)
**Status:** verified

### P3.T1 Run the full gate on the final candidate and retain the log
- [x] Run `pnpm verify` (check, typecheck, tests, coverage, build, bundle/module-size/texture/PWA/docs validators) on the final candidate; retain the raw log under `verification/`.
- [x] Record the measured shell bundle figure from the build/validator output as phase evidence.
- Subtasks:
  - [x] One vitest worker-crash rerun is permitted; a repeat failure blocks the phase.

### P3.T2 Run the headed first-tap refresh
- [x] Run the headed measurement with `--samples 10` (50 cold / 0 warm); confirm worst cold ≤400 ms.
- [x] Retain the raw measurement JSON under `verification/`; sync `scripts/measure-first-tap.mjs` only if the harness drifted from the documented procedure.
- Subtasks:
  - [x] If the shell bundle measured at P3.T1 exceeds 190 kB, capture a roadmap follow-up row for the ongoing watch; the release proceeds while the 200 kB gate passes.

### P3.T3 Confirm the browser-journey roster
- [x] Record the journeys matrix roster that CI must pass for the release PR (or the docs-only classification if CI skips browser jobs) as phase evidence; CI output remains authoritative.

### P3.T4 Refresh perf-baseline living figures and the notes verification facts
- [x] Add the dated v1.29.0 candidate section to `docs/perf-baseline.md` and update living figures from the P3.T1/P3.T2 measurements (including the shell bundle figure); do not rewrite historical sections.
- [x] Fill the Release Verification section of the notes with measured facts (status stays `DRAFT`).

## Phase 4: Review readiness, PR body, and merge/issue runbook preparation

**Goal:** The candidate is review-ready and PR-ready; no merge, issue closure, or tag mutation happens in this phase.
**Depends on:** Phase 3
**Covers:** FR-6, FR-7, NFR-1, NFR-3, NFR-5
**Touches:** `docs/release-notes-v1.29.0.md`, `docs/perf-baseline.md`, `conductor/tracks/20261212-release-v1-29-0/verification/**`
**Verification:** `pnpm verify && node scripts/validate-docs.js`
**Status:** verified

### P4.T1 Cross-check notes, baseline, and README against the candidate
- [x] Reconcile the Phase 1 inventory, the notes sections, the README row, and the perf-baseline against the final candidate diff; fix any drift in-branch.

### P4.T2 Build the open-issue closure inventory
- [x] List every currently open issue whose fix shipped in this release from live issue state, with the fixing PR per issue; prepare the evidence comment text for each. Close nothing in this phase.

### P4.T3 Prepare the strict-review evidence pack and PR body
- [x] Record the strict-review evidence pack (diff summary, gate results, first-tap facts, known gaps) under `verification/`.
- [x] Draft the PR body titled `chore(release): ship v1.29.0` with changelog link, test plan, and risk notes (expected CI tier per Phase 3 evidence: code tier, CI authoritative).

### P4.T4 Record the merge, closure, and tag runbook boundaries
- [x] Record in phase evidence: merge only after the user answers "Merge now" (tower asks at `awaiting-merge`), the configured merge method, branch cleanup steps, and the prepared issue-closure comments.
- Subtasks:
  - [x] Confirm no production source, asset, dependency, or schema file changed across the whole candidate diff.

## Phase 5: Post-merge ship runbook (no external mutation in this phase)

**Goal:** Every post-merge step is written down with its evidence check; this phase performs no merge, closure, tag, or deploy.
**Depends on:** Phase 4
**Covers:** FR-8, FR-9, NFR-5
**Touches:** `docs/release-notes-v1.29.0.md`, `conductor/tracks/20261212-release-v1-29-0/verification/**`
**Verification:** `node scripts/validate-docs.js && pnpm check`, plus confirmation that tag `v1.29.0` is absent both locally and on the remote
**Status:** verified

### P5.T1 Write the issue-closure procedure
- [x] Record the exact closure comments (fixing PR + release evidence per issue from P4.T2) and the order: close only after the release merge lands.

### P5.T2 Write the authorized tag, deploy, and live-verification procedure
- [x] Record: separate tag authorization → fetch `master`, verify clean tree and tag absence → create the annotated tag once on the release merge commit → push → watch tag CI (`Quality Gates`, `Browser Journeys` per classification) and `Deploy to Coolify` → live checks (HTTP 200, shell hash, embedded `1.29.0`, `sw.js`, manifest).

### P5.T3 Write the FINAL flip and rollback procedure
- [x] Record the `DRAFT` → `FINAL` notes flip (docs/Conductor-only exception commit) and re-running `node scripts/validate-docs.js` after it.
- [x] Record rollback: before tagging, revert the release branch commits; after tagging, never move the tag — fix forward with a patch release.

## Post-merge execution runbook

Executed by the tower after the implementation loop reports `awaiting-merge`. Each step needs its recorded evidence; the two go-aheads are asked separately and never inferred from each other.

1. Tower asks the user "Merge now?" at `awaiting-merge`. On an explicit yes, issue the merge decision (`expect=merged,cleaned`); merge PR `chore(release): ship v1.29.0` with the configured merge method, verify `MERGED` from live PR state, and delete the local and remote release branches (implementation executes cleanup steps and sends the `merged` then `cleaned` reports).
2. Close every inventoried shipped-fix issue as completed with its prepared evidence comment.
3. Ask for separate tag authorization. Do not infer it from the merge go-ahead.
4. `git fetch origin`; verify `master` contains the release merge commit, the tree is clean, and tag `v1.29.0` is absent locally and on the remote.
5. Create the annotated `v1.29.0` tag on the release merge commit with the standard release message and push it once. Never force-push or move an existing tag.
6. Watch tag CI (`Quality Gates`, `Browser Journeys` per the docs-only classification) and `Deploy to Coolify` to green. Verify the live URL: HTTP 200, release shell hash, embedded `1.29.0`, `sw.js`, and web manifest present.
7. Flip the release notes `DRAFT` → `FINAL` (docs/Conductor-only exception), re-run `node scripts/validate-docs.js`, and confirm `git status` is clean.

## Rollback Strategy

- **Before tagging:** revert the release commits on `master` (docs/version-only diff; no data or runtime migration to undo) and delete the release branch.
- **After tagging:** never move or delete the published tag. Fix forward with a patch release; update the notes' Known Issues if the defect is user-visible.
- **Failed deploy:** if Coolify or live checks fail after tagging, keep the notes `DRAFT`, record the failure evidence, and fix forward; do not retag.
