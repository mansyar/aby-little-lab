# Generate procedural question pools at runtime — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Replace the finite curated question pools behind counting (`countLogic`),
comparison (`moreLessLogic`), and pattern (`patternBuilderLogic`) with runtime
generators that compose fresh instances from existing art primitives, numerals,
and today's difficulty-band rules — unbounded replay variety with zero required
new textures.

## Problem / Motivation

The three domains draw rounds from finite curated pools. Repeat players exhaust
them, and expanding the pools by hand grows texture/bundle cost against the
budget. Runtime generation removes the content ceiling without a bigger asset
footprint, while staying inside the existing difficulty bands so the adaptive
difficulty contract children and parents rely on is unchanged.

## Goals & Success Metrics

- **Goal:** Counting, comparison, and pattern rounds are generated at runtime
  from existing primitives within existing band configs; no-repeat guarantees
  and solvability are preserved; unsatisfiable constraints fall back to today's
  curated draw.
- **Metric:** Seeded unit proofs per generator (band constraints, solvability,
  target coverage) pass; the three games' existing e2e journeys stay green; full
  `pnpm verify` passes with unchanged coverage thresholds and texture/bundle
  validators.

## Scope

### In Scope

- Runtime generation for all three domains: counting, comparison, pattern.
- Generation within existing difficulty bands; `adaptiveLogic` untouched.
- Deterministic behavior under the existing seeded `Rng` interface.
- Preservation of no-repeat selection and replay variety.
- Deterministic fallback to the current curated draw when constraints are
  unsatisfiable.
- At most small texture additions, only if the texture validator passes at
  current thresholds (default: zero additions).

### Out of Scope

- New games, mechanics, or UI surfaces.
- Difficulty-range or band extensions.
- Build-time pool generation.
- Storage/schema changes (progress, counters, `SCHEMA_VERSION`).
- New dependencies.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Counting rounds are generated at runtime within existing band configs; the existing no-repeat target exclusion is preserved | must |
| FR-2 | Comparison rounds are generated within `moreLessLogic` band rules; every generated round is solvable with a determinable correct answer under today's rules | must |
| FR-3 | Pattern rounds are generated following `patternBuilderLogic`'s existing per-band pattern rules; every generated pattern is completable | must |
| FR-4 | Generators reuse existing art/texture keys; a small texture addition is permitted only if `validate-textures` passes at current thresholds (default: zero additions) | must |
| FR-5 | Unsatisfiable constraints (e.g. no-repeat pool exhausted) fall back deterministically to today's curated draw; generation never throws into a live session | must |
| FR-6 | Generators consume the existing `Rng` interface and are deterministic under seeded RNG | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No new dependencies; no storage/schema change (`SCHEMA_VERSION` stays 1) |
| NFR-2 | Difficulty bands/ranges and `adaptiveLogic` semantics unchanged |
| NFR-3 | Generation cost per round is trivial; module-size and bundle validators pass unchanged |
| NFR-4 | Full `pnpm verify` green; coverage thresholds unchanged |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Seeded unit proofs show generated counting rounds respect band configs and no-repeat exclusion across seeds | FR-1 |
| AC-2 | Seeded unit proofs show generated comparison rounds respect band rules and are always solvable | FR-2 |
| AC-3 | Seeded unit proofs show generated patterns conform to per-band rules and are always completable | FR-3 |
| AC-4 | `validate-textures` passes at current thresholds; default zero new textures | FR-4 |
| AC-5 | Forcing unsatisfiable constraints yields today's curated draw deterministically; no throw in a live session | FR-5 |
| AC-6 | Same seed produces identical generated rounds (determinism proofs per generator); existing e2e journeys for the three games pass | FR-6 |

## Edge Cases

- No-repeat pool exhausted mid-session: fall back to curated draw (FR-5).
- Degenerate band config (single valid target/arrangement): generator must still
  return a valid round or fall back; never throw, never loop unboundedly.
- Repeated rounds across sessions: replay variety preserved by seeded variety,
  not by persisted state.

## Dependencies

- **Tracks:** none
- **External:** none

## Open Questions & Assumptions

- **Assumption:** Current texture-budget headroom suffices for any addition the
  generators might need; if it does not, additions drop to zero and FR-4 still
  holds.

## References

- Roadmap item RM-18 (`conductor/roadmap.md`)
