# Phase 2 Verification — Hub ribbon and launch

- Track: `20261210-todays-picks` — Add a 'Today's picks' session ritual to the Hub
- Phase: 2 — Hub ribbon and launch (P2.T1, P2.T2)
- Date: 2026-12-10
- Branch: `feat/20261210-todays-picks`
- Base commit: `e97b9daa7753f1ffbd12256f8ebd262afb4544a1` (plus primary state commit `2966c96b`)
- Head commit at investigation: `174f4f72` (phase-2 in-progress state commit; this evidence commit sits on top)
- Result: **blocked** — no code changes made. The ribbon cannot be fitted above the Hub grid within the phase Touches (`src/scenes/HubScene.ts`, `src/__tests__/scenes/hubScene.test.ts`) without a layout redesign decision that the spec/brief does not make. See "Blocker: layout decision required" below.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| Baseline (unmodified tree) | `pnpm vitest run src/__tests__/scenes/hubScene.test.ts && pnpm typecheck` | 0 | 63/63 hubScene tests passed; `tsc --noEmit` (src + e2e) clean. Confirms the phase starts from a green tree; no implementation was attempted after this run. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-3 | Silent textless ribbon row above the Hub grid showing the derived picks | Geometry analysis below: wide board occupies y108–760 with zero slack above it; paged gap above board is 62px. No placement exists inside Touches. | blocked |
| FR-4 | Pick tap launches its game through the identical path as grid tiles; no check-off/stamp state | Launch path verified reusable unchanged: `HubScene.activateTile(index, tile)` → `createGameLaunch.activateTile` (single-flight, visit token, retry cue anchored on the tapped rect). Ribbon wiring was designed around it but not implemented pending layout. | blocked |
| FR-5 | Child Hub only: no labels/text, no sound, no settings surface | Design constraint recorded; not implementable until FR-3 placement is decided. | blocked |
| AC-3 | Ribbon renders with the day's picks; grid behavior unchanged | Not implemented. Baseline grid behavior confirmed green (63/63) before any change. | blocked |

## Blocker: layout decision required

Measured Hub geometry (logical 1024×768 canvas, both modes):

- **Wide board fills the canvas exactly.** Chip band ends at y=108 (`CHIP_ROW_CENTER_Y 66 + CHIP_HEIGHT/2 84/2`, `groupLayout.ts`); the wide board starts at `WIDE_BOARD_TOP = 108` (`wideGridOrigin`, `gridLayout.ts`/`hubGridConstants.ts`) and its fifth row ends at y=760 (144×116 tiles, row spacing 18). There are **0px** between the chip band and the board and 8px below the board. A ribbon row above the wide grid therefore requires shrinking or reflowing the grid itself — grid geometry lives in `src/game/hub/hubGridConstants.ts` (`TILE_*`, `WIDE_BOARD_TOP`), `src/game/hub/gridLayout.ts`, `src/game/hubPaging.ts` (`pagedTilePosition`, `NARROW_SCALE_THRESHOLD = 64/116`), `src/game/hub/groupLayout.ts` (filtered board) and `src/game/hub/pageBoard.ts` (`PAGE_DOTS_Y = 640`), all outside Phase 2 Touches.
- **Paged board has only a 62px gap** between the top control band (bottom y=116: avatar chip / Settings) and the centred board top (y=178); below the board, page dots sit at y=640 and the corner-mascot band starts at y=620 (`pagedTilePosition` tests assert tiles clear ≥116 and ≤620). A ribbon of grid-tile height (116 logical) does not fit the paged gap either, and shifting the paged board down collides with the dots/mascot band unless `PAGE_DOTS_Y` and the mascot band move too.
- **Filtered (group) boards reuse the same top area.** Two-row filtered boards are centred like paged (top y=178); three-row filtered boards (e.g. the 9-tile "thinking" group) start at y=70 and already overlap the chip band. Whether the ribbon stays visible, hides, or re-anchors while a group filter is active is unspecified.
- **Touch-floor tension.** Wide mode is selected only when tiles stay ≥64 physical px (`NARROW_SCALE_THRESHOLD = 64/116`); a ribbon shorter than the grid tile height breaks that floor at the threshold scale, while a full-height ribbon (116) cannot fit wide or paged without grid compression. Existing top-band controls (chips, 84px logical) set a smaller precedent, but the spec does not say which precedent the ribbon follows.

Options for the primary (product/design decision; each expands Touches and several outside test suites):

1. **Wide 6→7 columns** (`GRID_COLS 7`, tile width 144→120, height/threshold/furniture unchanged; board becomes 4 rows, freeing 116+gappx above it), plus re-anchoring the paged and two-row filtered boards below the ribbon and moving `PAGE_DOTS_Y`. Preserves tile height, the 64px threshold derivation, icon/label/shelf furniture. Changes wide reading order (row-major positions) and paged/filtered/dot geometry; breaks hardcoded expectations in `gridLayout.test.ts`, `hubPaging.test.ts`, `hubGrid.test.ts`, `groupLayout.test.ts` (all outside Touches, would need deviation updates).
2. **Shrink wide tile height** (e.g. 116→100 with spacing/icon/label/shelf adjustments and `NARROW_SCALE_THRESHOLD` 64/116→64/100), plus the same paged/filtered/dot re-anchoring. Larger cascade: the shelf band is designed around the 116px tile (label ends ≈+30, tile bottom +58, 22px plaque with 3px inset — `stickerShelf.ts`), and viewports at scale 0.55–0.64 would switch from wide to paged.
3. **HubScene-only transform**: after `buildWideGrid()`, remap `grid.wideObjects` y-positions to compress the board (pitch ≈115px for an 84px ribbon, rows flush/overlapping ~1px) and create the ribbon in `HubScene`. Stays inside Touches and leaves all other suites green, but rows sit flush ("crowding" against NFR-3), ribbon height 84 breaks the physical touch floor at the wide threshold, and filtered-board rebuilds have no post-build HubScene hook, so the ribbon would misalign under an active group filter. Not recommended without explicit acceptance.
4. **Revise the spec placement** (e.g. ribbon below the chips in paged-style boards only, or another surface) — spec/plan change owned by the primary.

Sub-decisions needed with the choice: ribbon tile size/height (touch-floor precedent), ribbon visibility while a group filter is active, and confirmation that paged board bottom may enter the current mascot band (620) or that the band/dots move.

## Evidence paths

- This report: `conductor/tracks/20261210-todays-picks/verification/phase-2.md`
- Phase 1 API/evidence (unchanged, reused by the design): `src/game/hub/todaysPicks.ts`, `conductor/tracks/20261210-todays-picks/verification/phase-1.md`
- Launch path verified reusable: `src/scenes/HubScene.ts` (`activateTile`), `src/game/hub/gameLaunch.ts` (`createGameLaunch`)
- Geometry sources: `src/game/hub/hubGridConstants.ts`, `src/game/hub/gridLayout.ts`, `src/game/hubPaging.ts`, `src/game/hub/groupLayout.ts`, `src/game/hub/pageBoard.ts`, `src/game/hub/stickerShelf.ts`

## Deviations

None. No files outside Touches were modified; no code changes were made at all. The working tree was clean before the baseline commands and remains clean except for this evidence file.

## Notes

- Recommended path: option 1, if the primary accepts the 7-column wide board and paged/filtered re-anchoring, with Touches expanded to the layout modules and their test suites listed above, then re-dispatch Phase 2. The ribbon implementation itself is otherwise fully designed and small: derive via `todaysPicks(getProgress(), GAME_TILES.map(t => t.gameId))` on each Hub show and profile switch, render textless icon tiles reusing tile art at a distinct size, wire taps through the existing `wireTileGesture` guards (`navLocked`, time-up, gesture-blocked, swipe) into `HubScene.activateTile`, rebuild on viewport flips, and self-apply the time-up lock (ribbon tiles are not in `grid.attractTargets`, so `grid.applyTimeUpLock()` does not reach them).
- Phase 3 note: the e2e bridge publishes only `grid.attractTargets` as `hubTiles`, so the ribbon will not be discoverable through the bridge unless the primary also expands Phase 2/3 Touches to `src/game/hub/hubE2E.ts`; otherwise the journey must tap the ribbon's deterministic coordinates from the chosen layout.
- Baseline verification (63/63 + typecheck) was run on the unmodified tree to prove the blocker is geometric, not a pre-existing failure.
