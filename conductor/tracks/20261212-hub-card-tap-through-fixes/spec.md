# Fix hub first-run card tap-through, album contrast, and blank Go button

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not renumber it. If a requirement is removed, mark it `Withdrawn` instead of deleting it.

### Overview
Promoted from roadmap RM-37 (Now, bug, medium). Three defects found in the December 11 Hub visual critique: (1) the first-run parent-guide card does not contain input, so taps fall through to Hub tiles/chips beneath it — including launching a game from a pick tile hidden under the card, and activating the Play chip with the same tap that dismisses the card; (2) the sticker album's "← Back" label is invisible (default light text on a cream backdrop); (3) Repeat Machine's Go control is a permanently blank square with no label. This is the last blocker for RM-34 (release cut).

### Problem / Motivation
The parent guide exists to teach a hidden gesture to a first-time parent; instead it actively misfires their first taps — a child can be launched into a game by tapping the card body, and dismissing the card silently switches the Hub theme. The invisible Back label strands users in the album (the tap target works; nobody can see it). The blank Go square gives a pre-reader no affordance for the one control that runs their program. All three ship in the next release if unsolved.

### Goals & Success Metrics
- **Goal:** Taps on the guide card affect only the card; the album Back label is legible at rest; the Go control visibly affords running the program.
- **Metric:** One new failing-then-passing regression test per defect; full gate `pnpm verify` passes.

### Scope
#### In Scope
- Input containment for `ParentGuideCard` in both instances (Hub and Settings solo layout).
- Explicit dark ink color for the album Back label.
- A visible label on Repeat Machine's Go control.

#### Out of Scope
- RM-38 (tile icon legibility, picks labels), RM-39 (narrow-theme layout), All-view entrance-tween tappability.
- Guide card layout, copy, or keyboard-focus behavior changes.
- Album locked-sticker art; Go run-validity semantics (incomplete programs still refuse/hint as today).

### Bug Details
- **Reproduction steps:**
  1. Fresh profile, open the Hub landscape; the parent-guide card is up over the header.
  2. Tap the card body → Repeat Machine launches from a pick tile hidden beneath the card.
  3. Reload fresh; tap "Got it" → card dismisses *and* the Hub lands filtered to the Play theme (the chip beneath the dismiss point activates).
  4. Open the sticker album; wait 6s → "← Back" is unreadable on the cream backdrop.
  5. Open Repeat Machine → the Go control (bottom-right) is a blank white square with no label, before and after picking a move/count.
- **Expected behavior:** Card taps hit only the card (guide/dismiss); dismissing changes nothing beneath it. Back label is dark-on-cream legible. Go control shows its purpose.
- **Actual behavior:** Panel taps fall through (Repeat Machine launch, Play-chip activation, reproduced in three fresh contexts). Back label stays invisible when settled. Go is a bare rectangle at all times.
- **Root-cause hypothesis:** Confirmed in source, per defect:
  1. `ParentGuideCard`'s panel rectangle (`src/components/ParentGuideCard.ts:101`) is never made interactive — the class comment states the panel/texts are non-interactive "never blocks play" — so pointer events reach Hub controls beneath; dismiss destroys the card on `pointerdown`, mid-gesture, so the same tap's remaining events reach the chip below.
  2. `createAlbumBack` (`src/game/hub/hubAlbum.ts:141`) calls `textStyle({ fontSize: "20px" })` with no color, inheriting the default light color meant for dark backdrops, over the cream album.
  3. The Go control (`src/scenes/RepeatMachineScene.ts:187`) is a bare `add.rectangle` with stroke and `pointerdown` only — no label object is ever created.
- **Regression test:** One failing-first test per defect: card panel tap activates nothing beneath and dismiss tap activates nothing beneath (down+up); album Back text carries the dark ink color token; Repeat Machine scene creates a non-empty label at the Go centre after build and after a round rebuild.

### Functional Requirements
| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | While `ParentGuideCard` is visible (Hub and Settings instances), taps inside its panel that miss the guide/dismiss controls activate no underlying control, and a guide/dismiss tap activates no underlying control on either `pointerdown` or `pointerup`. | must |
| FR-2 | The card's own guide/dismiss pointer and keyboard behavior (Tab cycle, Enter/Space activate, Esc unfocus, single-fire guards, `e2eState()` bridges) is unchanged. | must |
| FR-3 | The album "← Back" label renders in an explicit dark ink color legible on the cream album backdrop, at rest and during transitions. | must |
| FR-4 | Repeat Machine's Go control displays a visible play affordance (centered label) in every state, without changing when/how `run()` validates the program. | must |
| FR-5 | Automated regression coverage exists for FR-1, FR-3, and FR-4 and fails on the pre-fix code for each. | must |
| FR-6 | The track passes the workflow full verification gate (`pnpm verify`) with evidence recorded. | must |

### Non-Functional Requirements
| ID | Requirement |
| --- | --- |
| NFR-1 | Existing touch targets are preserved: card control hit areas, album Back hit area (`ALBUM_TILE_HIT`), and the 112px Go hit rect are unchanged; the Go label does not intercept taps. |
| NFR-2 | No panel/card layout, copy, or backdrop changes beyond the label color and Go label; no new dependencies. |

### Acceptance Criteria
| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | A tap on the card panel body over a Hub tile/chip point launches/selects nothing (test red pre-fix). | FR-1, FR-5 |
| AC-2 | A dismiss tap (down+up at the dismiss centre) dismisses the card and activates no chip/tile beneath. | FR-1, FR-2 |
| AC-3 | Guide tap still opens the guide exactly once; keyboard cycle/activate/escape and existing card tests pass unchanged. | FR-2 |
| AC-4 | Album Back text style color equals the dark ink token (not the default light color) — asserted in test, red pre-fix. | FR-3, FR-5 |
| AC-5 | Repeat Machine: a non-empty label object exists centred at the Go control after scene build and after a round rebuild — asserted in test, red pre-fix. | FR-4, FR-5 |
| AC-6 | `pnpm verify` passes and phase evidence is recorded. | FR-6 |

### Edge Cases
- Card destroyed by a first Settings open mid-gesture: containment must hold from card creation to destruction; the dismiss-path test (AC-2) is the controlling case.
- Album Back's press guard (press must start on the control; the album-opening release must not immediately close it) is unchanged.
- Go label must survive round rebuilds without duplication and must not block the rect's `pointerdown` (label non-interactive or forwarding).
- Phone portrait: all three surfaces use the same fixed logical canvas and FIT scaling; geometry assertions are viewport-independent.

### Dependencies
- **Tracks:** none (this track is the last blocker for RM-34).
- **External:** none.

### Open Questions & Assumptions
- **Assumption:** Containment belongs in `ParentGuideCard` itself (panel becomes an interactive sink; controls stay topmost), with a Hub-side input guard only if component-level containment proves insufficient under Phaser's event model — the AC-1/AC-2 tests decide.
- **Assumption:** A centered "Go" word in the scene's ink color satisfies FR-4 for the parent co-reader; glyph-only variants are acceptable if the test asserts a non-empty affordance at the centre.
- **Question:** none blocking.

### References
- Roadmap item RM-37 (`conductor/roadmap.md`, Now).
- Investigation: December 11 Hub visual critique (theme tap-through captures) + source confirmation, 2026-12-11/12.
- `src/components/ParentGuideCard.ts`, `src/game/hub/hubAlbum.ts`, `src/scenes/RepeatMachineScene.ts`, `src/scenes/HubScene.ts`.
