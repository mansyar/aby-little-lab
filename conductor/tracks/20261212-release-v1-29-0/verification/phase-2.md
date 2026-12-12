# Phase 2 Verification — README release documentation truth

- Track: `20261212-release-v1-29-0` — Release v1.29.0
- Phase: 2 — README release documentation truth
- Date: 2026-12-12
- Branch: `t3/implement-release-v1-29-0`
- Base commit: `2e8a6909d913265edb1dc7885d1999b9897583ba`
- Head commit (task commit, before this evidence commit): subagent `4dc3ea66` + evidence `2a34c44a`, squashed by primary into `2f71b9833ae6c764e54e47ae5ebc516714f36c09` — `docs(release): add v1.29.0 row to README releases table`
- Result: **verified**

## Summary

`README.md` now carries a dated `v1.29.0` Releases-table row directly above the
`v1.28.0` row, linking to `docs/release-notes-v1.29.0.md`. The Documentation
section link to the same notes, added in Phase 1, was verified present and
accurate and was not duplicated. Because the notes remain `DRAFT` (tag,
verification and deploy pending), the new row mirrors the prior DRAFT-row
wording from the v1.28.0 candidate record (`b99e27e5`): "DRAFT — candidate
verification pending; no CI, tag, deploy or live result claimed;
physical-device smoke remains `SKIPPED — accepted gap`." No FINAL, tagged or
shipped status is claimed anywhere in the row. All sixteen highlights in the
row trace to merged PRs in the Phase 1 inventory (see trace table below), and
`node scripts/validate-docs.js && pnpm check` passes.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| links | `python` inline README markdown-link resolution scan | 0 | 134 markdown links total; 111 unique relative targets; 0 missing file targets. The two `v1.29.0` links both resolve to `docs/release-notes-v1.29.0.md` (Documentation section and new Releases row). Anchor resolution is covered by `validate-docs.js` below. |
| perf-claim scan | `python` numeric performance-pattern scan (`ms`, `kB`, `%`, seconds) over `docs/release-notes-v1.29.0.md` and the new README row | 0 | Notes: exactly 1 hit, line 136 — the `PENDING` headed first-tap gate line citing the 400 ms gate threshold (a threshold, not a measured candidate result; the gate itself is the unchanged gate recorded in `docs/perf-baseline.md`). New README row: 0 numeric performance claims. No measured performance figure is carried forward from any prior candidate record. |
| git history | `git show b99e27e5:README.md` DRAFT-row extraction | 0 | Prior DRAFT Releases row found: tag cell `pending`, highlights ending "DRAFT — candidate verification pending; no CI, tag, deploy or live result claimed; physical-device smoke remains `SKIPPED — accepted gap`." This wording is mirrored in the new row. |
| verification | `node scripts/validate-docs.js && pnpm check` | 0 | `validate-docs.js`: 5 passed, 0 failed (release-note index complete; every relative link resolves and every anchor matches a heading; README/PRD/TDD agree with the game registry; no dangling Conductor paths; living docs state current test-suite truth). `pnpm check` (biome): 434 files checked, no fixes applied. |
| verification (re-run) | `node scripts/validate-docs.js && pnpm check` | 0 | Re-run with this evidence file present: same result (5 passed, 0 failed; biome clean). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-3.1 | README Documentation section links to `docs/release-notes-v1.29.0.md` (FR-3), without duplication | Link present once at `README.md` line 300, added in Phase 1 (commit `2fa126fc`); descriptor truthfully states "pending release verification, tag and deploy" and the accepted-gap device smoke. Link scan found exactly 2 `v1.29.0` links in README (this one plus the new Releases row). | pass |
| AC-3.2 | Releases table carries a dated `v1.29.0` row with accurate highlights and the tag name, mirroring the `v1.28.0` row format, without claiming FINAL/tagged/shipped while the notes are DRAFT | New row at `README.md` line 248: version `v1.29.0`, date `2026-12-12`, highlights enumerating PRs #113–#128 in merge order with a release-notes link, tag cell "`v1.29.0` (pending)". Status sentence mirrors the `b99e27e5` DRAFT row verbatim. | pass |
| AC-3.3 | `node scripts/validate-docs.js` passes (links, anchors, index) | Verification run above: 5 passed, 0 failed, exit 0. | pass |
| P2.T2.1 | Every README highlights claim traces to an archived track or merged PR in the Phase 1 inventory | Trace table below: 16 of 16 row claims mapped to a merged PR and its archived track in the Phase 1 appendix inventory. | pass |
| P2.T2.2 | No unmeasured performance claim in the README row or the notes | Perf-pattern scan above: the row carries no numeric performance claim; the notes carry only the PENDING 400 ms gate-threshold line (a gate, sourced from `docs/perf-baseline.md`, not a measured candidate result). Pre-existing dated historical figures elsewhere in README were not changed by this phase (diff is one added table row). | pass |

## Highlights trace (README row → Phase 1 inventory)

Source inventory: appendix of `conductor/tracks/20261212-release-v1-29-0/verification/phase-1.md`
(first-parent merges `v1.28.0..8f304437`, PRs #113–#128 in merge order; #116 merged before #115).

| # | README row claim | Merged PR | Archived track (Phase 1 inventory) | Notes section in `docs/release-notes-v1.29.0.md` |
|---|---|---|---|---|
| 1 | #113 finalized the v1.28.0 ship record (documentation only) | #113 (`5c461179`) | `20261128-release-v1-28-0` | "PR #113 - v1.28.0 ship record finalized" (line 16) |
| 2 | #114 a parent sticker album in Progress | #114 (`10624212`) | `20261209-sticker-album` | "PR #114 - Parent sticker album in Progress" (line 22) |
| 3 | #116 one gentle suggestion in Learning Progress | #116 (`0de09219`) | `20261209-progress-interpretation` | "PR #116 - One gentle suggestion in Learning Progress" (line 29) |
| 4 | #115 first-run guidance for grown-ups | #115 (`18e071a5`) | `20261209-parent-first-run-guidance` | "PR #115 - First-run guidance for grown-ups" (line 36) |
| 5 | #117 tap-to-place input for drag and trace games | #117 (`c0d4c2b9`) | `20261209-tap-to-place-input` | "PR #117 - Tap-to-place input for drag and trace games" (line 43) |
| 6 | #118 a parallel-safe test workflow (developer-only) | #118 (`bed54a99`) | `20261209-fast-parallel-safe-tests` | "PR #118 - Faster, parallel-safe test workflow" (line 50) |
| 7 | #119 tiered mastery goals beyond the first sticker | #119 (`ca2884d3`) | `20261209-tiered-mastery-goals` | "PR #119 - Tiered mastery goals beyond the first sticker" (line 57) |
| 8 | #120 fresh question pools generated at play time | #120 (`7f8e3e15`) | `20261210-procedural-pools` | "PR #120 - Fresh question pools, generated at play time" (line 64) |
| 9 | #121 Today's picks on the Hub | #121 (`c7fa1633`) | `20261210-todays-picks` | "PR #121 - Today's picks on the Hub" (line 71) |
| 10 | #122 procedural round two for the programming games and fuller pools | #122 (`9f3f841f`) | `20261210-procedural-pools-round-two` | "PR #122 - Procedural round two: programming games and fuller pools" (line 78) |
| 11 | #123 parent Help counts derived from the game registry | #123 (`6a85d19b`) | `20261210-fix-help-truth-drift` | "PR #123 - Parent Help counts now derive from the game registry" (line 85) |
| 12 | #124 a watch-me demonstration for silent or first-round play | #124 (`afc00522`) | `20261210-watch-me-demonstration` | "PR #124 - Watch-me demonstration for silent or first-round play" (line 92) |
| 13 | #125 co-play prompts for grown-up and child | #125 (`a5c36ae4`) | `20261210-co-play-prompts` | "PR #125 - Co-play prompts for grown-up and child" (line 99) |
| 14 | #126 a sticker album children can open themselves | #126 (`63f8c93f`) | `20261210-child-sticker-album` | "PR #126 - A sticker album children can open themselves" (line 106) |
| 15 | #127 a Thinking hub board overlap fix | #127 (`3d88eb47`) | `20261211-thinking-hub-overlap-fix` | "PR #127 - Thinking hub board no longer overlaps the theme chips" (line 113) |
| 16 | #128 hub card tap-through, album contrast and blank Go button fixes | #128 (`85055be6`) | `20261212-hub-card-tap-through-fixes` | "PR #128 - Hub card tap-through, album contrast and blank Go button fixes" (line 120) |

Row-wide claims also traced: "Sixteen PRs since v1.28.0" matches the Phase 1
count of first-parent merges between the `v1.28.0` tag target and the spec
base; the DRAFT status sentence matches the notes header (Status `DRAFT`, tag
pending, device smoke `SKIPPED — accepted gap`) and every Release Verification
line in the notes remaining `PENDING`.

## Evidence paths

- `README.md` line 248 — new dated `v1.29.0` Releases row (task commit `4dc3ea66`)
- `README.md` line 300 — Documentation section link to `docs/release-notes-v1.29.0.md` (Phase 1, verified unchanged)
- `docs/release-notes-v1.29.0.md` — DRAFT notes; unchanged in this phase (no correction needed)
- `conductor/tracks/20261212-release-v1-29-0/verification/phase-1.md` — Phase 1 inventory appendix used as the trace source
- This file: `conductor/tracks/20261212-release-v1-29-0/verification/phase-2.md`

## Deviations

- Tag cell format (`README.md`): the brief asks for the tag name `v1.29.0`
  mirroring the final `v1.28.0` row, and also requires truthful DRAFT wording.
  The cell therefore reads "`v1.29.0` (pending)": it carries the tag name while
  the highlights sentence (mirrored verbatim from the `b99e27e5` DRAFT row)
  explicitly claims no tag. Prior DRAFT rows used a bare `pending` tag cell;
  the combined form satisfies both instructions without implying the tag exists.
- PR #118 descriptor (`README.md`): the row says "a parallel-safe test workflow
  (developer-only)" and omits the word "Faster" from the PR title, so the README
  row carries no unquantified speed wording. The notes heading retains the
  Phase 1 wording; no numeric performance claim appears in either place.

## Notes

- The Phase 1 Documentation-section link was already present and accurate, so
  P2.T1 added only the Releases row; no duplicate link was created.
- `docs/release-notes-v1.29.0.md` required no change in this phase: its header
  status, pending tag, and all-`PENDING` verification lines already match the
  truthful DRAFT wording now mirrored in README. It remains within Touches for
  later phases (verification/tag/deploy flip).
- No other files were changed. Diff for the task commit is one added line in
  `README.md`.
- Physical-device smoke remains `SKIPPED — accepted gap` throughout; nothing in
  this phase claims a tag, CI run, deploy, or live result for v1.29.0.

## Primary verification

- Date: 2026-12-12
- Guard: `phase_guard.py --track 20261212-release-v1-29-0 --phase 2 --phase-base 2e8a6909d913265edb1dc7885d1999b9897583ba --reported-commits 4dc3ea66,2a34c44a --touches "README.md,docs/release-notes-v1.29.0.md"` → `ok: true`, no violations, `can_squash: true` (pre-squash head `2a34c44a`).
- Diff inspection: single added Releases row in `README.md`; DRAFT-pending wording truthful (no FINAL/tag/shipped claim); 16 PR highlights trace to the Phase 1 inventory.
- Own check: `node scripts/validate-docs.js && pnpm check` → exit 0 (validate-docs 5/0; Biome 434 clean).
- Disposition: accepted. Task commits squashed into the single Phase 2 commit by the primary; evidence/plan/metadata committed separately as conductor state.
