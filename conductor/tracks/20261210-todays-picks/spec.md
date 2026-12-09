# Add a 'Today's picks' session ritual to the Hub — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

A silent "Today's picks" ribbon row above the Hub grid shows 3 games for today,
chosen by a balanced mix from existing signals (untried → longest-not-played →
near a mastery tier threshold), refreshing by local calendar date. Tapping a
pick launches that game exactly like its grid tile.

## Problem / Motivation

With 25 games, the Hub grid asks a young child to choose from everything every
time. A small daily ritual gives an easy starting point, surfaces neglected and
nearly-mastered games, and composes with RM-17 mastery tiers and RM-18's fresh
procedural pools — without accounts, streaks, or pressure mechanics.

## Goals & Success Metrics

- **Goal:** The Hub presents 3 deterministic daily picks derived only from existing per-game signals; the grid and every launch path behave exactly as today.
- **Metric:** Seeded unit proofs for selection/determinism/edge profiles pass; a Chromium Hub journey shows the ribbon rendering and a pick launching the correct game; full `pnpm verify` green with unchanged thresholds.

## Scope

### In Scope

- Balanced-mix pick derivation from `lastPlayedAt`, `wins`, and `tierOf` (RM-17 thresholds).
- Exactly 3 picks per local calendar day, re-derived daily.
- Silent textless ribbon row above the Hub grid reusing existing tile art.
- Pick taps launching through the identical path as grid tiles.

### Out of Scope

- Parent-facing words, toggles, or settings for picks.
- Sounds or reveal ceremony.
- Stored pick state, check-offs/stamps, streaks, goals, or notifications.
- Schema/counter changes.
- Any surface other than the Hub.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Picks derive deterministically from existing signals (`lastPlayedAt`, `wins`, `tierOf`): untried first, then longest-not-played, then nearest tier threshold (1/5/15); stable tie-breaks; no stored pick state | must |
| FR-2 | Exactly 3 picks per local calendar day; identical within the day, re-derived the next day | must |
| FR-3 | Textless ribbon row above the grid reuses existing tile art; a pick tap launches its game identically to the grid tile | must |
| FR-4 | Playing a pick uses the existing launch/progress/sticker flow; no check-off, stamps, or lingering state | must |
| FR-5 | Child Hub only — no parent words, toggle, or settings surface | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No schema change (`SCHEMA_VERSION` stays 1); no new dependencies or counters — derivation only |
| NFR-2 | No-fail stance preserved: silent ribbon, no streaks/goals/notifications |
| NFR-3 | Ribbon fits the landscape Hub without crowding the grid; full `pnpm verify` green, thresholds unchanged |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Seeded unit proofs: mix priority order and deterministic tie-breaks across crafted profiles | FR-1 |
| AC-2 | Same date + signals → identical picks (stable within the day); next day → re-derived picks | FR-2 |
| AC-3 | Chromium Hub journey: ribbon renders, tapping a pick launches the correct game, grid launches unaffected | FR-3, FR-4 |
| AC-4 | Edge profiles: brand-new profile → untried picks; all played today → still 3 unique picks; picks never duplicate | FR-1, FR-5 |

## Edge Cases

- Brand-new profile (no plays anywhere): picks are untried games; derivation never throws on null signals.
- All games played today: still exactly 3 unique picks from the same deterministic mix.
- Day rollover while the app stays open: picks re-derive when the Hub next shows; no stored state to invalidate.

## Dependencies

- **Tracks:** none (composes with RM-17 `tierOf` and RM-18 pools, but needs neither)
- **External:** none

## Open Questions & Assumptions

- **Assumption:** "Today" is the device-local calendar date; timezone changes mid-day are acceptable.

## References

- Roadmap item RM-19 (`conductor/roadmap.md`)
