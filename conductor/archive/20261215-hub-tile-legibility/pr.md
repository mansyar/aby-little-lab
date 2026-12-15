## Summary

This track makes the Hub's navigation surface evenly legible. All 25 board tile
icons now render at parity (60–64 px, 4 px spread) while clearing their labels,
the Today's-picks ribbon names every pick under its icon using the board's own
label text, and the two robot games are told apart by a persistent art motif
rather than by text. No dependency, persisted-state, storage, settings, audio,
voice or caption behaviour changed.

## Track

- **ID:** `20261215-hub-tile-legibility`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261215-hub-tile-legibility/spec.md`](conductor/archive/20261215-hub-tile-legibility/spec.md)
- **Plan:** [`conductor/archive/20261215-hub-tile-legibility/plan.md`](conductor/archive/20261215-hub-tile-legibility/plan.md)
- **Review:** [`conductor/archive/20261215-hub-tile-legibility/review.md`](conductor/archive/20261215-hub-tile-legibility/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Tile icon parity and geometry guard | All 25 board tiles render at parity and clear their labels, guarded by tests | verified | `6aeb975b` | 13 overridden tiles raised 52 → 60 px; parity and icon/label clearance guards added inside existing tests to preserve the frozen suite count. |
| 2: Ribbon labels and robot disambiguation | Every ribbon pick is named under its icon, and the two robot games are visually distinct | verified | `fea4402e` | One 16 px board-named label per pick, owned by the ribbon row for entrance/dimming/teardown; spanner motif added to the existing Fix-It Machine art; screenshots captured. |
| R1: Review fixes | Resolve review findings F1, F2, F3 | verified | `df32eb52` | Overridden ribbon icons anchored on the ribbon's own offset; stale icon-only prose refreshed; scene-level ribbon dim/restore assertions added. |

## Requirements

- [x] `FR-1` — All 25 tiles at ≥58 px, spread ≤6 px (test: `src/__tests__/game/hubTiles.test.ts`)
- [x] `FR-2` — Icon ink clears label by ≥4 px in wide and paged layouts (test: `src/__tests__/game/hubTiles.test.ts`)
- [x] `FR-3` — One ≥15 px board-named label per ribbon pick, ≥44 px tap target (tests: `src/__tests__/scenes/hubScene.test.ts`, screenshots)
- [x] `FR-4` — Robot Path and Fix-It Machine distinct by persistent art (test: `src/__tests__/game/hub/artGroups.test.ts`, close-up)
- [x] `FR-5` — Gesture, launch, dimming, filtering, swiping, album and shelf unchanged (full suite)
- [x] `NFR-1` — Shell entry 192.7 kB ≤ 200 kB; no new dependency
- [x] `NFR-2` — No persisted state, storage schema or settings change
- [x] `NFR-3` — No audio, voice or caption change
- [x] `AC-1`–`AC-5` — all asserted; see the integrated verification evidence

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit + coverage | `pnpm test:coverage` | pass — 188 files / 4,094 tests; 95.99/87.72/95.49/97.73 | `conductor/archive/20261215-hub-tile-legibility/verification/integrated.md` |
| lint + typecheck | `pnpm check`, `pnpm typecheck` | pass | same |
| build + validators | `pnpm build`, bundle/module-size/texture/PWA/docs | pass — shell 192.7 kB; PWA 16/16; docs 5/5 | same |
| full gate | `pnpm verify` | pass, exit 0 | same |

## Media

Hub board and Today's-picks ribbon at 1280×1024, captured from the built app at final code checkpoint `df32eb52`:

![Hub board and labelled picks ribbon](https://github.com/user-attachments/assets/5cfc875f-0f61-4b5f-ab82-05bc49697020)

Close-up of the two robot tiles showing the persistent art distinction:

![Robot Path and Fix-It Machine tiles](https://github.com/user-attachments/assets/51d25778-4854-4ad5-b008-e19b120b2048)

Phone-portrait layout with the labelled ribbon:

![Hub phone portrait](https://github.com/user-attachments/assets/af4129a4-1815-4320-b67f-046e4883522e)

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 3 findings (F1 ribbon icon offset, F2 stale prose, F3 scene-level dim assertion)
- **Accepted/deferred:** none (strict mode; the reviewer's note about `buildPageGrid` using fixed paged constants is pre-existing and out of scope)

## Deviations and risks

- Guards and new assertions live inside existing tests rather than new test files/cases because `scripts/validate-docs.js` freezes the living-suite count at 188 files / 4,094 tests.
- `TILE_LABEL_FONT_SIZE` was extracted from an inline value so guards read the renderer's own font size.
- `HubScene` owns ribbon decoration dim/restore because time-up and post-cap row rebuild happen there.
- Fix-It Machine art lives in `src/assets/svg/ui/tiles/`, not `src/game/art/`; the motif edits the existing illustration.
- No new art dependency or runtime network behaviour; the shell stays under its bundle gate.

## Follow-ups

- none

## Rollback

```bash
# Merge commit on master
git revert --no-edit -m 1 <merge-commit>
```

If the branch is merged without a merge commit, revert the three squashed code
commits (`6aeb975b`, `fea4402e`, `df32eb52`) in reverse order. No storage
migration or feature flag needs rolling back.
