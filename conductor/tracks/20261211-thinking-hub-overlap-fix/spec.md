> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not renumber it. If a requirement is removed, mark it `Withdrawn` instead of deleting it.

### Overview
Promoted from roadmap RM-36 (Now, bug, high). Filtered hub boards are vertically centered in the full 1024×768 logical canvas, so the 9-tile Thinking board starts at y=70 and overlaps the theme chip band (bottom y=108), covering chip labels and the lower chip tap area. This track constrains filtered-board placement to below the chip band, with regression coverage over every real group size. It unblocks RM-34 (release cut) and RM-39 (narrow-theme layout).

### Problem / Motivation
A child or parent who taps the Thinking chip sees the top row of game tiles drawn over the theme chips; chip labels are hidden in the settled state (confirmed in a 6s-settled capture, so this is persistent layout, not entrance animation). The chip tap area under the tiles is unreliable. If unsolved, the December release (RM-34) would ship a visible hub defect on one of the five theme views.

### Goals & Success Metrics
- **Goal:** Every filtered board sits wholly below the chip band, with chip labels and tap areas fully reachable, and no change to groups that already fit.
- **Metric:** New geometry regression test is red on current code (Thinking top y=70 < 108) and green after the fix; full workflow gate `pnpm verify` passes.

### Scope
#### In Scope
- Constrain filtered-board vertical placement in `groupTilePosition` so the board top is at or below the chip band bottom.
- Regression geometry coverage for all real group sizes, including the 9-tile Thinking group.
- Correct the stale "at most six tiles" assumption in code comments/tests touched by this change.

#### Out of Scope
- RM-37 items: first-run card tap-through, Album Back contrast, blank Go button.
- RM-39 narrow-theme layout fill; any tile size/spacing change.
- All-view entrance-tween behavior; paged (phone portrait) board layout.
- Growing any group's tile count.

### Bug Details
- **Reproduction steps:**
  1. Open the Hub on a landscape viewport (1024×768 logical canvas).
  2. Tap the **Thinking** theme chip.
  3. Wait for the entrance animation to settle (~6s).
  4. Observe the chip row: the theme chip labels are covered by the top row of game tiles.
- **Expected behavior:** The filtered board renders entirely below the chip band (top edge ≥ y=108), chips remain fully visible and tappable.
- **Actual behavior:** The 9-tile board is centered in the full canvas (top y=70), overlapping the chip band by 38px in the settled state.
- **Root-cause hypothesis:** Confirmed, not hypothesized: `groupTilePosition` computes `startY = (canvasHeight - boardHeight) / 2` with no regard for the chip band (`CHIP_ROW_CENTER_Y + CHIP_HEIGHT/2 = 108`). Groups of ≤6 tiles (≤2 rows, board height ≤412px) start at y≥178 and clear the band; the 9-tile group is the first that does not. The bounds test sweeps only counts 1..6, and `buildFilteredGrid`'s comment assumes "at most six tiles."
- **Regression test:** Extend the filtered-board bounds test to every real group size (including 9), asserting tile top ≥ chip band bottom and tile bottom ≤ canvas height. Must fail before the fix (top y=70) and pass after.

### Functional Requirements
| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | For every theme group, the filtered board's topmost tile top edge is at or below the chip band bottom (y=108 logical px), and every tile lies inside the canvas vertically. | must |
| FR-2 | The placement fix lives in the shared `groupTilePosition` geometry so board tiles and sticker-shelf slots (same filtered selection) stay aligned. | must |
| FR-3 | Group sizes 1–6 keep their current tile centres, sizes, and spacing exactly (no visual change for Letters, Numbers, Play, Stories). | must |
| FR-4 | Automated geometry coverage exercises all real group sizes and fails on the pre-fix code for the 9-tile group. | must |
| FR-5 | The track passes the workflow full verification gate (`pnpm verify`) with evidence recorded. | must |

### Non-Functional Requirements
| ID | Requirement |
| --- | --- |
| NFR-1 | `groupLayout` remains pure geometry with no Phaser import (module contract), so placement stays assertable without a scene. |
| NFR-2 | No tile size or spacing change; the existing touch-floor assertion (≥64px at the smallest designed phone scale) remains valid. |

### Acceptance Criteria
| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Thinking (9 tiles): topmost tile top edge ≥ y=108 after the fix; the regression test demonstrates y=70 (failure) on pre-fix code. | FR-1, FR-4 |
| AC-2 | For all real group sizes (2, 4, 5, 9) and the 1..6 sweep: every tile top ≥108 and bottom ≤768 (canvas height). | FR-1 |
| AC-3 | Exact tile centres for counts 1–6 match the pre-change expected values in `groupLayout.test.ts` (unchanged). | FR-3 |
| AC-4 | Sticker-shelf positions for a filtered selection equal board positions (shared geometry), with existing hub/shelf tests passing. | FR-2 |
| AC-5 | `pnpm verify` passes (static, unit, coverage, build-artifact, documents, smoke layers as required) and phase evidence is recorded. | FR-5 |

### Edge Cases
- A future group larger than 9 tiles (4 rows = 844px board height) cannot fit the 660px below-band space at current tile size; out of scope — the guard test derives sizes from the current registry, so it will flag the problem when a group grows.
- Phone portrait uses the paged layout (`pagedTilePosition`), a separate path; filtered-board geometry is expressed in the fixed logical canvas and FIT-scaled, so the fix is viewport-independent.
- Parental progress reset re-renders the filtered shelf through the same function (`gridShelf.ts`), so shelf and board cannot drift apart.

### Dependencies
- **Tracks:** none (this track blocks RM-34 and RM-39 downstream).
- **External:** none.

### Open Questions & Assumptions
- **Assumption:** Chip band bottom is `CHIP_ROW_CENTER_Y + CHIP_HEIGHT/2 = 108`, per the `groupLayout` contract comment and existing bounds test.
- **Assumption:** Any placement satisfying FR-1–FR-3 is acceptable; the plan chooses clamping `startY` to the chip band bottom because it moves only oversized boards and preserves all current 1–6 layouts byte-for-byte.
- **Question:** none blocking.

### References
- Roadmap item RM-36 (`conductor/roadmap.md`, Now).
- Investigation: settled-state captures and source geometry analysis, 2026-12-11 (conversation record).
- `src/game/hub/groupLayout.ts`, `src/game/hub/gridBuilder.ts`, `src/game/hub/gridShelf.ts`, `src/__tests__/game/hub/groupLayout.test.ts`.
