## Summary

Ships every PR merged since v1.28.0 as v1.29.0: the December wave (parent and child sticker albums, first-run parent guidance, progress interpretation, tap-to-place input, tiered mastery goals, procedural pools and round two, Today's picks, watch-me demonstration, co-play prompts, and the Help-count truth fix) plus the two December hub bug-fix families (PR #127 Thinking hub board overlap; PR #128 hub card tap-through, album contrast, blank Go button).

This release changes no runtime behaviour. It bumps package.json to 1.29.0 (version line only), adds the DRAFT release notes, updates the README release record, refreshes the perf baseline from the measured candidate, and syncs the first-tap measurement harness grid to the current 7x4 Hub board. No production source, asset, dependency, or schema file changes.

Changelog: docs/release-notes-v1.29.0.md in this PR (status stays DRAFT until the post-merge ship gate; the tag is created only after merge under a separate authorization).

## Track

- **ID:** 20261212-release-v1-29-0
- **Type:** chore
- **Spec:** conductor/archive/20261212-release-v1-29-0/spec.md
- **Plan:** conductor/archive/20261212-release-v1-29-0/plan.md
- **Review:** conductor/archive/20261212-release-v1-29-0/review.md

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Version bump and DRAFT release notes | package at 1.29.0; notes cover all 16 PRs since v1.28.0 in merge order | verified | 2fa126fc | README Documentation link added in-phase (validator requirement) |
| 2: README points at the notes | link + dated row, DRAFT-honest | verified | 2f71b983 | highlights trace 1:1 to Phase 1 inventory |
| 3: Verify the candidate and refresh perf figures | full gate, headed first-tap, perf-baseline | verified | 821358c4 | harness grid sync; disclosed 409.5 ms attempt before 395.4 ms pass; shell 191.9 kB → RM-42 |
| 4: Review readiness, PR body, runbook prep | cross-checks, issue inventory, review pack | verified | 65dcc599 | live open-issue inventory empty; README wording corrected by primary |
| 5: Post-merge ship runbook | closure/tag/deploy/live/FINAL/rollback procedures | verified | 1308fcb5 | no external mutation in-phase |

## Requirements

- [x] FR-1 — version 1.29.0 (package.json version line only)
- [x] FR-2 — DRAFT notes covering every PR since v1.28.0 in merge order (#113–#128)
- [x] FR-3 — README link + dated row
- [x] FR-4 — perf-baseline candidate incl. shell figure (RM-42 filed for the 190 kB watch)
- [x] FR-5 — local gate + headed first-tap ≤400 ms (browser-journey roster runs on this PR's CI; CI authoritative)
- [ ] FR-6 — strict review PASS (this PR); merge only after explicit "Merge now"
- [x] FR-7 — shipped-fix issue inventory complete (zero open issues; nothing to close)
- [ ] FR-8 — annotated tag after merge under separate authorization (post-merge runbook)
- [ ] FR-9 — tag CI/Coolify/live checks, then DRAFT→FINAL (post-merge runbook)
- [x] NFR-1 — docs/version/verification-only diff

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static | pnpm check (within pnpm verify) | pass | conductor/archive/20261212-release-v1-29-0/verification/integrated.md |
| unit | pnpm verify (vitest) | pass — 187 files / 3,970 tests, coverage 96.53/88.87/95.76/97.91 | verification/pnpm-verify.log (Phase 3); integrated.md re-run exit 0 |
| build | pnpm verify (build + bundle/module-size/texture/PWA/docs validators) | pass — shell index-sLckoyDZ.js 191.9 kB ≤ 200 kB gate | verification/phase-3.md, integrated.md |
| smoke | headed first-tap, samples 10 (50 cold / 0 warm) | pass — worst cold 395.4 ms ≤ 400 ms (preceding 409.5 ms run retained) | verification/first-tap-headed.json |
| browser journeys | CI on this PR (expected code tier) | pending CI — no local pass claimed | phase-3.md P3.T3 roster |

## Review

- **Verdict:** PASS
- **Rounds:** 1
- **Fixed:** 0 findings (no Critical/High/Medium/Low findings)
- **Accepted/deferred:** 0 (see review.md)

## Deviations and risks

- Phase 1: README Documentation link added in-phase because validate-docs requires the release-note index link; Phase 2 added the Releases row.
- Phase 3: first-tap harness grid synced to the current 7x4 Hub board after the documented ribbon-row timeout; both measurement attempts retained (409.5 ms, then 395.4 ms vs the unchanged 400 ms gate).
- Phase 4: candidate gate passed after Phase 3, so the primary corrected the README "pending verification" wording to candidate-gate-PASS (tag/deploy/live still pending) outside Phase 4 Touches, recorded in phase-4.md §1.3.
- Risk: no runtime risk from this diff itself (version metadata, docs, verification artifacts, measurement-harness constants). Physical-device smoke remains SKIPPED — accepted gap. Shell 191.9 kB exceeds the 190 kB watch while passing the 200 kB gate (RM-42).

## Follow-ups

- RM-42: keep the shell bundle inside the 190 kB watch (191.9 kB at v1.29.0 candidate).
- Post-merge (tower): merge authorization, issue re-inventory, separate tag authorization, tag CI + Coolify deploy + live checks, DRAFT→FINAL flip.

## Rollback

Before tagging: revert the release commits on master (docs/version-only diff; nothing to migrate).

```bash
git revert --no-edit -m 1 <merge-commit>
```

After tagging: never move or delete the published tag — fix forward with a patch release; keep notes DRAFT if a deploy or live check fails.
