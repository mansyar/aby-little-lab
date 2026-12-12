# PR title: chore(release): ship v1.29.0

## Summary

Ships every PR merged since `v1.28.0` as **v1.29.0**: the December wave (parent and child sticker albums, first-run parent guidance, progress interpretation, tap-to-place input, tiered mastery goals, procedural pools and round two, Today's picks, watch-me demonstration, co-play prompts, and the Help-count truth fix) plus the two December hub bug fixes families hit daily (PR #127 Thinking hub board overlap; PR #128 hub card tap-through, album contrast, blank Go button).

This release changes no runtime behaviour. It bumps `package.json` to `1.29.0` (version line only), adds the DRAFT release notes, updates the README release record, refreshes the perf baseline from the measured candidate, and syncs the first-tap measurement harness grid to the current 7×4 Hub board. No production source, asset, dependency, or schema file changes.

Changelog: [docs/release-notes-v1.29.0.md](https://github.com/mansyar/aby-little-lab/blob/t3/implement-release-v1-29-0/docs/release-notes-v1.29.0.md) (status stays `DRAFT` until the post-merge ship gate; the tag is created only after merge under a separate authorization).

## Test plan

- [x] `pnpm verify` at candidate head `d3d8d782` — exit 0: Biome 434 files clean, typecheck clean, 187 test files / 3,970 tests passed, coverage 96.53 % statements / 88.87 % branches / 95.76 % functions / 97.91 % lines (thresholds 90/85/88/95), build of 523 modules, bundle / module-size / texture / PWA / docs validators passed. Raw log: `conductor/tracks/20261212-release-v1-29-0/verification/pnpm-verify.log`.
- [x] Headed first-tap refresh — 50 cold / 0 warm samples, exactly 10 per target game; worst cold total 395.4 ms (Add It Up) inside the unchanged 400 ms gate on the retained rerun. The preceding full run recorded 409.5 ms; both runs are preserved in the Phase 3 evidence.
- [x] Shell bundle measured: `index-sLckoyDZ.js` at 191.9 kB via `validate-bundle` (196,465 bytes; ≤200 kB gate). Above the 190 kB watch figure — tracked as roadmap RM-42; the release proceeds on the passing gate.
- [x] `node scripts/validate-docs.js` — 5 passed, 0 failed.
- [ ] CI on this PR (authoritative): expected classification is the **`code`** tier, not docs-only, because the diff includes `package.json` and `scripts/measure-first-tap.mjs`, which fall outside the documentation-only pattern. Required checks: `Quality Gates`, `Browser Journeys (shard 1 of 2)`, `Browser Journeys (shard 2 of 2)`, `Browser Journeys (engine webkit)`, `Browser Journeys (engine firefox)`, `Browser Journeys (engine mobile-chromium)`, rolled up by `Browser Journeys`. No local browser-matrix pass is claimed for this candidate.

## Risk notes

- **No runtime risk from this diff itself:** version metadata, documentation, verification artifacts, and the measurement-harness grid constants only. The built app is unchanged from the already-merged December work.
- **First-tap margin is thin on the measurement host:** worst cold was 409.5 ms on the first full run and 395.4 ms on the retained rerun, against the unchanged 400 ms gate. Both runs are kept in evidence; no budget was weakened.
- **Shell bundle watch:** 191.9 kB exceeds the 190 kB watch while passing the 200 kB gate (RM-42).
- **Physical-device smoke: `SKIPPED — accepted gap`** (same accepted gap as v1.28.0). No iOS Safari, Android Chrome, or Fire tablet pass is claimed.
- **Merge/tag gates:** this PR merges only after the user explicitly answers "Merge now"; the annotated `v1.29.0` tag is created only after merge under a separate explicit authorization. Existing tags are never moved.
- **Rollback:** before tagging, revert the release commits; after tagging, never move the tag — fix forward with a patch release.

## Open-issue closures

Live open-issue inventory at Phase 4 (`gh issue list --state open`): **0 open issues**. No issue-closure comments are prepared for this release, and nothing is closed by this PR. (See `conductor/tracks/20261212-release-v1-29-0/verification/phase-4.md`, P4.T2.)
