# Extend watch-me demos and captions to all games — Specification

## Overview

Extend the RM-24 watch-me demonstration to the 13 unwired games and the caption
fallback to every game, so a child in a silent session (sound off or no settled
voice) can learn any game's move by watching it performed — and see its rule as
text — without adult narration. The 12 tap-choice games keep their existing
wiring unchanged.

## Problem / Motivation

Demos exist in 12/25 games; captions in 1/25 (Feelings Faces). The 13 unwired
games cover exactly the interactions a first-time player can't guess silently:
drag (Shape Sorter), trace (Animal Trace), sequence-building (Story Order,
Number Order, Word Builder, Pattern Builder, Decode It), memory (Memory Match,
Musical Memory), and the programming trio (Robot Path, Fix-It Machine, Repeat
Machine), plus Pop Freeze. In a muted session these games teach nothing: the
spoken rule is unheard and no gesture is shown.

## Goals & Success Metrics

- **Goal:** Silent-mode parity across all 25 games — demo + caption fallback
  everywhere RM-24 proved the pattern.
- **Metric:** Coverage guard proves all 25 registry games demo-wired and
  caption-wired; per-scene tests prove silent autoplay / voiced restraint /
  glyph replay / tap-consumption for every wave-2 scene.

## Scope

### In Scope

- Wave-2 demo wiring for the 13 unwired games, each demonstrating its real
  gesture: tap games existing behaviour preserved; drag games
  press-move-release; trace games follow the path; sequence/build games perform
  the next correct step; memory games perform the correct flip/pad tap.
- Caption fallback wired in every game's narrator using its existing spoken
  rule/prompt string, generalizing the Feelings Faces paint/clear pattern.
- Coverage guard and per-scene tests updated/extended in lockstep with each
  wiring phase; final guard proves all 25 games for both mechanisms.

### Out of Scope

- Narration wording changes (caption text reuses existing spoken strings).
- Full-round or multi-step choreography in a single demo (one gesture, then
  hand-over; the glyph replays that gesture).
- Demos or captions for the Hub, Settings, or menus.
- New settings toggles, persisted state, or storage schema changes.
- RM-31 co-play wave 2; RM-38 hub icon legibility; RM-40 assets fidelity.
- Any scoring, adaptive-difficulty, or content-pool change.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | All 25 games wire the shared WatchMeDemo with RM-24 semantics: silent first-round autoplay (sound off or settled voice `unavailable`; never voiced or `pending`), persistent textless watch-again glyph, any tap ends the demo and is consumed, reduced-motion static form. | must |
| FR-2 | Each wave-2 demo performs the game's real gesture on the round's correct element/state — drag and trace: press-move-release along the path; sequence/build: the next correct step; memory: the correct flip or pad tap — then returns control to the child. | must |
| FR-3 | Caption fallback is wired in every game's narrator: when speech cannot be heard, the game's existing spoken rule/prompt string displays as a caption (the scene paints/clears it via the narrator's caption callback, as Feelings Faces does today); voiced sessions are unchanged. | must |
| FR-4 | The coverage guard proves demo wiring for all 25 registry games and caption wiring for all 25 narrators; the prior 12-game expectations are replaced, not left stale. | must |
| FR-5 | The 12 already-wired games keep identical behaviour; no narration, scoring, adaptive, or content change anywhere. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Shell bundle stays ≤200 kB (`pnpm verify` size gate); demo work is bounded tweens on one image, no per-frame allocation beyond tween machinery. |
| NFR-2 | No persisted state, storage schema, or settings change; "first round" derives from scene-entry presentation exactly as in RM-24, so a later visit behaves identically. |
| NFR-3 | The demo never traps input and destroys itself on round change or scene shutdown in every newly wired scene; settled-voice honesty matches `voiceAvailability` (`pending` is unknown, never silent). |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Gesture-form tests: tap, drag, trace-path, sequence-step, and memory demo forms each perform once and hand over; a tap mid-demo is consumed and records no answer. | FR-1, FR-2 |
| AC-2 | Per-scene trigger tests for the 13 wave-2 scenes: silent (sound off or settled-unavailable) autoplays on the first round; voiced and `pending` do not autoplay. | FR-1 |
| AC-3 | Glyph tests: every wave-2 scene exposes the glyph and tapping it replays the demo for the current round/state. | FR-1 |
| AC-4 | Caption tests: silent sessions show the game's rule string as a caption and clear it when the caption decision flips back at a round boundary; voiced sessions never caption. | FR-3 |
| AC-5 | Coverage guard: all 25 registry games are demo-wired and caption-wired; no stale 12-game expectations remain. | FR-4 |
| AC-6 | Reduced-motion tests per gesture form: the hand appears at the target without position tween/travel. | FR-1 |
| AC-7 | `pnpm verify` green (check, typecheck, unit tests + coverage, journeys, bundle budget) on the integrated branch. | NFR-1–NFR-3 |

## Edge Cases

- Voice settles `unavailable` after the child already answered the first round: no demo starts (first-answer gate, as RM-24).
- Tap during a drag/trace demo: demo ends immediately, the tap is consumed, and no partial drag or answer is recorded.
- Round changes or scene shuts down mid-demo (any gesture form): tweens killed, listeners released, no leaked objects on the next scene.
- Glyph tapped with no valid target (round transitioning): no-op, never throws.
- Musical Memory's demo tap is visual only: it records no answer and plays no scored tone.
- Caption decision flips mid-visit: re-evaluated at round boundaries via `refreshCaptionFallback`, never mid-render.

## Dependencies

- **Tracks:** none (RM-24 `20261210-watch-me-demonstration` is complete on the base).
- **External:** none. The ghost-hand SVG asset already exists from RM-24; no new art expected.

## Open Questions & Assumptions

- **Assumption:** Multi-step rounds demo the *next correct step* only — one gesture, then hand-over; the glyph replays that step. Full-round choreography is out of scope.
- **Assumption:** Caption text is each game's existing spoken rule string; no new copy is authored in this track.
- **Question (resolved in plan):** Per-scene correct-target/state exposure for drag paths, trace paths, and sequence steps — Plan Phase 1 inventories each scene's minimal hook before wiring.

## References

- Roadmap RM-30 (`conductor/roadmap.md`, Next).
- Precedent: `conductor/archive/20261210-watch-me-demonstration/spec.md` (RM-24).
- `src/scenes/ChoiceRoundScene.ts` (`WATCH_ME_DEMO_GAME_IDS`), `src/components/WatchMeDemo.ts`, `src/components/RoundNarrator.ts` (caption option), `src/__tests__/scenes/watchMeDemoScenes.test.ts`.
