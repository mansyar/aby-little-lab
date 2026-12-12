# Phase 1 Verification — Version metadata and DRAFT release notes

- Track: 20261212-release-v1-29-0 — Release v1.29.0
- Phase: 1
- Date: 2026-12-12
- Branch: t3/implement-release-v1-29-0
- Phase base: 3e1ad0d470ad0ee115aeea00b698f979b2fd332e
- Head commits (task commits): subagent `ebfdbb8f908dea5454ef7fc76cdb8c6dff60681f` (P1.T1), `21c646a2e70d9c2a303a799f9604a1cda2515d81` (P1.T2), evidence `24128aa8bcef099640702ecd554af20dfbafd254`; primary squashed to single Phase 1 commit `2fa126fc9c5da26aa252191b0b7c0a0dc3332910`.
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| documents + static | `node scripts/validate-docs.js && pnpm check && pnpm typecheck` | 1 (first run) | Failed only because this evidence file did not yet exist (the DRAFT notes link to it): 3 passed, 2 failed, both failures the missing `phase-1.md` link target. |
| documents + static | `node scripts/validate-docs.js && pnpm check && pnpm typecheck` | 0 (re-run after creating this file) | validate-docs 5 passed, 0 failed (release-note index complete, all links/anchors resolve, registry agreement, no dead Conductor paths, test-suite truth); Biome checked 434 files clean; `tsc --noEmit` (app and e2e projects) clean. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 / AC-1 | `package.json` reports `1.29.0`, no other field changed; Vite define reads `package.json` so the built shell embeds `1.29.0` with no second edit. | `git diff` on `package.json` shows only the version line; `vite.config.ts` imports `pkg` from `./package.json` and sets `__APP_VERSION__: JSON.stringify(pkg.version)`. | pass |
| FR-2 / AC-2 | `docs/release-notes-v1.29.0.md` exists as `DRAFT`, mirrors v1.28.0 structure, and carries a parent-facing section per merged PR since `v1.28.0` in merge order, with no-migration statement and device-smoke `SKIPPED — accepted gap`. | New file with Status/Tag/Base header (`DRAFT`, tag pending), lede, 16 PR sections in merge order (see appendix), Installation with no-migration statement, Release Verification `PENDING` placeholders, Known Issues, and `SKIPPED — accepted gap` device coverage. | pass |

## Evidence paths

- `docs/release-notes-v1.29.0.md`
- `package.json`
- `README.md` (Documentation link only; see Deviations)
- `conductor/tracks/20261212-release-v1-29-0/verification/phase-1.md` (this file)

## Deviations

- `README.md`: added only the Documentation-section link for `docs/release-notes-v1.29.0.md`. Reason: `scripts/validate-docs.js` (`checkReleaseNoteIndex`) fails any `docs/release-notes-v*.md` file not linked from the README Documentation index, so the Phase 1 verification command cannot pass without it. The full Phase 2 README work (including the dated Releases row) is not done here; Phase 2 owns and completes it.

## Notes

- Inventory method: first-parent merge commits on `master` between the `v1.28.0` tag target `4ed96ace5a686049b10b0f3ea8f984db37105875` and the spec base `8f304437a327fae7c9c7709eaad4fd932a64d1e5` (`git rev-list --count v1.28.0..8f304437` = 301 commits, matching the spec). The three additional commits between that base and the phase base are this track’s own Conductor initialization commits. Sixteen `Merge pull request #NNN` commits appear, PRs #113–#128.
- Cross-check: each PR maps to exactly one archived track under `conductor/archive/` whose `metadata.json` `pr_url` matches (15 December tracks), except PR #113, whose archive is `20261128-release-v1-28-0` (that track’s own release PR was #112; #113 is the post-tag finalize PR merged 2026-11-30, confirmed from the merge commit subject `docs(release): finalize v1.28.0 ship evidence`). PR #123’s archived `metadata.json` carries a duplicate later `pr_url: null` field; the git merge commit and its `pr.md` are authoritative for #123.
- Merge order note: PR #116 merged at 2026-12-09 16:04 +1100, before PR #115 at 16:26 +1100, so the notes list #116 before #115 despite numeric order.
- Vite version source confirmed: `vite.config.ts` line 4 imports `./package.json` and line 10 defines `__APP_VERSION__` from `pkg.version`; no second edit exists or is needed.
- No production source, asset, dependency, schema or storage file changed.

## Appendix — Merged-PR inventory since v1.28.0 (merge order)

| # | PR | Merge commit | Parent-facing section heading in `docs/release-notes-v1.29.0.md` | Archived track |
|---|---|---|---|---|
| 1 | #113 | `5c4611798d27058bf96771793741574a3975263f` | PR #113 - v1.28.0 ship record finalized | `20261128-release-v1-28-0` |
| 2 | #114 | `1062421269c6da554101c08e330fa90348be66fb` | PR #114 - Parent sticker album in Progress | `20261209-sticker-album` |
| 3 | #116 | `0de092198a34a7a19211b167555c78098de0ffa4` | PR #116 - One gentle suggestion in Learning Progress | `20261209-progress-interpretation` |
| 4 | #115 | `18e071a55517c79fe54fbca75c5f3852dcfb259e` | PR #115 - First-run guidance for grown-ups | `20261209-parent-first-run-guidance` |
| 5 | #117 | `c0d4c2b976b99cb96c25e6c3207eb57e77a390ff` | PR #117 - Tap-to-place input for drag and trace games | `20261209-tap-to-place-input` |
| 6 | #118 | `bed54a99c4f05dbd1164c8c4d22e7586ed6fdcd5` | PR #118 - Faster, parallel-safe test workflow | `20261209-fast-parallel-safe-tests` |
| 7 | #119 | `ca2884d3dd171372dfd450e65db0986633b54c58` | PR #119 - Tiered mastery goals beyond the first sticker | `20261209-tiered-mastery-goals` |
| 8 | #120 | `7f8e3e15eff7e815cadae4776d6bd882345d2290` | PR #120 - Fresh question pools, generated at play time | `20261210-procedural-pools` |
| 9 | #121 | `c7fa1633190aeeb184a2a73b68206b5d25344629` | PR #121 - “Today’s picks” on the Hub | `20261210-todays-picks` |
| 10 | #122 | `9f3f841f1da7d78941963349cb1ab77994b5aca5` | PR #122 - Procedural round two: programming games and fuller pools | `20261210-procedural-pools-round-two` |
| 11 | #123 | `6a85d19bcd52d9d93d17e26eee52be535d0eb918` | PR #123 - Parent Help counts now derive from the game registry | `20261210-fix-help-truth-drift` |
| 12 | #124 | `afc00522ab54e0a7c54b0f2e185973e3965e0bd5` | PR #124 - Watch-me demonstration for silent or first-round play | `20261210-watch-me-demonstration` |
| 13 | #125 | `a5c36ae4977bcb9df0119b0ba3411224be596274` | PR #125 - Co-play prompts for grown-up and child | `20261210-co-play-prompts` |
| 14 | #126 | `63f8c93f15622f27517cc6bef1496145291ef530` | PR #126 - A sticker album children can open themselves | `20261210-child-sticker-album` |
| 15 | #127 | `3d88eb47182a3446e066462a73575ff471b0262f` | PR #127 - Thinking hub board no longer overlaps the theme chips | `20261211-thinking-hub-overlap-fix` |
| 16 | #128 | `85055be6d02a1ebdd0212ab2ddb0313c75e0ec79` | PR #128 - Hub card tap-through, album contrast and blank Go button fixes | `20261212-hub-card-tap-through-fixes` |

Count: 16 PRs. `git log --first-parent --merges v1.28.0..8f304437` returns exactly these 16 merge commits.

## Primary verification

- Date: 2026-12-12
- Guard: `phase_guard.py --track 20261212-release-v1-29-0 --phase 1 --phase-base 3e1ad0d470ad0ee115aeea00b698f979b2fd332e --reported-commits ebfdbb8f,21c646a2,24128aa8 --touches "package.json,docs/release-notes-v1.29.0.md,README.md"` → `ok: true`, no state/secret violations, `can_squash: true` (pre-squash head `24128aa8`).
- Independent inventory: `git log --merges v1.28.0..8f304437` lists the 16 PR merges #113–#128 in the appendix order (plus one intra-branch merge `7786da65`), matching the notes.
- Own check: `node scripts/validate-docs.js && pnpm check && pnpm typecheck` → exit 0 (validate-docs 5 passed/0 failed; Biome 434 files clean; typecheck clean).
- Diff inspection: `package.json` version line only; `README.md` +1 Documentation link line (accepted Phase 1 deviation, Phase 2 completes the row); no production source changed.
- Disposition: accepted. Task commits squashed into the single Phase 1 commit by the primary; evidence/plan/metadata committed separately as conductor state.
