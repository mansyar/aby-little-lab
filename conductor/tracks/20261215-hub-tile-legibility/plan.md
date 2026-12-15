# Raise hub tile icon legibility and label the picks ribbon — Implementation Plan

> **Branch:** `t3/hub-tile-legibility`
> **Base:** `master` @ `89df9eb6b3568f009967279db86ce41bc17ec61b`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Tile icon parity and geometry guard

- **Goal:** All 25 board tiles render at parity and clear their labels, guarded by tests.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-5, AC-1, AC-2, AC-5
- **Touches:** `src/game/gameRegistry.ts`, `src/game/hub/hubGridConstants.ts`, `src/game/hub/gridBuilder.ts`, `src/__tests__/gameRegistry.test.ts`, `src/__tests__/game/hubTiles.test.ts`, `src/__tests__/game/hub/`
- **Verification:** `pnpm verify:quick`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 6aeb975b
- **Evidence:** conductor/tracks/20261215-hub-tile-legibility/verification/phase-1.md

- [x] **P1.T1: Retune the thirteen small tiles toward parity** — covers: FR-1
  - [x] **P1.T1.1: Raise each `iconDisplay: 52` tile to the largest value its art clears (target 60, floor 58)**
  - [x] **P1.T1.2: Adjust `iconOffsetY` where needed so the larger icon still clears the label**
  - [x] **P1.T1.3: Record each final value and its reason for the phase evidence**
- [x] **P1.T2: Add the icon-to-label clearance guard** — covers: FR-2
  - [x] **P1.T2.1: Assert icon bottom + 4 <= label top for every tile at the wide constants**
  - [x] **P1.T2.2: Assert the same clearance at the paged constants**
- [x] **P1.T3: Add the parity guard** — covers: FR-1, FR-5
  - [x] **P1.T3.1: Assert `iconDisplay ?? 64 >= 58` for all 25 tiles**
  - [x] **P1.T3.2: Assert max minus min display size <= 6 across all tiles**
  - [x] **P1.T3.3: Confirm the existing navigation and engagement suites pass unchanged**

## Phase 2: Ribbon labels and robot disambiguation

- **Goal:** Every ribbon pick is named under its icon, and the two robot games are visually distinct.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-5, AC-3, AC-4, AC-5
- **Touches:** `src/game/hub/ribbonRow.ts`, `src/game/hub/hubGridConstants.ts`, `src/game/art/`, `src/__tests__/game/hub/`, `e2e/`
- **Verification:** `pnpm verify:quick`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** fea4402e
- **Evidence:** conductor/tracks/20261215-hub-tile-legibility/verification/phase-2.md

- [x] **P2.T1: Label every ribbon pick** — covers: FR-3
  - [x] **P2.T1.1: Render one label per pick beneath the icon, text equal to the board label, font size at least 15 px**
  - [x] **P2.T1.2: Own the labels in the ribbon row so entrance, time-up dimming and teardown handle them**
  - [x] **P2.T1.3: Keep the tile tap target at least 44 px in both dimensions**
- [x] **P2.T2: Make the two robot tiles distinguishable** — covers: FR-4
  - [x] **P2.T2.1: Add a persistent art difference to one of `robot-path` / `fix-it-machine` using an existing-image edit**
  - [x] **P2.T2.2: Confirm both silhouettes stay distinct at the 160 px texture size**
- [x] **P2.T3: Prove both changes** — covers: FR-3, FR-4, FR-5
  - [x] **P2.T3.1: Test one label per pick, matching text, and destruction with the row**
  - [x] **P2.T3.2: Capture screenshot evidence for the board and ribbon at 1280x1024 and phone portrait**
  - [x] **P2.T3.3: Confirm gesture, filter, swipe, album and shelf suites pass unchanged**

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2 and F3.
- **Depends on:** Phase 2 (verified, checkpoint `fea4402e`)
- **Covers:** F1, F2, F3
- **Touches:** `src/game/hub/ribbonRow.ts`, `src/game/hub/hubGridConstants.ts`, `src/__tests__/scenes/hubScene.test.ts`
- **Verification:** `pnpm verify:quick`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** df32eb52
- **Evidence:** conductor/tracks/20261215-hub-tile-legibility/verification/phase-R1.md

- [x] **R1.T1: Anchor ribbon icons for overridden games** — covers: F1
  - [x] **R1.T1.1: Position ribbon icons relative to `RIBBON_ICON_Y_OFFSET`, preserving any per-tile delta from `TILE_ICON_Y_OFFSET`, so overridden icons stay inside the ribbon band and clear their label**
  - [x] **R1.T1.2: Assert in the existing ribbon test that an overridden game's ribbon icon top edge is >= `RIBBON_TOP` (108)**
- [x] **R1.T2: Refresh stale icon-only prose** — covers: F2
  - [x] **R1.T2.1: Update the `RIBBON_TOP` JSDoc and the existing ribbon test description to describe labelled ribbon tiles**
- [x] **R1.T3: Assert ribbon decoration dimming at scene level** — covers: F3
  - [x] **R1.T3.1: Extend the existing time-up test to assert ribbon icons and labels receive the dim alpha without a scale change, and restore on unlock**
