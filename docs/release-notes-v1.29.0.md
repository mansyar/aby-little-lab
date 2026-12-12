# Release Notes - v1.29.0

> Status: FINAL
> Tag: v1.29.0 (`4ed96ace` → `a87e6ed5`, 2026-12-12)
> Base: v1.28.0 (`1497a580` → `4ed96ace`, 2026-11-30)
> Date: 2026-12-12

Sixteen PRs have merged since v1.28.0. They bring a December wave of parent and child features — a sticker album for parents and one for children, first-run parent guidance, gentler interpretations of learning progress, tap-to-place input, tiered mastery goals, freshly generated question pools, a “Today’s picks” ritual on the Hub, a watch-me demonstration, and co-play prompts for grown-ups — plus two hub bug fixes families hit daily. The games’ rules are otherwise unchanged, and nothing new is asked of a child. Profiles, stickers, settings and saves carry over without migration.

This release shipped on 2026-12-12: annotated tag `v1.29.0` on the release merge commit `a87e6ed5` (PR #129), green tag CI (run 48943777689), a Coolify deploy triggered by the tag, and live verification at `https://aby-little-lab.ansyar.dev/` all passed (see Release Verification below). No production behaviour changes in this release itself; it versions and documents the already-merged work below.

## What Shipped Since v1.28.0

Sixteen PRs merged after v1.28.0, listed in merge order. The count is taken from the first-parent merge history on `master` between the `v1.28.0` tag target and the release base; it is cross-checked against the archived track metadata in [the Phase 1 evidence](../conductor/archive/20261212-release-v1-29-0/verification/phase-1.md).

### PR #113 - v1.28.0 ship record finalized

- This documentation-only PR merged just after the `v1.28.0` tag and finalized the previous release’s ship record on `master`: the v1.28.0 notes became `FINAL` with the tag, CI, deploy and live-verification evidence recorded. It changed no game behaviour.
- It is included here because it merged after the `v1.28.0` tag target, so a complete inventory since that tag must name it. No migration, new dependency or storage change. [PR #113](https://github.com/mansyar/aby-little-lab/pull/113).
- Archived evidence: [v1.28.0 release track record](../conductor/archive/20261128-release-v1-28-0/pr.md).

### PR #114 - Parent sticker album in Progress

- Settings → Progress now ends with a sticker album page for the profile being viewed: every game’s sticker in registry order, earned stickers in full colour with the game name and when they were earned, and unearned games as dimmed dashed empty slots like the Hub shelf.
- A simple “X of N stickers” header shows how the collection is coming along. Switching the viewed profile in Progress re-renders the album for that profile without changing the active profile.
- The album is read-only and reuses existing sticker records and textures: no new art, storage change or migration. [PR #114](https://github.com/mansyar/aby-little-lab/pull/114).
- Archived evidence: [sticker album track record](../conductor/archive/20261209-sticker-album/spec.md).

### PR #116 - One gentle suggestion in Learning Progress

- The Learning Progress Overview now suggests exactly one game to revisit or try together, with the reason named in neutral words — for example recent answers having been trickier, a game rarely finished, not played for a while, or not tried yet. When nothing qualifies, it simply invites continued exploration together.
- The suggestion is worked out on the spot from the viewed profile’s existing play record, behind the same parental gate, with no new stored state and no deficit-style labelling.
- Existing per-game rows, paging and the sticker album are unchanged; nothing a child sees changes. [PR #116](https://github.com/mansyar/aby-little-lab/pull/116).
- Archived evidence: [progress interpretation track record](../conductor/archive/20261209-progress-interpretation/spec.md).

### PR #115 - First-run guidance for grown-ups

- On a new install, the Hub shows a short parent card teaching the 3-second hold that opens Settings, with a button that opens the matching Help topic. Dismissing the card — or opening Settings once — stops it showing; Reset brings it back.
- The card and Settings also show, in plain words, whether a read-aloud voice is available on this device. If none is available yet, the notice is informational only: every game remains fully playable.
- This is an additive device-level flag with legacy backfill: no schema bump, migration or new dependency. [PR #115](https://github.com/mansyar/aby-little-lab/pull/115).
- Archived evidence: [first-run parent guidance track record](../conductor/archive/20261209-parent-first-run-guidance/pr.md).

### PR #117 - Tap-to-place input for drag and trace games

- Every drag game can now be played by taps alone: tap a piece to lift it, then tap a slot to place it, with exactly the same placement, scoring and feedback as dragging. Tapping again, or tapping empty space, puts the piece back; the usual drag gesture is unchanged.
- Animal Trace gains the same idea in trace form: tap the next ring on the path to move along it. Taps elsewhere are simply ignored.
- No setting to find and nothing new to learn for children who drag: the tap path is always available alongside dragging, with no new persistence or migration. [PR #117](https://github.com/mansyar/aby-little-lab/pull/117).
- Archived evidence: [tap-to-place input track record](../conductor/archive/20261209-tap-to-place-input/pr.md).

### PR #118 - Faster, parallel-safe test workflow

- This is a developer-workflow change with no game, art or behaviour change for families: the local and CI verification gates are now one unified gate, an inner loop runs only the tests related to changed files, and browser tests pick a free port so parallel worktrees can never test each other’s builds by mistake.
- CI also starts its browser jobs sooner and caches more of its setup. Every existing threshold and validator is kept; nothing was weakened to go green.
- Included for a complete inventory since v1.28.0. No migration, dependency or storage change. [PR #118](https://github.com/mansyar/aby-little-lab/pull/118).
- Archived evidence: [fast parallel-safe tests track record](../conductor/archive/20261209-fast-parallel-safe-tests/spec.md).

### PR #119 - Tiered mastery goals beyond the first sticker

- Finishing a game once still earns its sticker as before, but mastery now keeps growing in tiers at 1, 5 and 15 completions. The Hub sticker shelf shows the tier treatment textlessly, and crossing a tier replays the familiar celebration with the new tier’s look.
- Parents see the same tiers in grown-up words in Progress (“first win”, “5 wins: getting steady”, “15 wins: a true master of this game”).
- Tiers are derived from the existing lifetime win counts, so existing profiles gain them retroactively with no migration, replay or new art. [PR #119](https://github.com/mansyar/aby-little-lab/pull/119).
- Archived evidence: [tiered mastery goals track record](../conductor/archive/20261209-tiered-mastery-goals/pr.md).

### PR #120 - Fresh question pools, generated at play time

- Counting, comparison (More or Less) and pattern rounds are now composed fresh at play time from art and numerals already in the app, inside the same difficulty bands as before — so replaying these games keeps dealing new, solvable rounds instead of cycling through a fixed list.
- The familiar no-repeat behaviour is preserved, and if a fresh round cannot satisfy the constraints the game falls back to today’s curated draw rather than failing.
- No new art, dependency, storage change or difficulty change. [PR #120](https://github.com/mansyar/aby-little-lab/pull/120).
- Archived evidence: [procedural pools track record](../conductor/archive/20261210-procedural-pools/pr.md).

### PR #121 - “Today’s picks” on the Hub

- A quiet “Today’s picks” row above the Hub grid now offers three games for the day, mixing games not yet tried, ones not played for longest, and ones near a mastery tier. Tapping a pick launches its game exactly like tapping its grid tile.
- Picks are the same throughout a day and refresh on the next calendar day. There are no streaks, goals, sounds or stored check-offs attached.
- The full grid underneath is unchanged, and no storage, settings or migration change is involved. [PR #121](https://github.com/mansyar/aby-little-lab/pull/121).
- Archived evidence: [Today’s picks track record](../conductor/archive/20261210-todays-picks/pr.md).

### PR #122 - Procedural round two: programming games and fuller pools

- Robot Path, Fix-It Machine and Repeat Machine now deal grammar-generated rounds, so each sitting brings materially different routes, jobs and loop counts while keeping the same ladder positions and difficulty contracts.
- Four thin pools grew with them: Animal Trace gained two new pairs (pool 6 → 8), First Sounds grew to 20 words across 13 letters, Big & Small grew to 11 toy types, and Color Match gained a second object for red, blue, yellow and green.
- Round counts, deals and win targets are unchanged everywhere, with no adaptive-difficulty, storage or schema change. [PR #122](https://github.com/mansyar/aby-little-lab/pull/122).
- Archived evidence: [procedural pools round two track record](../conductor/archive/20261210-procedural-pools-round-two/pr.md).

### PR #123 - Parent Help counts now derive from the game registry

- The parent Help topic on progress and adaptive difficulty no longer carries hand-typed game counts: it now reports “23 of 25 games adapt to recent answers” by deriving both numbers from the live game registry, and names the three-win mastery star and the 1/5/15 tiers alongside it.
- Because the counts are derived, adding a future game updates the Help wording on its own instead of leaving a stale number behind.
- Copy and documentation only: no gameplay, storage, schema or layout behaviour change for children. [PR #123](https://github.com/mansyar/aby-little-lab/pull/123).
- Archived evidence: [Help truth drift fix track record](../conductor/archive/20261210-fix-help-truth-drift/pr.md).

### PR #124 - Watch-me demonstration for silent or first-round play

- In twelve tap-choice games, a ghost hand now demonstrates one correct tap — gliding to the answer, pressing it, then fading so the child takes over. It plays automatically on the first round only when speech cannot be heard (sound effects off, or no read-aloud voice available), so a silent start still shows how to play.
- A persistent textless hand button lets a child watch the demonstration again at any time in those games. Voiced play is unchanged, and taps during a demonstration never count as answers.
- No settings, storage or migration change; the other thirteen games are untouched. [PR #124](https://github.com/mansyar/aby-little-lab/pull/124).
- Archived evidence: [watch-me demonstration track record](../conductor/archive/20261210-watch-me-demonstration/pr.md).

### PR #125 - Co-play prompts for grown-up and child

- Between rounds in six conversation-rich games — Feelings Faces, Story Order, How Many?, Add It Up, Pattern Builder and Odd One Out — a short grown-up-facing line now appears at the round-report moment, such as asking why a face looks happy or counting aloud together. A speaker button reads it aloud on tap; it is never spoken automatically.
- The grown-up asks and discusses; the child still makes every tap and answer. The line is non-blocking, rotates without repeats within a playthrough while its pool lasts, and can simply go unanswered when nobody is co-playing.
- No co-play mode or toggle, and no scoring, narration, storage or migration change; the other nineteen games are unchanged. [PR #125](https://github.com/mansyar/aby-little-lab/pull/125).
- Archived evidence: [co-play prompts track record](../conductor/archive/20261210-co-play-prompts/spec.md).

### PR #126 - A sticker album children can open themselves

- The Hub’s top-left spot now holds a “My stickers” tile opening the child’s own full-screen album: all 25 games as colour stickers with mastery-tier stars underneath when earned, or soft silhouettes when not yet earned.
- Tapping an earned sticker celebrates and replays that game; tapping a silhouette gives a gentle wiggle and stays put. A back control returns to the Hub board. Profile switching moves to Settings, where profile management already lives.
- The parent album in Progress and the Hub earned-sticker shelf are unchanged, and no earning rules, storage or migration change. [PR #126](https://github.com/mansyar/aby-little-lab/pull/126).
- Archived evidence: [child sticker album track record](../conductor/archive/20261210-child-sticker-album/spec.md).

### PR #127 - Thinking hub board no longer overlaps the theme chips

- Filtering the Hub by the Thinking group showed a nine-tile board centred under the theme chips, covering them. Every filtered board now sits wholly below the chip band, so all Thinking games stay visible and tappable.
- Smaller filtered boards that already cleared the chips keep their exact previous positions, and the sticker shelf inherits the same corrected placement.
- A layout-geometry correction only: no migration, dependency or storage change. [PR #127](https://github.com/mansyar/aby-little-lab/pull/127).
- Archived evidence: [Thinking hub overlap fix track record](../conductor/archive/20261211-thinking-hub-overlap-fix/pr.md).

### PR #128 - Hub card tap-through, album contrast and blank Go button fixes

- Tapping the bare first-run parent card no longer activates anything underneath it, and dismissing the card can no longer let the same tap fall through to a theme chip behind it.
- The child sticker album’s Back label is now readable dark ink on its light backdrop instead of nearly invisible, and Repeat Machine’s Go button now shows its “Go” label instead of appearing blank; its tap area is unchanged.
- Three small visible fixes only: no migration, dependency or storage change. [PR #128](https://github.com/mansyar/aby-little-lab/pull/128).
- Archived evidence: [hub card tap-through fixes track record](../conductor/archive/20261212-hub-card-tap-through-fixes/pr.md).

## Installation

Nothing to install by hand: this release is the PWA shell plus its content-addressed chunks, served from the live URL after the tag deploy. Offline play uses the precached entries from the first visit. There is no storage migration: existing profiles, stickers, settings and saves carry over exactly as they were. The candidate shell measured for this release is `index-sLckoyDZ.js` (191.9 kB via `validate-bundle`; see Release Verification below); the live build at the ship gate served exactly this shell.

## Release Verification

> **FINAL — shipped 2026-12-12.** The evidence below records the candidate gate, PR CI, tag CI, deploy and live checks as executed; the full ship-attempt history (including the domain-move webhook failure and its fix) is in the [ship-attempt evidence](../conductor/archive/20261212-release-v1-29-0/verification/ship-attempt-v1.29.0.md).

- Full configured gate: **PASS (candidate)** — `pnpm verify` exited 0 at candidate head `d3d8d782`: Biome check clean over 434 files, typecheck clean, 187 test files / 3,970 tests passed, coverage at 96.53 % statements / 88.87 % branches / 95.76 % functions / 97.91 % lines (above the 90/85/88/95 thresholds), production build of 523 modules, and the bundle (shell `index-sLckoyDZ.js` at 191.9 kB via `validate-bundle`, ≤200 kB; 196,465 bytes on disk), module-size, texture (330 SVGs), PWA (60 JavaScript chunks precached; 72 precache entries) and docs validators all passed. The raw log is retained in the release track’s [Phase 3 evidence](../conductor/archive/20261212-release-v1-29-0/verification/phase-3.md). Ship-gate evidence follows below.
- Headed first tap: **PASS (candidate, retained rerun)** — `$env:TAP_HEADED='1'; $env:TAP_INERT_IDLE='1'; node scripts/measure-first-tap.mjs --with-preview --json --warm-aware --samples 10` exited 0 with 50 cold / 0 warm samples, exactly 10 per target game; aggregate cold p95 response / finished / total was 69.5 / 38.9 / 358.2 ms, cold median total 232.2 ms, and the worst cold total (`taps.worst.totalMs`) was 395.4 ms (Add It Up), inside the unchanged 400 ms gate. The preceding full run recorded a 409.5 ms worst; both runs are preserved in the Phase 3 evidence, and the harness grid geometry was first synchronized to the current 7×4 Hub board (see [perf-baseline.md](perf-baseline.md)).
- Browser journeys and CI classification: **PASS — `code` tier, CI authoritative** — the release diff includes `package.json` (the version bump) and `scripts/measure-first-tap.mjs`, which fall outside the documentation-only pattern (`conductor/*`, `docs/*`, `README.md`, `*.md`) in `.github/actions/classify-change/action.yml`, so browser jobs are expected to run rather than be skipped as docs-only. The required roster is `Quality Gates`, `Browser Journeys (shard 1 of 2)` and `(shard 2 of 2)` on Chromium, `Browser Journeys (engine webkit)`, `(engine firefox)` and `(engine mobile-chromium)`, rolled up by the required `Browser Journeys` check. CI records are authoritative: PR #129's final head ran the full roster green (run 48940639150), and the tag run concluded green on attempt 4 (run 48943777689; see the ship-attempt evidence).
- Tag CI, Coolify deploy and live artifact: **PASS (2026-12-12)** — annotated `v1.29.0` tag object `88a1ffab…` peeling to merge commit `a87e6ed5`, created once after separate authorization and never moved; tag run 48943777689 concluded green on attempt 4 (Quality Gates, Browser Journeys shards and engines including webkit, the Browser Journeys rollup, and Deploy to Coolify). Deploy attempts 1–3 failed with curl (35) TLS internal error because the `COOLIFY_DEPLOY_WEBHOOK` secret still pointed at the pre-move domain; after the secret was updated to the `ansyar.dev` webhook URL, attempt 4's webhook succeeded in 6 s. Live verification at `https://aby-little-lab.ansyar.dev/`: root HTTP 200 (one transient 502 during the container swap, then 200 on three consecutive checks), served shell `index-sLckoyDZ.js` matching the candidate, embedded version `1.29.0`, `sw.js` HTTP 200 naming the candidate shell, and web manifest HTTP 200.
- Physical-device coverage: **SKIPPED — accepted gap.** No physical iOS Safari, Android Chrome or Fire tablet pass is claimed. See [device-testing-checklist.md](device-testing-checklist.md).

## Known Issues

The full list of known issues lives in the README’s [Known Issues](../README.md#known-issues) section, and planned work lives in [conductor/roadmap.md §10](../conductor/roadmap.md#10-roadmap); nothing below duplicates either.

- Physical iOS Safari, Android Chrome and Fire tablet behaviour remains an accepted gap; see [device-testing-checklist.md](device-testing-checklist.md). No physical-device pass is claimed.
- This release changes no runtime behaviour, so it introduces no new known issue of its own; the two December hub fixes above (PR #127 and PR #128) are the user-visible corrections shipped in it.

## Post-merge Ship Runbook

This section records the completed post-merge sequence (executed 2026-12-12). The two go-aheads — merge, then a separate tag authorization — were asked separately and never inferred from each other; the annotated tag was created once, on the release merge commit, and never moved. The full procedure with an evidence check per step is recorded in the track’s [Phase 5 evidence](../conductor/archive/20261212-release-v1-29-0/verification/phase-5.md) and [ship-attempt evidence](../conductor/archive/20261212-release-v1-29-0/verification/ship-attempt-v1.29.0.md).

### Issue closure (only after the release merge lands)

The source inventory is the Phase 4 live read-only inventory ([Phase 4 evidence](../conductor/archive/20261212-release-v1-29-0/verification/phase-4.md), §2), which was **empty — zero open issues** — so no prepared closure comments exist. The procedure therefore re-inventories live issue state at merge time:

1. Confirm the release PR is merged (`MERGED` in live PR state, merge commit on `master`). Evidence check: recorded PR state and merge commit. Nothing is closed before this.
2. Re-inventory open issues read-only (`gh issue list --state open --limit 200 --json number,title,url,labels,body`) and compare against the Phase 4 inventory. Evidence check: the recorded live list.
3. For each open issue whose fix shipped in this release, post the evidence comment with that issue’s fixing PR and the release evidence substituted — format: “Fixed by #<fixing-pr> and shipped in v1.29.0 (release PR #<release-pr>). Release evidence: <merged release PR and final tag/notes evidence for this release>. Closing as completed after the release merge.” Evidence check: recorded comment per issue.
4. Close each such issue as completed only after its comment is posted. Evidence check: recorded closed state. If the re-inventory is still empty, close nothing and record the empty inventory as the closure evidence.

### Authorized tag, deploy and live verification

Tagging needs a separate explicit authorization after the merge; the merge go-ahead never implies it. Steps, in order:

1. Record the separate tag authorization. Evidence check: the recorded go-ahead; stop if it is absent.
2. `git fetch origin`; verify `master` contains the release merge commit and the tree is clean, and verify tag `v1.29.0` is absent both locally (`git tag -l v1.29.0` empty) and on the remote (`git ls-remote --tags origin v1.29.0` empty). Evidence check: recorded outputs of both commands. Stop on any collision; never move an existing tag.
3. Create the annotated `v1.29.0` tag once on the release merge commit with the standard release message, and push it once. Evidence check: the tag object peeling to the release merge commit.
4. Watch tag CI and `Deploy to Coolify` to green. The CI roster follows the classification CI computes at tag time (per the path filter in `.github/workflows/ci.yml` and the classify-change action) — CI is authoritative; the expected roster here is the `code` tier established in Phases 3–4 (`Quality Gates`, `Browser Journeys` shards and engine matrix, and the `Browser Journeys` rollup), superseding the plan runbook’s older “docs-only classification” wording. Evidence check: recorded run IDs and green results for `Quality Gates`, `Browser Journeys` per classification, and `Deploy to Coolify`.
5. Verify the live site: HTTP 200 at the root; the served shell hash matches the local build from the tag; the served shell embeds `1.29.0`; `sw.js` returns HTTP 200 and names the served shell; the web manifest returns HTTP 200. Evidence check: recorded status, hash and version observations from the live URL.

### FINAL flip and rollback

Only after the tag CI, deploy and live evidence above exists, flip these notes from `DRAFT` to `FINAL` (Status line, Tag line recording the annotated tag target, and the pending Release Verification bullet replaced with the actual run IDs and live results; physical-device smoke stays `SKIPPED — accepted gap`). This is a docs/Conductor-only exception commit on `master` after the merge, made by the tower; it changes no runtime code, assets, dependencies or the tag. Evidence check: the commit diff is documentation/Conductor-only, `node scripts/validate-docs.js` re-run after the flip exits 0, and `git status` is clean.

Rollback rules:

- **Before tagging:** revert the release commits on `master` (a docs/version-only diff; there is no migration or runtime behaviour to undo).
- **After tagging:** never move, delete or force-push the published `v1.29.0` tag. Fix the defect forward with a patch release, updating Known Issues above if it is user-visible.
- **Failed deploy or live check after tagging:** keep these notes `DRAFT`, record the failure evidence, and fix forward; do not retag.
