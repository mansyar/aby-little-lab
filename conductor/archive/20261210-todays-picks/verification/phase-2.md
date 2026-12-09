# Phase 2 verification — Hub ribbon and launch (20261210-todays-picks)

## Status: verified

## Attempt history (preserved)

- **Attempt 1 (blocked, geometric):** the wide board filled the canvas
  (chip band bottom y=108 = board top; board bottom 760/768), leaving no
  space for a ribbon row above the grid without moving/shrinking the grid.
  Recorded in commit `39233c32` ("docs(track): record phase 2 layout
  blocker") with four layout options; baseline then verified green
  (63/63 hubScene tests + typecheck on the unmodified tree), proving the
  blocker was geometric, not a pre-existing failure.
- **Primary decision (v2 brief, commit `86438abb`):** Option 1 — wide board
  goes 6→7 columns (tile width 144→120, height/threshold/furniture
  unchanged, 25 games = 4 rows); paged board re-anchors below the ribbon;
  ribbon hidden under a group filter; filtered geometry exactly as today.
  Attempt 2 below implements that decision.

## What shipped (attempt 2)

- **Layout** (`hubGridConstants.ts`, `gridLayout.ts`, `hubPaging.ts`):
  - Wide: `TILE_WIDTH 120`, `GRID_COLS 7`, `GRID_ROWS 4`, `TILE_HEIGHT 116`
    unchanged. `WIDE_BOARD_TOP = 242` (chip band bottom 108 + ribbon 116 +
    row gap 18); board bottom 760/768.
  - Ribbon band: `RIBBON_TOP 108`, tiles 176×116 (height = touch-floor
    precedent), spacing 24, icon display 72 centred.
  - Paged: `PAGED_BOARD_TOP = 242` (mirrors wide board top), board bottom
    614 ≤ mascot band edge 620, above the unchanged page dots at y=640
    (`PAGE_DOTS_Y` did not need to move; `pageBoard.ts` source untouched,
    its `swipeRegion()` derives from the paged positions). Tile height
    196→176 to fit between ribbon and mascot band; paged furniture shrank
    to match (icon 84 @ −46 flush with tile top; label @ +40, clearing the
    sticker-shelf band — a first pass at +44 overlapped the shelf by 1px
    and was corrected).
- **Ribbon rendering** (`HubScene.ts` only): derived on every Hub show and
  profile switch via `todaysPicks(getProgress(), GAME_TILES.map(t => t.gameId))`
  (registry order preserved for tie-breaks); three textless icon-only tiles
  reusing the grid tile art (fill `0x2b6cb0`, stroke, tile icon textures,
  entrance pop + press feedback). No labels, no sound, no stored pick state.
  Hidden while a group filter is active (synced in `onBoardChange`, which
  fires after the selection updates); re-derived when the filter clears.
  Ribbon tiles stay out of `grid.attractTargets` (attract wiggle, e2e tile
  bridge and replay cue keep reading the board only) and self-apply the
  time-up lock via the same dim helpers (`timeUpDim`), since
  `grid.applyTimeUpLock()` only reaches attract targets.
- **Pick launch:** ribbon taps replicate the grid tile gesture guards
  (matching press, time-up, `navLocked`, in-flight swipe, active filter,
  picker/Settings gesture ownership) and call the identical
  `HubScene.activateTile(index, tile)` → launcher path as grid tiles. No
  check-off/stamp state is written by a ribbon tap beyond the normal
  session-start play recording every launch already does. Grid behaviour
  is otherwise unchanged (existing grid launch, double-tap, filter, paging
  and resize tests pass with only size-filter/origin expectation updates).
- Untouched as instructed: `src/game/hub/hubE2E.ts`, `src/game/hub/groupLayout.ts`
  (filtered board geometry byte-identical: 176×196 tiles, same centres).

## Commits

- `308ebaaa` feat(hub): add silent Today's-picks ribbon above the board
- `61f32922` test(hub): cover ribbon derivation, launch and re-anchored boards
- This evidence file (docs commit follows).

## Verification commands (exact, synchronous foreground)

1. Gate (brief): `pnpm vitest run src/__tests__/scenes/hubScene.test.ts && pnpm typecheck`
   → **PASS**: 66/66 tests, `tsc --noEmit && tsc --noEmit -p e2e/tsconfig.json` clean.
2. Touched suites:
   `pnpm vitest run src/__tests__/scenes/hubScene.test.ts src/__tests__/game/hub/gridLayout.test.ts src/__tests__/game/hubPaging.test.ts src/__tests__/game/hubGrid.test.ts src/__tests__/game/hub/pageBoard.test.ts src/__tests__/scenes/firstWordsIntegration.test.ts src/__tests__/scenes/hubPlayTime.test.ts`
   → **PASS**: 7 files, 182/182 tests.
3. Lint/format: `pnpm biome check <11 touched files>` → PASS (after
   `pnpm biome format --write` on `HubScene.ts` and `hubScene.test.ts`);
   gate re-run after formatting PASS.

Intermediate failures during development (all expected geometry/count
shifts, fixed within the attempt): first hubScene run 20 failed (size
filters 144/196 returning 0; pointerup counts 28 = 25 grid + 3 ribbon);
layout suites 16 failed (pinned origins/centres/sizes); one paged
sticker-shelf overlap of 1px (label offset 44→40); deviation suites below
5 failed on the old 144 width filter; one new ribbon test initially
asserted color-match as the nearest-threshold pick — Phase 1's verified
rule puts untried games (gap 1 to tier 1) in that bucket first, so the
assertion now checks the untried/longest-not-played structure instead.

## Acceptance criteria

| AC | Requirement | Evidence |
|----|-------------|----------|
| AC-3 | Tapping a pick launches that game through the identical path as grid tiles | New test "launches the picked game when a ribbon tile is tapped, via the tile path": taps ribbon slot for the derived pick, asserts `recordGamePlay` called once with that game and plays persisted (shape-sorter 1→2). Same `wireRibbonGesture` guards → `activateTile` → launcher as grid tiles. PASS |
| FR-3 | Ribbon row above the grid showing the derived picks, silent/textless | New test "derives the ribbon from stored progress: icon-only tiles for the three picks": seeds distinct signals on fixed local dates (fake `Date` only, restored before `create()`), asserts ribbon icon textures equal `todaysPicks(getProgress(), ids)` tile keys, no texts on the ribbon centre row, exactly 3 tiles. PASS |
| FR-4 | Pick taps launch; no check-off/stamp state; grid unchanged | Launch test above; no pick-state writes anywhere (ribbon reads `getProgress()` only). Grid suites pass with only geometry expectation updates (all 25 wide tiles, all paged tiles, filtered board launchable as before). PASS |
| FR-5 | Ribbon derived when Hub shows; hidden under group filter | Derived in `create()` and on profile switch; syncs in `onBoardChange`. New test "hides the ribbon under a group filter and restores it when cleared": filter destroys ribbon tiles, clearing re-derives 3 live tiles. PASS |
| NFR-3 | Nothing crowds (landscape) | Wide board bottom 760/768; paged board 242..614 (clears control band ≥116 and mascot band ≤620 — existing `hubPaging` band tests pass); ribbon sits flush below the chip band, board top leaves an 18px gap. PASS |

## Deviations (outside brief Touches, smallest necessary)

- `src/__tests__/scenes/firstWordsIntegration.test.ts` — tile-width filter
  144→120 (2 lines incl. comment). Required because the wide tile width
  changed by primary decision; the suite filters grid tiles by width.
  Tests then pass (tiles[8] indexing unchanged: grid tiles are still
  created before ribbon tiles).
- `src/__tests__/scenes/hubPlayTime.test.ts` — same 144→120 filter fix
  (4 filter sites + 2 comments). Required for the same reason; time-up
  lock assertions unchanged and passing.

No other files outside Touches were modified. `src/game/hub/pageBoard.ts`
(in Touches) needed no source change: `PAGE_DOTS_Y` stayed at 640 and
`swipeRegion()` derives from `pagedTilePosition`, so only its test's
pinned bounds updated (top 178→242, bottom 590→614).

## Notes for the primary

- Ribbon tiles are 176×116, created after grid tiles, and deliberately
  absent from `hubE2E`'s `hubTiles` bridge (Phase 3 owns discoverability;
  deterministic ribbon centres at y=166 are available from
  `RIBBON_TOP`/`RIBBON_TILE_HEIGHT` in `hubGridConstants.ts`).
- Wide-grid nav-tile helpers in `hubScene.test.ts` now size-filter
  (120×116) so ribbon tiles never pollute board counts.
- Paged touch-floor invariant still holds: `176 × fitDisplayScale(740,360)`
  ≥ 64 (existing `hubPaging` test passes at the new height).

## Primary verification

- At: 2026-12-10 (primary, independent re-run after subagent attempt-2 report)
- Command: `pnpm vitest run src/__tests__/scenes/hubScene.test.ts && pnpm typecheck`
- Result: exit 0 — 66/66 tests passed, `tsc --noEmit` (app + e2e) clean
- Guard: `phase_guard.py --track 20261210-todays-picks --phase 2` → ok:true, clean tree, no state/secret violations; outside-Touches files are exactly the two recorded deviations (`firstWordsIntegration.test.ts`, `hubPlayTime.test.ts` — 144→120 tile-width filter fixes required by the primary layout decision)
- Head at verification: `4bf6215fdaea3cd2bfd3f5f66ae1484bf6308795`; phase commits squashed by primary into one descriptive commit (content unchanged by the squash)
