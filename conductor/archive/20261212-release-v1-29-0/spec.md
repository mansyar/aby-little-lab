# Release v1.29.0 — Specification

> **How to read this document:** This specification is the source of truth for what this track delivers. It defines goals, scope, requirements, and acceptance criteria. It does not contain implementation steps, file paths for proposed code, or task checklists — those live in `plan.md`. Requirement IDs (`FR-`, `NFR-`, `AC-`) are stable: later documents reference them by ID.

## Overview

Ship every track merged since `v1.28.0` as **v1.29.0** through the existing tag-gated deployment path: the December wave (child sticker album, first-run parent guidance, progress interpretation, tap-to-place input, fast parallel-safe tests, tiered mastery goals, procedural pools and round two, Today's picks, watch-me demonstration, co-play prompts) and the two roadmap bugfixes RM-36 (Thinking hub board overlap, PR #127) and RM-37 (hub card tap-through, album contrast, blank Go button, PR #128). The release changes no runtime behavior; it versions, documents, verifies, tags, and deploys the already-merged, already-reviewed work.

## Problem Statement

`master` sits 301 commits beyond the `v1.28.0` tag (2026-11-30), and `package.json` still reports `1.28.0`. The deployed build therefore does not serve any December feature — nor the two visible hub fixes families hit daily — while the repository, the release notes, and the live app disagree about what shipped. Until the tag moves, merged work is invisible to users and unverifiable as a release candidate.

## Goals

- Publish v1.29.0 on merged `master` and deploy it through the tag-gated Coolify path. **Metric:** annotated `v1.29.0` tag on the release merge commit; tag CI and `Deploy to Coolify` pass; the live URL serves the release shell and reports version `1.29.0`.
- Keep the release record truthful and complete. **Metric:** `DRAFT` → `FINAL` release notes with one section per merged PR since `v1.28.0` in merge order; README links and the dated Releases row resolve; `node scripts/validate-docs.js` passes; every open issue whose fix shipped in this release is closed with evidence.
- Preserve existing quality gates. **Metric:** full configured gate (`pnpm verify`) exits 0 on the final candidate; headed first-tap refresh reports 50 cold / 0 warm samples with worst cold ≤400 ms; browser journeys pass in CI.
- Measure the shell bundle on the release candidate. **Metric:** the measured shell bundle figure is recorded in `docs/perf-baseline.md` living figures at Phase 3, settling the deferred 191.7 kB watch item against the 200 kB gate.
- Keep the runtime diff behavior-neutral. **Metric:** no production source, asset, dependency, schema, or storage change.

## Scope

### In Scope
- Bump package version to `1.29.0` (minor: feature-bearing since `v1.28.0`, no breaking change).
- Create `docs/release-notes-v1.29.0.md` covering every merged PR since the `v1.28.0` tag in merge order (inventory derived from git history at Phase 1), structured like `docs/release-notes-v1.28.0.md`.
- Update `README.md` with the Documentation link and a dated `v1.29.0` Releases row.
- Refresh `docs/perf-baseline.md` with a dated v1.29.0 candidate section and living figures measured from the candidate, including the shell bundle figure and the headed first-tap refresh.
- Run the full configured verification gate and record raw evidence for the final candidate and the headed first-tap refresh.
- Open the release PR against `master` with the standard body, pass strict review, and merge only after the user explicitly answers "Merge now" (asked by the tower at `awaiting-merge`).
- Close every open issue whose fix shipped in this release, with evidence comments (inventory built at Phase 4; no issue numbers assumed).
- After merge and a separate explicit tag authorization: create and push the annotated `v1.29.0` tag, verify tag CI and the Coolify deployment, verify the live site, then flip the release notes from `DRAFT` to `FINAL`.
- Record the device-smoke gap explicitly in the notes (`SKIPPED — accepted gap`), matching the `v1.28.0` precedent.

### Out of Scope
- Any new game, UI, asset, dependency, schema, storage, or configuration change.
- Store/native channels, signing/notarization uploads, or non-web artifacts.
- Physical-device smoke testing (recorded as an accepted gap, not performed).
- Pulling unrelated roadmap work into the release (RM-21 December sweep, RM-29 CI retry, RM-41 product.md drift fix stay separate items).
- Rewriting or force-moving any existing tag.

## Requirements

### Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1 | The release candidate reports version `1.29.0` in `package.json` and in the built shell (Vite define), with no other `package.json` fields changed. | must |
| FR-2 | `docs/release-notes-v1.29.0.md` follows the established structure (Status/Tag/Base header, lede, Installation, Release Verification, Known Issues), covers every merged PR since the `v1.28.0` tag in merge order with parent-facing sections, records no migration, and stays `DRAFT` until the ship gate passes. | must |
| FR-3 | `README.md` links the v1.29.0 notes from the Documentation section and carries a dated `v1.29.0` Releases row with accurate highlights and tag. | must |
| FR-4 | `docs/perf-baseline.md` gains a dated v1.29.0 candidate section and living figures measured from the final candidate, including the shell bundle figure; historical sections are not rewritten. | must |
| FR-5 | The final candidate passes the full configured gate (`pnpm verify`), the headed first-tap refresh, and the browser journeys in CI; raw verification and measurement evidence is retained under the track's `verification/` directory. | must |
| FR-6 | The candidate passes strict `conductor-review` with no unresolved must-fix findings; the PR targets `master`, required CI is green, and it merges only after the user explicitly answers "Merge now" (the tower asks at `awaiting-merge`; no silent merge). | must |
| FR-7 | Every open issue whose fix shipped in this release is closed as completed with a comment linking the fixing PR and the release evidence; the close list is inventoried from live issue state at Phase 4 and no issue is closed without evidence. | must |
| FR-8 | After merge and a separate explicit tag authorization, an annotated `v1.29.0` tag is created on the release merge commit and pushed; existing tags are never moved. | must |
| FR-9 | Tag CI and `Deploy to Coolify` pass; live checks confirm HTTP 200, the release shell hash, the embedded `1.29.0` version, `sw.js`, and the web manifest; the release notes then flip from `DRAFT` to `FINAL`. | must |

### Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | No production code, asset, dependency, schema, or storage behavior changes; the diff is version metadata, documentation, and verification artifacts only. |
| NFR-2 | Perf-baseline living figures must match the final candidate build; no copied-forward numbers without a measured candidate. |
| NFR-3 | The release PR description carries the changelog link, test plan, and risk notes; CI status is recorded before any merge decision. |
| NFR-4 | Existing budgets remain enforced by the gate: shell/asset bundle ≤200 kB, module-size and texture validators green, coverage thresholds (lines 95 / functions 88 / branches 85 / statements 90) met. |
| NFR-5 | Every external mutation (merge, issue closure, tag push, notes FINAL flip) is gated by the recorded user go-aheads in FR-6 and FR-8; rollback before tagging is a documented revert, never a tag move. |

## Acceptance Criteria

| ID | Criterion | Maps to |
|----|-----------|---------|
| AC-1 | `package.json` reports `1.29.0`; the built shell embeds `1.29.0`; `git diff` shows no other `package.json` field changes. | FR-1 |
| AC-2 | `docs/release-notes-v1.29.0.md` exists, stays `DRAFT` until the ship gate, and contains a parent-facing section for every merged PR since the `v1.28.0` tag, in merge order. | FR-2 |
| AC-3 | `README.md` Documentation links the v1.29.0 notes and the Releases table carries a dated `v1.29.0` row; `node scripts/validate-docs.js` passes. | FR-3 |
| AC-4 | `docs/perf-baseline.md` carries a dated v1.29.0 candidate section whose living figures (including the shell bundle figure) match the measured candidate. | FR-4 |
| AC-5 | `pnpm verify` exits 0 on the final candidate; the headed first-tap run reports 50 cold / 0 warm samples with worst cold ≤400 ms; browser journeys pass in CI; raw logs and measurement JSON are retained. | FR-5 |
| AC-6 | Strict review records PASS or PASS WITH FINDINGS with must-fix findings resolved; the PR targets `master` with required checks green; the user's explicit "Merge now" is recorded before merge. | FR-6 |
| AC-7 | Every inventoried shipped-fix issue is closed with an evidence comment (fixing PR + release); no other issue is closed by this track. | FR-7 |
| AC-8 | An annotated `v1.29.0` tag exists on the release merge commit on the remote, created only after separate tag authorization; no existing tag was moved. | FR-8 |
| AC-9 | Tag CI and `Deploy to Coolify` pass; live URL returns 200 with the release shell hash, embedded `1.29.0`, `sw.js`, and manifest; release notes status is `FINAL`. | FR-9 |

## Edge Cases

- **Tag collision:** if `v1.29.0` already exists locally or on the remote at tag time, stop and report; never force-push or move a tag.
- **CI failure on the release PR:** fix only release-candidate issues (version/docs) in-branch; never weaken gates, thresholds, or validators to go green.
- **Vitest worker crash:** one rerun is permitted (standing `workflow.md` rule); a repeat failure blocks the release.
- **Docs-only CI classification:** the release diff is documentation plus a version bump, so CI may classify the PR as docs-only and skip browser jobs. Record the classification; rely on the already-green code PRs and the required Quality Gates job rather than claiming a new browser run.
- **First-tap regression:** a worst-cold sample over 400 ms blocks flipping notes to `FINAL` until investigated; p95-only overruns are report-only with a follow-up roadmap row.
- **Deploy or live mismatch:** if Coolify fails or the live shell hash/version does not match the release, stop, record evidence, and do not flip the notes to `FINAL`.
- **Device smoke:** not performed; the notes record `SKIPPED — accepted gap` exactly as `v1.28.0` did.

## Dependencies

### Internal
- RM-34 mapped dependencies (both archived complete, merges are ancestors of base `master` @ `8f304437a327fae7c9c7709eaad4fd932a64d1e5`): `20261211-thinking-hub-overlap-fix` (PR #127) and `20261212-hub-card-tap-through-fixes` (PR #128).
- Every other track merged since the `v1.28.0` tag (301 commits; inventoried from git merge history at Phase 1 — expected PRs in the #113–#128 era).

### External
- GitHub pull-request and issue permissions; repository branch-protection checks (`Quality Gates`, `Browser Journeys`).
- Coolify tag webhook and deploy secrets for the production app.
- A headed-browser environment for the first-tap measurement refresh.
- Explicit user go-aheads: "Merge now" before merge (FR-6) and a separate authorization before tagging (FR-8), each asked by the tower at its gate.

## Open Questions & Assumptions

- **Question:** none blocking. Merge and tag go-aheads are procedural gates recorded in FR-6/FR-8 and the plan's post-merge runbook, not open requirements questions.
- **Assumption:** a minor bump is correct — feature-bearing content since `v1.28.0` with no breaking change
- **Assumption:** the device-smoke gap stays `SKIPPED — accepted gap`, matching the `v1.28.0` precedent
- **Assumption:** no unrelated Phase 6 debt (RM-21 sweep, RM-29 CI retry, RM-41 doc-truth) is pulled into this release
- **Assumption:** the Coolify tag path remains the production source of truth (no manual deploy step)
- **Assumption:** the autonomous loop stops at `awaiting-merge`; the Phase 5 runbook and the tag/deploy/FINAL steps are executed by the tower after merge under the separate go-aheads
- **Assumption:** if the measured shell bundle lands above 190 kB (still within the 200 kB gate), the watch continues as a roadmap follow-up captured during implementation; it does not block the release while the gate passes

## References

- `docs/release-notes-v1.28.0.md` — the established notes structure this release mirrors
- `conductor/archive/20261128-release-v1-28-0/spec.md` and `plan.md` — the precedent release track
- `docs/perf-baseline.md` — living figures and the first-tap procedure
- `conductor/roadmap.md` — RM-34 row (Now, high, depends on RM-36/RM-37)
- PR #127 (`20261211-thinking-hub-overlap-fix`) and PR #128 (`20261212-hub-card-tap-through-fixes`) — the mapping dependencies landed by this release
