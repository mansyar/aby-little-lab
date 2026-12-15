# Raise hub tile icon legibility and label the picks ribbon — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Make the Hub's navigation surface evenly legible. Every board tile icon should
read at a comparable size regardless of which theme it belongs to, and the
Today's-picks ribbon should gain the same labels the board already shows, so a
parent can name any pick and a child can tell the two robot games apart.

## Problem / Motivation

Thirteen of the twenty-five board tiles carry a deliberate `iconDisplay: 52`
override against everyone else's default of 64, because their art's ink reaches
close to the bottom of the texture (they also carry `iconOffsetY: -44`). The
result is that half the catalogue renders roughly 19% smaller than the other
half — and the split cuts across themes, so Thinking and Play each contain both
sizes. Seen on screen during the 2026-12-11 Hub critique, the Letters and
Numbers themes read as smaller and fainter than Play and Thinking, as though
those games were disabled or secondary. A child scanning the board for a game
therefore gets an inconsistent, misleading map of what is available.

Two further gaps were recorded in the same critique. The Today's-picks ribbon is
icon-only while board tiles are labelled, so a pick cannot be named by an adult
reading the screen, and the ribbon and board disagree on how a game is
presented. Separately, `robot-path` and `fix-it-machine` both present a robot,
so a day whose three picks include both offers two tiles that a pre-reader
cannot tell apart.

## Goals & Success Metrics

- **Goal:** Every hub tile reads at parity across themes, and every ribbon pick
  is nameable.
- **Metric:** All twenty-five tiles render at >= 58 px with a spread of <= 6 px;
  every ribbon pick carries its label; the two robot tiles are visually
  distinct.

## Scope

### In Scope

- Retuning the thirteen `iconDisplay: 52` tiles toward parity, capped by what
  their art can clear without colliding with the label.
- A geometry guard and a parity guard, so both properties are asserted rather
  than pinned by value.
- Labels under Today's-picks ribbon tiles, sharing the board's label text.
- A persistent art difference between the `robot-path` and `fix-it-machine`
  tile icons.

### Out of Scope

- Narrow-theme board layout work (roadmap RM-39).
- The all-assets fidelity pass over art, sound and speech (roadmap RM-40).
- Any sound, speech or narrator change.
- New games, new content pools, or dependency bumps.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Every board tile icon renders at parity: no tile below 58 px display size, and the largest-minus-smallest display size across all 25 tiles is at most 6 px. | must |
| FR-2 | No tile's icon ink overlaps its label: the icon's bottom edge clears the label's top edge by at least 4 px in both the wide and paged layouts. | must |
| FR-3 | Each Today's-picks ribbon tile shows its game label beneath the icon, using the same label text as that game's board tile, at a font size of at least 15 px, while the tile's tap target stays at least 44 px in both dimensions. | must |
| FR-4 | `robot-path` and `fix-it-machine` are distinguishable by a persistent art difference in their tile icons, not by text alone. | must |
| FR-5 | Gesture, launch, time-up dimming, group filtering, swiping, attract animation, sticker album and sticker shelf behaviour are unchanged. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | The shell entry chunk stays within the existing 200 kB gate (191.7 kB at v1.29.0) and adds no new dependency. |
| NFR-2 | No persisted state, storage schema, or settings change; nothing new is written to `localStorage`. |
| NFR-3 | No audio, voice or caption behaviour changes; the ribbon stays silent like the board. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | A test asserts, for all 25 tiles, that `iconDisplay ?? 64` is at least 58 and that the maximum minus the minimum is at most 6. | FR-1 |
| AC-2 | A geometry test asserts icon bottom + 4 <= label top for every tile in both the wide and paged layouts. | FR-2 |
| AC-3 | A test asserts exactly one label per ribbon pick, its text equal to the board label, present after the row renders and destroyed with the row. | FR-3 |
| AC-4 | Evidence shows the two robot tile icons render differently, and each keeps a distinct silhouette at the 160 px texture size. | FR-4 |
| AC-5 | The existing hub, navigation, engagement, and ribbon-launch suites pass unchanged. | FR-5 |

## Edge Cases

- A tile whose art would collide with the label at 60 px is capped at its safe
  maximum, but never below 58; the chosen value and its reason are recorded.
- The paged layout uses different icon constants from the wide layout; both
  must be covered by the geometry guard.
- Time-up dimming must cover ribbon labels as well as ribbon icons, and must
  restore them.
- A board filter hides the ribbon entirely; labels must not survive the rebuild.
- Ribbon entry animation and page teardown must destroy the label objects with
  their tiles.
- Fewer than three picks (duplicate or unknown game ids filtered out) must
  still label every rendered pick.

## Dependencies

- **Tracks:** none.
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** 60 px is the target for the thirteen retuned tiles; each is
  lowered to its safe maximum if its art would clip, never below 58, and the
  reason is recorded in the phase evidence.
- **Assumption:** The robot distinction is achievable by editing the existing
  tile art (a tool motif or a palette shift). If it requires new illustration
  beyond that, it is deferred to roadmap RM-40 and the deferral is stated in the
  phase evidence.
- **Assumption:** Ribbon labels are consistent with the board's existing label
  pattern, so they do not conflict with the project's textless-by-default
  stance; the board already shows every game's label.

## References

- Roadmap item RM-38, `conductor/roadmap.md`.
- 2026-12-11 Hub visual critique captures (theme-by-theme board screenshots).
- `src/game/gameRegistry.ts` — the per-tile `iconDisplay` / `iconOffsetY` override.
- `src/game/hub/hubGridConstants.ts` — tile, label and ribbon constants.
- `src/game/hub/ribbonRow.ts` — the icon-only picks row.
