# Co-play prompts for grown-up and child — Specification

## Overview

Add gentle, always-on co-play prompts to six conversation-rich games: between
rounds, a small adult-facing prompt line appears beside the round-report moment
("Why do you think she's happy?", "Count them out loud together"), with the
existing speaker glyph to hear it spoken on tap. The grown-up asks and discusses;
the child still makes every tap. No mode, no toggle, no scoring change — if no
grown-up is present the line simply sits unanswered and harmless.

## Problem / Motivation

This app is played by one child, usually with a parent beside them. Today the
grown-up has no in-game role: rules are textless for the child, narration speaks
only to the child, and the only "try together" guidance lives on the parent-only
Progress page (`insightsGuidance.ts` — "Try X together next"), invisible during
play. The six most conversational games (Feelings Faces, Story Order, How Many,
Add It Up, Pattern Builder, Odd One Out) are natural discussion moments — naming
feelings, recounting a story, counting aloud, predicting a pattern, explaining
why one doesn't belong — but nothing invites the grown-up into them.

## Goals & Success Metrics

- **Goal:** A grown-up beside the child gets one well-timed, specific thing to
  say between rounds in the six games, without changing how the child plays.
- **Metric:** In each of the six scenes, completing a round presents a prompt
  from that game's curated pool (rotating, no repeats within a playthrough
  while the pool lasts); the prompt is text + tap-to-hear, never auto-spoken;
  the child's next input proceeds to the next round exactly as today. Covered
  by unit tests for the pool/rotation and per-scene wiring tests plus e2e.

## Scope

### In Scope

- A pure-logic prompt module (`src/game/coPlayPrompts.ts`): one curated pool
  per in-scope game (aim 6–8 lines each), seeded rotation with no repeats
  within a playthrough while the pool lasts, mirroring the `Rng` patterns
  shipped in RM-18/RM-23.
- A shared between-rounds prompt strip component (`src/components/`): small
  adult-facing text line + `SpeakerButton` tap-to-hear (existing component),
  shown at each scene's round-report/celebration seam and dismissed by the
  child's normal progression to the next round.
- Coverage: exactly six games — `feelings-faces`, `story-order`, `how-many`,
  `add-it-up`, `pattern-builder`, `odd-one-out`.
- Copy principles: addressed to the grown-up in second person, specific to the
  game's moment, gentle and never corrective of the child ("Ask why…",
  "Count them out loud together", "What comes next?").
- Tests: pool/rotation unit tests (coverage guard equals the six ids, seeded
  no-repeat), component tests (shows/hides, tap-to-hear honours mute), a
  wiring test per scene, and e2e journey checks for at least two scenes.

### Out of Scope

- Prompts in the other nineteen games; alternating-turn rounds where the
  grown-up taps answers (a follow-up track may consider it, with scoring
  implications decided then).
- Any change to narration, adaptive difficulty, scoring, mastery, or sticker
  logic; no new persisted state, storage schema, or settings keys — prompt
  rotation is in-memory per playthrough.
- Progress-page changes (the existing "try together" guidance stays as-is) and
  any co-play mode/toggle in Settings or on the Hub.
- Per-scenario derived prompts (e.g. from Feelings scenario text); pools are
  per-game for this track.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | A pure-logic module holds one curated prompt pool per in-scope game and deals prompts in seeded rotation with no repeats within a playthrough while the pool lasts. | must |
| FR-2 | Each in-scope scene presents the prompt strip between rounds at its round-report seam, after the round completes and before the next round is answered. | must |
| FR-3 | The strip shows adult-facing text plus a speaker glyph; tapping the glyph speaks the prompt (sound-settings/mute honoured exactly like narration replay); the prompt is never auto-spoken. | must |
| FR-4 | The strip is non-blocking: the child's normal progression input dismisses it and advances play exactly as today; no extra tap is ever required to dismiss. | must |
| FR-5 | Coverage is exactly the six enumerated games; the other nineteen games render and behave identically to today. | must |
| FR-6 | The grown-up never answers: every answer input, score, and adaptive signal comes from the child, unchanged. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No bundle/frame risk: prompt pools are small string arrays; the strip is one text object + one glyph, torn down with the scene; shell bundle stays ≤200 kB (`pnpm verify` size gate). |
| NFR-2 | No persisted state, storage schema, or settings change: rotation derives from the playthrough's seeded `Rng`, so a later session behaves fresh. |
| NFR-3 | Muted/silent honesty: tap-to-hear under sound-off or unavailable voice stays silent, matching `RoundNarrator` replay semantics; text remains visible regardless. |
| NFR-4 | Child-facing surface unchanged: the strip carries no child instruction and never competes with the round's own narration or report line. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Unit tests: each pool is non-empty and copy-screened; seeded rotation never repeats within a playthrough while pool entries remain; coverage guard — pools exist for exactly the six ids. | FR-1, FR-5 |
| AC-2 | Component tests: strip shows prompt text, tap-to-hear speaks it when sound is on and stays silent when muted, teardown on scene shutdown leaves no live listeners. | FR-3 |
| AC-3 | Per-scene wiring tests for all six scenes: completing a round shows the strip; the child's progression input advances to the next round with no extra tap and no lost answer. | FR-2, FR-4, FR-6 |
| AC-4 | The nineteen out-of-scope scenes have no prompt wiring (guard test against the registry). | FR-5 |
| AC-5 | E2E: at least two in-scope journeys show the strip between rounds and complete normally. | FR-2, FR-4 |
| AC-6 | `pnpm verify` green (typecheck, lint, unit tests, journeys, bundle budget) on the integrated branch. | NFR-1–NFR-4 |

## Edge Cases

- No grown-up present: the text sits unanswered; the child plays on unaware — no penalty, no repeat nagging beyond the normal between-rounds cadence.
- Sound off / voice unavailable: tap-to-hear is silent; the text line still shows (adult can read it).
- Playthrough longer than the pool: rotation reshuffles; repeats become possible only after every entry has appeared once.
- Round ends via scene exit or app backgrounding mid-strip: listeners and objects tear down with the scene; next visit re-derives rotation from its own seeded `Rng`.
- Reduced-motion setting: the strip simply appears (no tween) — motion, if any, must follow the existing reduced-motion handling.

## Dependencies

- **Tracks:** none (base `master` @ `afc00522` includes RM-23 procedural round two, RM-22 Help fix, RM-24 watch-me).
- **External:** none. Prompt copy is authored in-track (parent-voice lines, no external assets).

## Open Questions & Assumptions

- **Assumption:** "Between rounds" is each scene's existing round-report/celebration seam (the moment today's report line shows); the plan wires the strip there per scene rather than inventing a new interstitial screen.
- **Assumption:** One prompt per completed round in in-scope games, cadenced exactly like the report moment — frequent enough to invite talk, spaced by play itself.
- **Question (resolved in plan):** exact per-scene seam names differ; the plan adds a minimal per-scene adoption point rather than the strip reaching into scene internals.

## References

- Roadmap RM-25 (`conductor/roadmap.md`, Later — pulled up on user selection).
- `src/game/insightsGuidance.ts` (existing Progress-page "try together" guidance), `src/components/SpeakerButton.ts` (tap-to-hear glyph), `src/components/RoundNarrator.ts` (mute/replay semantics), `src/game/gameRegistry.ts` (the six ids), `docs/PRD.md`.
