## Summary

Adds RM-19 "Today's picks": a silent, textless ribbon of exactly 3 icon-only tiles above the Hub grid, derived deterministically each day from signals the Hub already stores (untried → longest-not-played → nearest mastery tier threshold 1/5/15). No stored pick state, no schema change (`SCHEMA_VERSION` stays 1), no new dependencies; tapping a pick launches its game through the identical activation path as a grid tile.

## Track

- **ID:** `20261210-todays-picks`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261210-todays-picks/spec.md`](conductor/archive/20261210-todays-picks/spec.md)
- **Plan:** [`conductor/archive/20261210-todays-picks/plan.md`](conductor/archive/20261210-todays-picks/plan.md)
- **Review:** [`conductor/archive/20261210-todays-picks/review.md`](conductor/archive/20261210-todays-picks/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Picks derivation logic | Pure deterministic derivation of 3 daily picks from existing signals | verified | `e97b9daa` | Balanced mix one-per-bucket; local-date key rotates only exact tie-breaks; 17 seeded tests |
| 2: Hub ribbon and launch | Textless ribbon above the grid, taps launch like grid tiles | verified | `467013e9` | Attempt 1 blocked on layout (wide board had 0px slack); primary decision: wide board 6→7 columns (tile width 144→120, height 116 and 64px threshold unchanged), ribbon at tile height, hidden under group filters, paged board re-anchored; 2 minimal test deviation fixes |
| 3: Journey, docs, and full gate | Chromium journey, docs sync, full `pnpm verify` | verified | `2684865e` | Gate-forced deviations: lazy `?e2e=1` bridge split (bundle 202.9→190.7 kB), `ribbonRow.ts` extraction (HubScene 647→591 lines), ribbon-object exclusions in 3 scene suites, suite-count refreshes |

## Requirements

- [x] `FR-1` — Derivation from existing signals: untried → longest-not-played → nearest tier threshold (test: `src/__tests__/game/hub/todaysPicks.test.ts`)
- [x] `FR-2` — Local-calendar-date key; no stored state, no new counters (test: `todaysPicksDayKey` suite cases)
- [x] `FR-3` — Silent textless ribbon above the Hub grid reusing tile art (test: `src/__tests__/scenes/hubScene.test.ts`)
- [x] `FR-4` — Pick tap launches identically to a grid tile (test: hubScene launch tests + Chromium journey)
- [x] `FR-5` — Child Hub only; hidden while a group filter is active (test: filter-hide case)
- [x] `AC-1` — Seeded mix/tie-break proofs
- [x] `AC-2` — Same-day stability + next-day re-derivation under injected date
- [x] `AC-3` — Chromium journey: ribbon renders seeded picks, tap launches correct game, grid unaffected (`e2e/journeys/hub-todays-picks.spec.ts`)
- [x] `AC-4` — Edge profiles: brand-new → untried, all-played-today → 3 unique, never duplicate/throw
- [x] `NFR-1` — No schema change, no new dependencies (`SCHEMA_VERSION` stays 1)
- [x] `NFR-2` — No-fail stance preserved: no streaks, goals, or notifications
- [x] `NFR-3` — Ribbon fits the landscape Hub; full gate green with thresholds unchanged

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit + coverage | `pnpm test:coverage` (in `pnpm verify`) | pass — 182 files / 3,821 tests; coverage 96.74/89.37/95.83/97.98 vs thresholds 90/85/88/95 | [`verification/integrated.md`](conductor/archive/20261210-todays-picks/verification/integrated.md) |
| lint | `pnpm check` | pass — biome clean, 423 files | same |
| typecheck | `pnpm typecheck` | pass (app + e2e programs) | same |
| build + validators | `pnpm build` + bundle/module-size/textures/PWA/docs | pass — shell entry 190.7 kB ≤ 200 kB | same |
| e2e | `pnpm test:e2e:run e2e/journeys/hub-todays-picks.spec.ts` | pass — 1 passed (Chromium) | same |

## Media

![Today's picks ribbon above the Hub grid](https://github.com/user-attachments/assets/08d1966f-56ff-460f-b8f3-efc8765304b3)

Seeded profile ([shape-sorter, animal-trace, pop-freeze] picks) on the unfiltered Hub; captured at `2684865e` via the Chromium journey seed, ribbon polls the bridge, guide dismissed, All chip tapped.

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 0 findings
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- **Phase 2 layout (primary decision after attempt-1 blocker):** the wide board filled the 1024×768 canvas exactly, so the ribbon row is funded by widening to 7 columns (tile width 144→120; height 116 and the over-64px touch threshold unchanged, 25 games = 4 rows). Ribbon tiles are full tile height (116, the grid's own touch-floor precedent) and hidden under group filters so filtered geometry is untouched. Risk: narrower wide tiles — height/threshold preserved and all Hub suites updated/pass.
- **Phase 3 gate-forced bridge split:** publishing ribbon tiles pushed the shell entry over the 200 kB bundle gate (202.9 kB) and HubScene over the 600-line module gate (647). The e2e bridge is now lazy-loaded behind `?e2e=1` via a publisher registry (entry 190.7 kB) and ribbon construction moved to `src/game/hub/ribbonRow.ts` (HubScene 591 lines). Normal boot never fetches the bridge chunk; reviewed with no findings.
- **Test-scope adjustments:** three scene suites now exclude ribbon objects by identity from 25-tile counts (exclusions are identity-scoped; full grid counts still asserted), and two suites' 144→120 width filters follow the Phase 2 width decision.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration or feature-flag rollback needed: no schema change (`SCHEMA_VERSION` stays 1), no stored state added, derivation is read-only over existing signals.
