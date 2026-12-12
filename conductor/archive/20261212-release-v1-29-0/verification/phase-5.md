# Phase 5 Evidence — Post-merge ship runbook (no external mutation in this phase)

- Track: `20261212-release-v1-29-0` — Release v1.29.0
- Phase: 5
- Date: 2026-12-12
- Branch: `t3/implement-release-v1-29-0`
- Phase base: `db152e4e0546732a6914ec9c1ea5fef7052988d8`
- Head at gate: `bbe33f7840a40a669ec028314766e0b14cc072a6` (evidence commit follows after the gate)
- Subagent commits: `bbe33f78` (P5.T1–P5.T3 post-merge ship runbook in the release notes); this evidence file is committed separately.

## Result

Verified. All three procedures are written down with an evidence check per step; the gate passed at head `bbe33f78` after this file was written, and `v1.29.0` remains absent locally and on the remote. No merge, closure, tag, push, or deploy was performed.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Tag absence (read-only) | `git tag -l v1.29.0` | 0 | No output — no local `v1.29.0` tag |
| Tag absence (read-only) | `git ls-remote --tags origin v1.29.0` | 0 | No output — no remote `v1.29.0` tag on `origin` |
| Gate (Phase 5) | `node scripts/validate-docs.js && pnpm check` | 0 | validate-docs: 5 passed, 0 failed (index complete, links/anchors resolve, README/PRD/TDD agree with GAME_REGISTRY, no dead Conductor paths, living docs state current test-suite truth); biome check: 434 files, no fixes |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-8 | Annotated `v1.29.0` tag created only after merge and a separate explicit tag authorization; existing tags never moved | §2 procedure (separate authorization → fetch/clean/tag-absence → one annotated tag on the release merge commit → push once); tag-absence outputs below | PASS (runbook only — no tag created in this phase) |
| FR-9 | Tag CI and `Deploy to Coolify` pass; live checks (HTTP 200, shell hash, embedded `1.29.0`, `sw.js`, manifest); notes then flip `DRAFT` → `FINAL` | §2 steps 4–5 and §3 step 1 procedures | PASS (runbook only — execution pending post-merge) |
| NFR-5 | Every external mutation gated by recorded go-aheads; rollback before tagging is a documented revert, never a tag move | §1–§3 procedures; separate merge/tag authorizations never inferred from each other | PASS |
| AC-8 | Annotated `v1.29.0` tag on the release merge commit on the remote, only after separate tag authorization; no existing tag moved | §2 procedure; Phase 5 tag absence confirms nothing exists yet to collide | RUNBOOK ONLY — pending post-merge authorization (correctly not claimed) |
| AC-9 | Tag CI and `Deploy to Coolify` pass; live URL 200 with release shell hash, embedded `1.29.0`, `sw.js`, manifest; notes `FINAL` | §2 steps 4–5, §3 step 1 | RUNBOOK ONLY — pending post-merge authorization (correctly not claimed) |
| P5.T1 | Issue-closure procedure recorded (order + evidence-comment format + source inventory) | §1 | PASS |
| P5.T2 | Authorized tag, deploy, and live-verification procedure recorded | §2 | PASS |
| P5.T3 | FINAL flip and rollback procedure recorded | §3 | PASS |

## 1. P5.T1 — Issue-closure procedure

Source inventory: Phase 4 §2 live read-only inventory (`gh issue list --state open --limit 200`) was **empty — zero open issues** in `mansyar/aby-little-lab`; the only closed issue was #108 (v1.28.0-era, already closed), and no `Closes #`/`Fixes #`/`Resolves #` trailers exist in `v1.28.0..8f304437`. **No prepared closure comments exist**, because there is nothing to close. The procedure therefore makes re-inventory at merge time the check.

| Step | Action | Evidence check |
|---|---|---|
| 1 | Verify the release merge has landed before closing anything: live PR state `MERGED` for `chore(release): ship v1.29.0` and the merge commit an ancestor of `master` | Recorded live PR state and merge commit |
| 2 | Re-inventory open issues read-only at merge time: `gh issue list --state open --limit 200 --json number,title,url,labels,body`; compare against the Phase 4 §2 inventory (`[]`) | Recorded live list; any addition since Phase 4 is the closure candidate set |
| 3 | For each open issue whose fix shipped in this release, post the evidence comment (format below) with that issue’s fixing PR and the release evidence substituted | Recorded comment URL per issue |
| 4 | Close each such issue as completed, only after its evidence comment is posted; never close without evidence (FR-7) | Recorded closed state per issue |
| 5 | If the re-inventory is still empty, close nothing and record the empty inventory itself as the closure evidence | Recorded empty live list |

Evidence comment format (per issue):

> Fixed by #<fixing-pr> and shipped in v1.29.0 (release PR #<release-pr>). Release evidence: <merged release PR; annotated v1.29.0 tag target; FINAL release notes>. Closing as completed after the release merge.

## 2. P5.T2 — Authorized tag, deploy, and live-verification procedure

| Step | Action | Evidence check |
|---|---|---|
| 1 | Obtain a **separate** tag authorization, asked by the tower after the merge. Never infer it from the merge go-ahead; stop if absent | Recorded explicit tag go-ahead, distinct from the "Merge now" record |
| 2 | `git fetch origin`; verify `master` contains the release merge commit; verify a clean tree (`git status --short` empty); verify tag absence both locally (`git tag -l v1.29.0` empty) and remotely (`git ls-remote --tags origin v1.29.0` empty). Stop on any collision; never move an existing tag | Recorded outputs of every command in this step (Phase 5 preflight outputs below are the baseline; this check is repeated at tag time) |
| 3 | Create the annotated `v1.29.0` tag **once**, on the release merge commit, with the standard release message; push it **once**. Never force-push, move, delete, or recreate it | Recorded tag object peeling to the release merge commit; single push observed |
| 4 | Watch tag CI and `Deploy to Coolify` to green. Roster follows the classification CI computes at tag time — **per classification, CI authoritative** (see classification note below). Expected `code`-tier roster: `Quality Gates`; `Browser Journeys (shard 1 of 2)` and `(shard 2 of 2)`; `Browser Journeys (engine webkit)`, `(engine firefox)`, `(engine mobile-chromium)`; rollup `Browser Journeys`; plus tag-only `Deploy to Coolify` (needs `Quality Gates`, master-lineage guard) | Recorded tag-run URL/ID with green `Quality Gates`, `Browser Journeys` per classification, and `Deploy to Coolify` |
| 5 | Live checks against the production URL: root returns HTTP 200; served shell hash equals the local build hash from the tag (candidate shell measured in Phases 3–4: `index-sLckoyDZ.js`, 191.9 kB — served filename/hash to be confirmed equal at the ship gate); served shell embeds `1.29.0`; `sw.js` returns HTTP 200 and names the served shell; web manifest returns HTTP 200 | Recorded live URL observations: status codes, served shell filename/hash comparison, embedded-version hit, `sw.js` shell reference, manifest identity |

**Classification note (superseded plan wording):** the plan's Post-merge execution runbook step 6 says tag CI runs "`Browser Journeys` per the docs-only classification". That wording is **superseded by Phase 3/4 evidence**: the release PR is expected at the `code` tier because the diff includes `package.json` and `scripts/measure-first-tap.mjs` outside the documentation-only pattern. For the **tag push**, the tier is whatever CI computes at tag time per `.github/workflows/ci.yml` (tag trigger `v[0-9]+.[0-9]+.[0-9]+`) and `.github/actions/classify-change/action.yml` — for a tag push there is no PR base SHA, so the classifier falls through to `code`, and in all cases the tier and roster CI reports are authoritative. Record the classification CI actually reports; do not claim a browser run CI skipped, and do not claim a docs-only skip CI did not take.

## 3. P5.T3 — FINAL flip and rollback procedure

| Step | Action | Evidence check |
|---|---|---|
| 1 | Only after step 4–5 ship evidence exists (green tag CI + `Deploy to Coolify` + live checks), flip `docs/release-notes-v1.29.0.md` from `DRAFT` to `FINAL`: Status line, Tag line recording the annotated tag target, and the pending Release Verification bullet replaced with actual run IDs and live results; physical-device smoke stays `SKIPPED — accepted gap`. This is a docs/Conductor-only exception commit on `master` after the merge, made by the tower — no runtime code, assets, dependencies, schema, or tag change | Recorded commit diff limited to documentation/Conductor files |
| 2 | Re-run `node scripts/validate-docs.js` after the flip and confirm a clean tree (`git status --short` empty) | Recorded exit 0 output and empty status |
| 3 | **Rollback before tagging:** revert the release commits on `master` (docs/version-only diff; no migration or runtime behaviour to undo) | Recorded revert commit(s) |
| 4 | **Rollback after tagging:** never move, delete, or force-push the published `v1.29.0` tag. Fix the defect forward with a patch release; update the notes' Known Issues if the defect is user-visible | Recorded patch-release track/PR; tag object unchanged |
| 5 | **Failed deploy or live mismatch after tagging:** keep the notes `DRAFT`, record the failure evidence, and fix forward; do not retag | Recorded failure evidence; notes still `DRAFT` |

## Tag-absence verification (Phase 5, read-only)

Recorded exactly as run during this phase (no tag was created, pushed, moved, or deleted):

```text
$ git tag -l v1.29.0
(no output)   exit 0

$ git ls-remote --tags origin v1.29.0
(no output)   exit 0
```

Conclusion: `v1.29.0` is absent locally and on `origin`. The runbook (§2 step 2) requires this preflight to pass again immediately before the authorized tag.

## Evidence paths

- `docs/release-notes-v1.29.0.md` — DRAFT notes with the new `Post-merge Ship Runbook` section (`bbe33f78`); Status remains `DRAFT`, Tag remains `v1.29.0 (pending — not yet tagged)`, Known Issues section unchanged
- `conductor/tracks/20261212-release-v1-29-0/verification/phase-4.md` — §2 issue inventory (empty), §3 expected `code`-tier CI roster, §4 runbook boundaries carried into §1–§2 above
- `conductor/tracks/20261212-release-v1-29-0/verification/phase-3.md` — candidate gate and first-tap evidence behind the expected tier and shell figure
- `conductor/archive/20261128-release-v1-28-0/verification/phase-5.md` — precedent format for the runbook section and tag-absence preflight
- This file: `conductor/tracks/20261212-release-v1-29-0/verification/phase-5.md`

## Deviations

None. The plan runbook step-6 "docs-only classification" wording is flagged as superseded in §2, per brief and Phase 4 evidence; that is a recorded correction to expected behaviour, not a deviation from the phase contract.

## Notes

- No external mutation occurred in this phase: no merge, issue comment or closure, tag, push, or deploy. The only network use was the read-only `git ls-remote` tag check.
- The notes remain `DRAFT` with Tag `v1.29.0 (pending — not yet tagged)`; AC-8/AC-9 are runbook-only until the tower executes §1–§3 post-merge under the two separate go-aheads.
- The shell figure the live check must match is the Phase 3/4 candidate measurement (`index-sLckoyDZ.js`, 191.9 kB); the served shell filename/hash is confirmed against the live build at the ship gate, per the notes' Installation section.

## Primary verification

- Date: 2026-12-12
- Guard: `phase_guard.py` → `ok: true`, `can_squash: true`, no secret or state violations (only `docs/release-notes-v1.29.0.md` + this evidence file changed, both in Touches).
- Own checks: `node scripts/validate-docs.js && pnpm check` → exit 0 (5/0; Biome 434 clean).
- Tag absence independently re-confirmed by primary: `git tag -l v1.29.0` empty (exit 0) and `git ls-remote --tags origin v1.29.0` empty (exit 0).
- Disposition: accepted. Task commits (`bbe33f78`, `af2f6b64`) squashed into single Phase 5 commit `1308fcb530b98d6c6b67f43ae2c8b6dbd9eb5685`; evidence/plan/metadata committed separately as conductor state.
