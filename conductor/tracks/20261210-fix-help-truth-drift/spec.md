# Fix parent Help truth drift and derive counts from the registry — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Correct the parent-facing Help copy that still describes the pre-tier,
24-game suite, and derive its numbers from the live registry and mastery
constants so the copy cannot silently go stale again when games are added or
tiers are retuned. The same pass corrects the stale 24-game passages in
`conductor/product.md`. Promoted from roadmap item RM-22.

## Problem / Motivation

The Help topic "How progress and difficulty work" (`progress-adaptive` in
`src/components/settings/helpContent.ts`) tells parents "22 of 24 games adapt
to recent answers" and the intro mentions only "three-win mastery". Both are
stale: 23 of 25 games adapt (PRD §4.8), and parents now see 1/5/15 mastery
tier phrases in Progress that Help never explains. The unit test pins the
stale literals, so drift is locked in rather than caught, and
`scripts/validate-docs.js` covers neither `helpContent.ts` nor numbers inside
`conductor/product.md` (lines 11 and 59 still describe a 24-game suite/report).
Parents acting on Help get wrong expectations; every future game addition or
tier retune risks repeating the drift.

## Goals & Success Metrics

- **Goal:** Every count and tier claim in the progress Help topic is true by
  construction, derived from `GAME_REGISTRY` and the mastery constants.
- **Metric:** The regression test computes expectations independently from
  the registry/constants and fails on stale copy (red before the fix, green
  after); `conductor/product.md` contains no stale 24-game claims.

## Scope

### In Scope

- Derive the adaptive/total game counts in the `progress-adaptive` Help topic
  from `GAME_REGISTRY` (total = registry length; adaptive = total minus the
  declared fixed-design set: `robot-path`, `fix-it-machine`).
- Derive tier wording from the mastery tier constants/phrases so retuning
  tiers updates Help; intro names both the 3-win mastery star and the tiers.
- Rewrite the pinning test assertions to compute expected strings
  independently from the registry/constants.
- Correct the stale suite/report facts in `conductor/product.md` (lines 11
  and 59), verified against code constants.

### Out of Scope

- Other parent-facing copy (settings labels, guidance strings, other Help
  topics) beyond the `progress-adaptive` topic and intro.
- Any change to tier/star mechanics, adaptivity behavior, storage, or schema.
- PRD/TDD/README corrections (already covered by `validate-docs`).

## Bug Details

- **Reproduction steps:**
  1. Open Settings → Help → "How progress and difficulty work".
  2. Read "22 of 24 games adapt to recent answers" and the intro's
     "three-win mastery" with no mention of tiers.
  3. Compare with Progress, which shows 25 games and 1/5/15 tier phrases.
- **Expected behavior:** Help states 23 of 25 games adapt and explains both
  the 3-win mastery star and the 1/5/15 tiers, with numbers that track the
  registry/constants automatically.
- **Actual behavior:** Help states 22 of 24 and never mentions tiers; the
  test pins those stale literals.
- **Root-cause hypothesis:** Hand-maintained numeric literals in
  `helpContent.ts` with a test asserting the literals verbatim; no validator
  covers Help copy or `product.md` numbers.
- **Regression test:** `helpContent.test.ts` assertions rewritten to derive
  the expected adaptive/total counts and tier wording from `GAME_REGISTRY`
  and the mastery constants — must fail against the current literals and pass
  after derivation.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | The `progress-adaptive` Help topic's game counts are derived from `GAME_REGISTRY` at render: total is the registry length; adaptive is total minus the declared fixed-design set (`robot-path`, `fix-it-machine`). No hand-maintained count literals remain in the topic. | must |
| FR-2 | Tier wording in the Help copy is derived from the mastery tier constants/phrases (`MASTERY_TIER_THRESHOLDS` and tier names), so retuning tiers changes the copy without editing strings. | must |
| FR-3 | The Help intro names both the 3-win mastery star and the 1/5/15 tiers parents see in Progress. | must |
| FR-4 | The Help unit test computes expected counts/wording independently from the registry/constants (not by importing the derivation under test) and fails when the rendered copy disagrees. | must |
| FR-5 | `conductor/product.md` lines 11 and 59 state the current suite size and report facts, verified against code constants. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Copy-only change: no behavior, storage, schema, dependency, or visual-layout changes beyond the corrected strings. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Rendered `progress-adaptive` copy states the adaptive count and total computed from `GAME_REGISTRY` minus the declared fixed-design set (23 of 25 today), with no count literals in the topic source. | FR-1 |
| AC-2 | Rendered tier wording matches the mastery tier constants/phrases; changing thresholds in a test fixture changes the derived expectation, proving derivation. | FR-2 |
| AC-3 | The Help intro text mentions both the 3-win mastery star and the tiers. | FR-3 |
| AC-4 | The rewritten test fails when run against the pre-fix literals (verified red before the fix) and passes after; a registry addition changes the rendered total without editing Help. | FR-4 |
| AC-5 | `conductor/product.md` contains no "24 distinct mini-games" / 24-game report claims; suite/report facts match code constants. | FR-5 |
| AC-6 | Full quality gates pass (typecheck, unit, build, e2e, docs validation) with no unrelated changes. | NFR-1 |

## Edge Cases

- A game added to `GAME_REGISTRY` increments the rendered total (and adaptive
  count unless declared fixed-design) with no Help edit.
- A game removed from the declared fixed-design set, or a set entry missing
  from the registry, is caught by the test's independent computation.
- Tier thresholds retuned: derived wording follows the constants; the test
  expectation follows the same constants independently.

## Dependencies

- **Tracks:** none
- **External:** none

## Open Questions & Assumptions

- **Assumption:** Repeat Machine counts as adaptive (PRD §4.8: 23 of 25 adapt;
  only Robot Path and Fix-It Machine are fixed by design).
- **Assumption:** `product.md` is corrected manually — Markdown cannot derive
  at render; its acceptance is grep-cleanliness plus verification against
  code constants. Runtime derivation applies to the shipped Help copy.

## References

- Roadmap item RM-22 (`conductor/roadmap.md`)
- `docs/PRD.md` §4.7–§4.8 (23 of 25 adaptive; 1/5/15 tiers; 3-win star)
- `src/components/settings/helpContent.ts` (`progress-adaptive` topic)
- `src/game/gameRegistry.ts` (`GAME_REGISTRY`), `src/game/masteryTiers.ts`
