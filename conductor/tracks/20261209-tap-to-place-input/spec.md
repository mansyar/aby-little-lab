# Add a tap-to-place alternative input for drag and trace games — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add an always-on tap-to-place alternative input to the five DragBoard drag games (Big & Small, Number Order, Shadow Match, Shape Sorter, Story Order) and to Animal Trace, so every affected round can be completed by tapping alone as well as by dragging or finger tracing. The drag-side change lives in the shared `DragBoard` shell so all five games gain the input from one state machine; Animal Trace gains a tap-the-next-waypoint-ring input through its existing progression logic.

## Problem / Motivation

Sustained drag is the hardest motor demand in the app for the 2–4-year-old audience: a child must press, hold contact, move, and release on target, and lifting early loses the piece. Animal Trace likewise requires continuous pointer contact along a dotted path. The product targets a game completion rate of at least 80% (roadmap §10.3), so an input mode that removes sustained contact directly serves completion for the youngest players while staying inside the decided touch-only stance.

## Goals & Success Metrics

- **Goal:** Every drag game on the shared shell and Animal Trace can be started and completed using taps only, coexisting with unchanged drag/trace input.
- **Metric:** Unit evidence for the shell selection transitions and trace next-ring advance, plus browser journeys that complete a drag round and an Animal Trace round by taps only, with existing drag journeys still passing. No new persisted adoption counters.

## Scope

### In Scope

- Forgiving tap-select/tap-place in the shared DragBoard shell for all five drag games, including multi-capacity slots.
- Tap-the-next-unvisited-waypoint-ring advance in Animal Trace using the existing progression and completion logic.
- Reuse of existing pickup/drop audio cues and existing lift/selection feedback hooks.
- Unit tests for shell and trace tap behavior; tap-only browser journeys; public-doc sync for the new input alternative.

### Out of Scope

- Keyboard, switch, mouse-specific, or other non-touch input (Phase 3 touch-only stance stands).
- A parent Settings toggle or automatic mode switching after failed drags.
- Slot-pulse guidance after selection, tap-anywhere trace advance, or any change to puzzle difficulty.
- New audio assets, new persisted counters, or any storage schema change.
- Changes to drag feel or to scene-owned validation rules.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | The DragBoard shell provides tap-select then tap-place for its pieces and slots, covering single- and multi-capacity slots, so all five adopting games gain tap input without per-scene gesture code. | must |
| FR-2 | A tap-place produces the same outcome as a drag drop on the same target: scene validation fires at the configured timing and the configured wrong-answer behavior applies unchanged. | must |
| FR-3 | Selection is forgiving: tapping the selected piece again deselects it, tapping empty space deselects, tapping another piece switches selection, and tapping a placed piece keeps the existing tap-withdraw behavior. Selection clears on scene shutdown and while input is locked; taps are ignored during lock/animation. | must |
| FR-4 | In Animal Trace, tapping the next unvisited waypoint ring advances the animal with the same progression and completion as pointer-proximity tracing; taps elsewhere are ignored without penalty, and finger tracing works exactly as before. | must |
| FR-5 | Drag input behavior is unchanged when tapping is not used; drag and tap coexist in every affected game. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No new runtime dependencies or audio/texture assets; the configured bundle, module-size, texture, PWA, and docs validators pass as part of `verify_phase`. |
| NFR-2 | No storage schema change and no new persisted counters; `SCHEMA_VERSION` stays 1. |
| NFR-3 | Existing no-fail toddler semantics and the touch-only, sighted, textless stance are preserved. |
| NFR-4 | Drag responsiveness and coverage gates are unchanged: the full configured `verify_phase` gate passes, including the project coverage thresholds. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Unit tests cover the shell tap-selection transitions: select, switch selection, deselect by re-tap, deselect by empty tap, tap-withdraw of a placed piece, input-lock suppression, shutdown clearing, and multi-capacity tap-place. | FR-1, FR-3 |
| AC-2 | Unit tests cover Animal Trace tap advance: next-ring tap advances, off-ring taps are ignored without penalty, tap-fed progression completes the path, and pointer tracing is unchanged. | FR-4 |
| AC-3 | A browser journey completes a round in a DragBoard game using taps only, with no drag gesture. | FR-1, FR-2, FR-5 |
| AC-4 | A browser journey completes an Animal Trace path by tapping successive waypoint rings only. | FR-4 |
| AC-5 | Existing drag journeys pass and the full `verify_phase` gate (including bundle-budget and docs validators, NFR-1) is green. | FR-5, NFR-1 |

## Edge Cases

- Tap during board input lock, win/lose animation, or scene shutdown: ignored, and any armed selection is cleared.
- Tap a second piece while one is selected: selection switches; no piece is left in a stuck lifted state.
- Tap a placed piece with nothing selected: existing tap-withdraw returns it as a drag would leave it available.
- Tap empty tray/space with a selection armed: deselects; no validation fires.
- Animal Trace taps on visited rings, future rings beyond the next, or off-path space: ignored, no penalty, progression unchanged.
- Multi-touch: a tap is a short press without drag movement; additional pointers do not change an armed selection mid-drag.

## Dependencies

- **Tracks:** none
- **External:** none

## Open Questions & Assumptions

- **Assumption:** Existing piece/slot interactive objects and lift feedback hooks in the shell are sufficient for tap targets and selection feedback; any small enabling change stays inside the shell files listed in the plan.
- **Assumption:** Scenes require no validation changes; if a scene needs a one-line opt-in during implementation, it is recorded as a deviation rather than a scope change.

## References

- `conductor/roadmap.md` — RM-16 (promoted by this track)
- `docs/product-intent.md` — Phase 3 touch-only stance
- `src/game/dragBoard.ts`, `src/game/dragBoardEngine.ts`, `src/game/dragBoardTypes.ts` — shared drag shell
- `src/scenes/AnimalTraceScene.ts` — trace scene input and waypoint progression
