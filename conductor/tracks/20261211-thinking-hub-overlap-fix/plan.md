> **Branch:** `fix/20261211-thinking-hub-overlap-fix`
> **Base:** `master` @ `60ac491c29df6296edfc15c4ebc1bad8681cd328`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

### Phase 1: Constrain filtered-board placement below the chip band

- **Goal:** Filtered boards for every group render wholly below the chip band, guarded by a regression test that fails on the pre-fix code.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, AC-1, AC-2, AC-3, AC-4, AC-5
- **Touches:** `src/game/hub/groupLayout.ts`, `src/game/hub/gridBuilder.ts`, `src/__tests__/game/hub/groupLayout.test.ts`
- **Verification:** `pnpm verify` (inner loop: `pnpm test -- --run src/__tests__/game/hub/groupLayout.test.ts`)
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 1731a7a5
- **Evidence:** conductor/tracks/20261211-thinking-hub-overlap-fix/verification/phase-1.md

- [x] **P1.T1: Add failing regression geometry coverage** — covers: FR-4, AC-1, AC-2
  - [x] **P1.T1.1: Extend the bounds sweep to all real group sizes** — derive counts from the hub registry (`HUB_SELECTIONS` / `visibleTileIndexes`: 2, 4, 5, 9) plus the 1..6 sweep; assert tile top ≥ chip band bottom (`CHIP_ROW_CENTER_Y + CHIP_HEIGHT/2`) and tile bottom ≤ canvas height. Confirm the 9-tile case fails on current code (top y=70).
  - [x] **P1.T1.2: Keep existing guards** — exact-centre expectations for counts 1–6 and the ≤620 mascot-band bound stay as the FR-3 regression guard.
- [x] **P1.T2: Constrain board placement in `groupTilePosition`** — covers: FR-1, FR-2, FR-3, AC-1, AC-2, AC-3, AC-4
  - [x] **P1.T2.1: Clamp `startY` to the chip band bottom** — `startY = max(chipBandBottom, (canvasHeight - boardHeight) / 2)` with the bottom derived from `CHIP_ROW_CENTER_Y`/`CHIP_HEIGHT` (no magic 108); update the doc comment (board no longer simply "centred on the canvas"). Counts 1–6 are unaffected (their centred `startY` already ≥178).
  - [x] **P1.T2.2: Correct the stale assumption in `gridBuilder.buildFilteredGrid`** — replace the "at most six tiles" comment with the real constraint (board placed below the chip band; no paging needed at current group sizes). The sticker shelf inherits the fix via the shared function; no `gridShelf.ts` change expected.
