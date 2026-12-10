# Watch-me demonstration for silent or first-round play — Specification

## Overview

Add a short "watch me" demonstration to the twelve tap-a-choice games: a friendly
ghost hand enters and performs one correct tap on the real target element, then
leaves and hands play to the child. The demonstration plays automatically on the
first round of a scene visit when speech cannot be heard, and a persistent
"watch again" glyph replays it for the current round at any time. Drag, trace,
sequence-building, and memory games are unchanged in this track; the pattern is
proven on tap-choice games first.

## Problem / Motivation

Rules are taught by voice (`RoundNarrator` speaks the rule; the replay glyph
re-speaks it muted). When the device has no settled TTS voice or the parent has
turned sound off, most games go silent: captions exist only in Feelings Faces,
and no game *shows* its gesture. A pre-reader in a muted session — or on a
first encounter with a new game even with voice on — must guess what to do. The
existing pulse-one-element hint (Robot Path) says "this one" but never "do this".

## Goals & Success Metrics

- **Goal:** A child in a silent session (no voice, or sound off) can learn any
  tap-choice game's move by watching it performed once, without adult narration.
- **Metric:** Every in-scope scene autoplays the demo on its first round under
  settled-silent conditions (and never under voiced conditions), the glyph
  replays it on demand, and any tap skips it without answering — all covered by
  unit tests per scene plus the shared component tests.

## Scope

### In Scope

- A shared `WatchMeDemo` component (`src/components/`) plus one ghost-hand SVG
  texture: glide to the target, press (scale dip) on it, fade out, hand over.
- Auto-trigger: first round presented after scene entry, only when speech
  cannot be heard — settings sound off (`!getSettings().sfxEnabled`) or the
  settled voice availability is `unavailable` (`getVoiceAvailability()`).
  `pending` never triggers (no false-silent flash, mirroring
  `voiceAvailability` semantics).
- A persistent "watch again" glyph on each in-scope scene (textless icon,
  ≥44pt target) that replays the demo for the current round on tap, voiced or
  silent.
- Coverage: the twelve tap-a-choice games — `shadow-match`, `big-small`,
  `alphabet-match`, `word-match`, `how-many`, `first-sounds`, `more-less`,
  `odd-one-out`, `color-match`, `add-it-up`, `take-away`, `feelings-faces`.
- Reduced-motion variant: the hand appears at the target with a gentle scale
  pulse and no travel, when the reduced-motion setting is on.
- Tests: component tests (perform once, hand over, skip-consumes-tap,
  reduced-motion form, teardown on scene shutdown/round change) and a wiring
  test per in-scope scene (silent autoplays, voiced does not, glyph replays).

### Out of Scope

- Demonstrations for drag/trace/sequence/memory games (`shape-sorter`,
  `animal-trace`, `pattern-builder`, `word-builder`, `number-order`,
  `decode-it`, `memory-match`, `musical-memory`, `pop-freeze`,
  `story-order`, `robot-path`, `fix-it-machine`, `repeat-machine`) — a
  follow-up track may extend the proven pattern.
- Any change to narration, captions, adaptive difficulty, scoring, or content
  pools; no new persisted state, storage schema, or settings keys.
- Autoplay when voice is available (voiced first rounds stay speech-taught);
  the glyph remains as the on-demand path.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | A shared demo component performs exactly one ghost-hand tap on the round's correct element (glide → press → fade out), then returns control to the child. | must |
| FR-2 | The demo autoplays on the first round presented after entering an in-scope scene iff speech cannot be heard (sound off, or settled voice `unavailable`); it never autoplays while voiced or while voice is `pending`. | must |
| FR-3 | Each in-scope scene shows a persistent textless "watch again" glyph; tapping it replays the demo against the current round's correct element. | must |
| FR-4 | Any pointer tap during the demo ends it immediately, and that tap is consumed — it never counts as the child's answer. | must |
| FR-5 | Coverage is exactly the twelve enumerated tap-choice games; the other thirteen games render and behave identically to today. | must |
| FR-6 | Under the reduced-motion setting the hand appears at the target with a scale pulse and no glide travel. | should |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No newFrame budget impact: the demo is a bounded tween on one image; no per-frame allocation beyond Phaser tween machinery; shell bundle stays ≤200 kB (`pnpm verify` size gate). |
| NFR-2 | The demo never traps input: scene answer input is inert only until the demo ends or is skipped, and the component destroys itself on scene shutdown or round change. |
| NFR-3 | No persisted state, storage schema, or settings change: "first round" is derived from scene-entry presentation state, so a later visit behaves identically. |
| NFR-4 | Settled-voice honesty matches `voiceAvailability`: `pending` is unknown, never silent; a flip to `unavailable` before the child's first answer may start the demo for that round. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Component tests: demo performs one press on the target then hands over; a tap mid-demo destroys the hand and fires no answer; teardown on shutdown/round change leaves no live tweens or listeners. | FR-1, FR-4 |
| AC-2 | Trigger tests: silent (sound off or settled-unavailable) autoplays on first round; voiced and `pending` do not autoplay; a settle-to-unavailable flip before first answer starts it. | FR-2 |
| AC-3 | Glyph tests: every in-scope scene exposes the glyph and tapping it replays the demo for the current round's target. | FR-3 |
| AC-4 | The twelve in-scope ids are exactly the demo-wired scenes (guard test against the registry/game list); the thirteen out-of-scope scenes have no demo wiring. | FR-5 |
| AC-5 | Reduced-motion test: hand appears at target without position tween. | FR-6 |
| AC-6 | `pnpm verify` green (typecheck, lint, unit tests, journeys, bundle budget) on the integrated branch. | NFR-1–NFR-4 |

## Edge Cases

- Voice settles `unavailable` *after* the child already answered the first round correctly: no demo starts (first-answer gate).
- Child taps during the glide: demo ends, tap consumed, round remains unanswered.
- Round changes or scene shuts down mid-demo: tweens killed, listeners released, no leaked objects on the next scene.
- Glyph tapped with no valid target (round transitioning): no-op, never throws.
- Reduced motion + silent + first round: static-appear form still autoplays once.
- Feelings Faces already captions when silent; the demo still applies (watching a face being chosen teaches the tap, captions teach the words — complementary, not contradictory).

## Dependencies

- **Tracks:** none (base `master` @ `6a85d19b` includes RM-22/RM-23).
- **External:** none. New ghost-hand SVG art authored in-track (focused pass).

## Open Questions & Assumptions

- **Assumption:** "First round" means the first round presented per scene visit, re-derived on each entry — no persisted "demo seen" flag (NFR-3). A returning muted player sees the demo once per visit; the skip tap makes that cost near-zero.
- **Assumption:** The glyph is always visible on in-scope scenes (voiced or silent), since voiced children also benefit from seeing the gesture; autoplay remains silent-only.
- **Question (resolved in plan):** per-scene correct-target exposure — each in-scope scene must name its current correct element's position; the plan adds a minimal per-scene hook rather than demo code reaching into scene internals.

## References

- Roadmap RM-24 (`conductor/roadmap.md`, Next).
- `src/audio/voiceAvailability.ts` (settled-voice semantics), `src/components/RoundNarrator.ts` (muted/caption fallback), `src/components/SpeakerButton.ts` (glyph patterns), `docs/PRD.md` §4.2/§6.3.
