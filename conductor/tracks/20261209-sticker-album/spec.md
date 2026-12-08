# Add a parent-facing sticker collection album in Progress — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add a sticker album as the final page of the existing parent-gated Learning Progress overlay. The album shows every registered game's sticker for the viewed profile: earned stickers in full color with the game label and when they were earned, unearned stickers as dimmed dashed slots matching the Hub shelf, headed by an "X of N stickers" count. It is read-only and registry-driven.

## Problem / Motivation

Parents can already see per-game statistics and children see tiny stickers on Hub tiles, but there is no collection-level view answering: *Which stickers has this child earned, which games are they from, when were they earned, and what remains?* Without it, sticker progress is fragmented across the Hub tiles and only visible indirectly. The roadmap queued this as RM-10 for exactly that parent-facing completeness.

## Goals & Success Metrics

- **Goal:** A parent can open Progress, turn to the final page, and immediately understand one profile's complete sticker collection.
- **Metric:** Journey/component tests prove the album is reachable through the parental gate, reflects the viewed profile, and stays consistent across reset and backup restore; a manual browser smoke confirms the layout. No analytics are added — consistent with the family-only, on-device stance.

## Scope

### In Scope

- One final album page after the per-game stats pages, in the existing Progress overlay.
- Full grid of all registered games, in registry order, on a single page.
- Earned: full-color sticker texture, game label, earned timing from `earnedAt`.
- Unearned: dimmed dashed empty slot matching the Hub shelf, with game label.
- Parent-readable earned/total count header derived from the registry and viewed profile.
- Viewed-profile chips re-render the album without changing the active profile.
- Registry-driven: future games appear automatically and the total updates.
- Reset-all and existing backup restore/merge are reflected through the existing sticker records.

### Out of Scope

- New sticker art, games, or earning-rule changes.
- Storage schema changes or migrations.
- Child-facing album or Hub navigation changes.
- Tap actions — no detail view, no launching games from the album.
- Sharing/export UI beyond the existing backup file.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | The album is accessible only through the existing parent-gated Progress overlay, as the final page after the per-game stats pages. | must |
| FR-2 | The album presents every game in the registry, in registry order, on one grid page. | must |
| FR-3 | A count header shows earned stickers out of the registry total for the viewed profile. | must |
| FR-4 | Earned stickers render their actual sticker texture at full color with the game label and earned timing. | must |
| FR-5 | Unearned stickers render as dimmed dashed empty slots consistent with the Hub shelf, with the game label and no earned timing. | must |
| FR-6 | The album is read-only: viewing or paging it never changes the active profile, launches a game, awards a sticker, or mutates storage. | must |
| FR-7 | Switching the viewed profile re-renders the album for that profile while leaving the active profile unchanged. | must |
| FR-8 | Album contents derive from the game registry and existing sticker records, so newly registered games appear automatically. | must |
| FR-9 | Reset-all clears earned state and earned timing, and the album then shows every sticker unearned with a zero count. | must |
| FR-10 | Backup restore/merge results are reflected through the existing earned-wins sticker semantics, with no album-specific persistence. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No storage schema-version bump or migration; the album reads existing `StickerData` (`earned`, `earnedAt`). |
| NFR-2 | Reuses existing sticker textures and Hub-shelf unearned presentation; no new art or assets. |
| NFR-3 | Fits the existing overlay panel/page geometry and chevron navigation, including phone landscape sizes. |
| NFR-4 | No network, analytics, runtime AI, or additional downloads; fully on-device like the rest of Progress. |
| NFR-5 | Passes the project's configured lint, typecheck, unit, coverage, build, and validation gates without growing already over-budget modules. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | A parent-gated journey reaches the album as the final Progress page; it is not reachable from child-facing surfaces. | FR-1 |
| AC-2 | The single album page contains one cell per registered game, in registry order. | FR-2 |
| AC-3 | The header count matches the viewed profile's earned stickers and the registry total. | FR-3 |
| AC-4 | An earned sticker shows its texture, game label, and earned timing. | FR-4 |
| AC-5 | An unearned sticker shows the dimmed dashed slot and game label, with no earned timing. | FR-5 |
| AC-6 | Opening, paging, and switching viewed profiles in the album changes neither the active profile nor stored sticker data. | FR-6, FR-7 |
| AC-7 | Switching viewed-profile chips swaps the album contents to the tapped profile. | FR-7 |
| AC-8 | After reset-all, the album shows all stickers unearned and a zero count. | FR-9 |
| AC-9 | After backup restore/merge, the album reflects the merged earned stickers and timings. | FR-10 |
| AC-10 | A fresh profile shows all empty slots and a zero-of-N count. | FR-3, FR-5 |

## Edge Cases

- Fresh profile: nothing earned; all slots empty, count is zero.
- Earned sticker with `earnedAt: null` (legacy/restored data): show the sticker and label without inventing a date, and never render an invalid date.
- Viewed profile differs from active profile; album always follows the viewed profile.
- Registry grows: the new game appears unearned and the denominator increases.
- All games earned: header shows the full count; no special celebration state is required.
- Small/phone landscape panel: the single-page grid must remain legible and inside the existing panel; exact cell geometry is a plan decision.
- Earned dates near day/month boundaries: use the project's existing relative-date presentation rather than new formatting rules.

## Dependencies

- **Tracks:** none
- **External:** none. Builds on the existing sticker, storage, backup, and Progress systems.

## Open Questions & Assumptions

- **Resolved by interview:** no source document was provided; placement, unearned presentation, read-only interaction, per-cell content, final-page position, consistency edges, and exclusions above were explicitly approved.
- **Assumption:** `conductor/product.md` has no Open Questions section and no unresolved product question blocks this track; the game registry — not the documentation's game count — is canonical for album contents.
- **Assumption:** exact album grid geometry and module decomposition are implementation-plan decisions within the constraints above.

## References

- `conductor/roadmap.md` — RM-10
- `conductor/product.md` — Sticker Collection and Parent Progress Insights
- `src/components/settings/ProgressOverlay.ts`
- `src/game/hub/stickerShelf.ts`
- `src/types/index.ts` — `StickerData`
