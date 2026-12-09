# Procedural round two: programming games and thin pools — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Round two of the RM-18 procedural-pools pattern, applied where replay content
still runs out fastest: the programming trio (Robot Path, Fix-It Machine,
Repeat Machine) becomes grammar-generated, and the four thin authored pools
(Animal Trace, First Sounds, Big & Small, Color Match) grow — two pools by
new art, two by data-only expansion from textures already in the app.

## Problem / Motivation

RM-18 proceduralized counting, comparison, and pattern rounds. The remaining
ceilings: Fix-It serves the same six authored jobs in the same toy order every
sitting; Robot Path boards generate but from only six spec shapes whose band-3
ceiling is 6 steps and 1 rock; Repeat Machine repeats one authored
action/count ladder; Animal Trace knows 6 pairs, First Sounds 12 words, Big &
Small 6 toys, and Color Match one object per colour. A child who replays
these games meets the same content quickly, and nothing in the adaptive band
system widens them (three of these games are fixed-by-design).

## Goals & Success Metrics

- **Goal:** Every sitting of the seven in-scope games deals materially
  different rounds, with unchanged difficulty contracts (ladder positions,
  bands, round counts, deals).
- **Metric:** Seeded property tests over many seeds prove generator legality
  and in-playthrough distinctness, and pool-size floors hold (FR-4–FR-7).

## Scope

### In Scope

- Robot Path band-3 widening (longer routes, more rocks).
- Fix-It Machine grammar generation replacing the six authored jobs.
- Repeat Machine seeded action dealing (count ladder unchanged).
- Animal Trace: two new pairs with new SVG art (pool 6 → 8).
- First Sounds: phonics list grown from `WORD_POOL` pictures (≥18 words,
  ≥12 initial letters).
- Big & Small: toy list grown from already-loaded textures (6 → ≥10 types).
- Color Match: second object texture for at least four of the six colours,
  dealt seeded (colours and pools unchanged).
- PRD/TDD count sync for the seven games.

### Out of Scope

- Shadow Match's twelve-object pool (deferred; a later track if wanted).
- New games, new colours in Color Match, adaptive changes of any kind.
- Cross-sitting memory of served rounds (no storage/schema change).
- Changing round counts, deals, win targets, or ladder positions anywhere.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Robot Path keeps generated boards and the fixed ladder positions/bands (1,1,2,2,3,3); band 3 widens — rung 5 at 4–6 steps with 1 rock, rung 6 at 6–8 steps with 2 rocks. Every generated route stays playable (solution walks start→star, rocks off-route). | must |
| FR-2 | Fix-It Machine jobs are grammar-generated: toys dealt seeded and distinct within a playthrough (all six used once); program length by position 3,3,4,4,5,5 with distinct tools; similarity band by position different, different, related, related, same-family, same-family; bug index never 0; wrong tool never among the correct program's tools; the seeded repair tray is unchanged. | must |
| FR-3 | Repeat Machine keeps the 2,2,3,3,4,4 count ladder and target-dot rules; the move action is dealt seeded in shuffled cycles — no action repeats until all four actions have appeared. | must |
| FR-4 | Animal Trace pool grows 6 → 8 pairs via two new animal+food pairs with new SVG art in the existing style, preloaded through the game's existing art group; deal-3-distinct and adaptive path behaviour unchanged. | must |
| FR-5 | First Sounds phonics list grows from the existing `WORD_POOL` pictures to at least 18 words spanning at least 12 initial letters; sound-confusable pairs and the band ladder unchanged. | must |
| FR-6 | Big & Small toy list grows 6 → at least 10 types drawn from textures the game already loads; every toy appears at both scales; scale-factor bands and win target unchanged. | must |
| FR-7 | Color Match keeps its six colours and easy/hard pools; at least four colours gain a second object texture (new SVG art, fill equal to the colour's swatch), and the dealt card's texture variant is seeded. | must |
| FR-8 | PRD (and TDD where it records these contracts) updated for the seven games' new pools/generators; `node scripts/validate-docs.js` passes. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No storage, schema, or progress change; adaptive bands untouched — Robot Path, Fix-It Machine, and Repeat Machine remain fixed-by-design with no adaptive shift. |
| NFR-2 | Generators use the existing seeded `Rng`/`shuffle` helpers only, are reproducible under seed, and keep bounded-retry fallbacks (e.g. Robot Path's deterministic fallback) so a pathological `Rng` still yields a legal round. |
| NFR-3 | New SVGs follow the current asset contract (512 viewBox, flat fills, existing stroke/style, swatch-fill equality for Color Match) and load through existing preload groups; preload/manifest tests pass. |
| NFR-4 | No new dependencies; generation cost stays within today's bounded attempt caps. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Seeded tests (many seeds): every Robot Path round's solution walks start→star inside its rung's step range with the rung's rock count off-route; rung 6 reaches 7–8-step routes for some seeds. | FR-1 |
| AC-2 | Seeded tests (many seeds): Fix-It playthroughs show six distinct toys, program lengths 3,3,4,4,5,5, band sequence by position, distinct tools, bug index ≥ 1, wrong tool ∉ program, exactly one wrong card; same seed deals the same playthrough. | FR-2 |
| AC-3 | Seeded tests: Repeat Machine rounds keep counts 2,2,3,3,4,4 and no action repeats within a shuffled cycle of four. | FR-3 |
| AC-4 | Pool floors asserted in tests: Animal Trace ≥ 8 pairs (distinct animals and foods), First Sounds ≥ 18 words / ≥ 12 letters, Big & Small ≥ 10 toy types, Color Match ≥ 4 colours with ≥ 2 textures each. | FR-4, FR-5, FR-6, FR-7 |
| AC-5 | Full suite + build + `validate-docs` green; no storage-schema or adaptive-logic files changed. | FR-8, NFR-1 |

## Edge Cases

- A pathological `Rng` (always 0 / always ~1) must still terminate with legal rounds via the existing bounded retries/fallbacks.
- Fix-It grammar sampling must not starve: with 8 tools and length ≤ 5 distinct picks + band-filtered wrong tool outside the program, sampling stays satisfiable; rejection bounds mirror existing caps.
- Repeat Machine's 6 rounds over 4 actions: the second shuffled cycle may repeat the previous round's action at the seam — acceptable, recorded here.
- New Animal Trace pairs need authored path waypoints like the current six; a pair without waypoints must fail tests, not ship silently.

## Dependencies

- **Tracks:** none (RM-18's generator pattern is the precedent, already merged).
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** "Add longer routes" for Robot Path means rung 6 reaching 6–8 steps with 2 rocks (rung 5 stays 4–6 steps / 1 rock); ladder positions and bands unchanged.
- **Assumption:** Color Match growth is texture variants per existing colour, not new colours — six colours is the curriculum ceiling for this age.
- **Assumption:** Big & Small's new toys reuse textures already preloaded for the game (data-only); Animal Trace and Color Match are the only pools receiving new SVG files.
- **Assumption:** No cross-sitting round memory — distinctness is guaranteed within a playthrough only (RM-18 precedent).

## References

- Roadmap RM-23 (`conductor/roadmap.md`).
- RM-18 archive spec: `conductor/archive/20261210-procedural-pools/spec.md`.
- `docs/PRD.md` §3.2, §3.6, §3.12, §3.15, §3.23, §3.24 and the Repeat Machine section.
- `src/game/robotPathLogic.ts`, `src/game/fixItMachineLogic.ts`, `src/game/repeatMachineLogic.ts`.
