# Add tiered mastery goals beyond the first-completion sticker — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add three mastery tiers to every game, derived from the existing per-game
completed-session wins counter: tier 1 at 1 win (today's first-completion
sticker), tier 2 at 5 wins, and tier 3 at 15 wins. The Hub sticker shelf shows
each game's sticker with a richer treatment variant per tier, crossing a tier
at session end replays the shared sticker-award celebration with the new tier
treatment, and parent Progress insights label each game's tier in words. Tiers
are computed from stored wins — no schema change, no migration.

## Problem / Motivation

The sticker is binary: earned on first completion, then there is nothing left
to grow toward. A toddler who loves one game gets no evolving goal for
replaying it, and parents see only played/not-played in insights. RM-17 exists
to give both the child and the parent a visible progression beyond the first
win. If it is not solved, replay motivation rests solely on content novelty,
and the retention hypothesis behind the sticker album stays untested at the
progression layer.

## Goals & Success Metrics

- **Goal:** Every game offers a visible, celebrated progression (1 / 5 / 15
  wins) that a 2–4-year-old can read from the sticker shelf without text, and
  that parents can read in words in Progress insights.
- **Metric:** All acceptance criteria pass with unit evidence (derivation
  boundaries, crossing detection, shelf states, insights labels), one
  seeded-wins Chromium journey asserting the tier-up moment and evolved
  shelf, and a green `pnpm verify`. The app has no analytics by design, so
  progression quality is judged by this evidence plus qualitative playtest;
  thresholds are tunable in a later track only with evidence.

## Scope

### In Scope

- One shared tier derivation from `GameProgress.wins` (tier 0 below 1 win,
  tier 1 at ≥1, tier 2 at ≥5, tier 3 at ≥15) used by the sticker shelf, the
  award flow, and parent insights.
- Sticker shelf renders each game's sticker with a per-tier treatment variant
  composed from existing textures, textlessly, for all games uniformly.
- Session-end tier crossing (wins before the session below a threshold, wins
  after at or above it) replays the existing sticker-award celebration with
  the new tier's treatment and the existing sticker sound. Tier 1 keeps
  today's first-completion moment unchanged.
- Parent Progress insights label each game's current tier in words.
- Existing profiles derive tiers from lifetime wins immediately and silently
  at launch — no migration, no replayed celebrations. Profile reset clears
  wins and tiers together, as it clears stickers today.

### Out of Scope

- Currencies, shops, notifications, daily goals, or any pressure mechanic.
- Parent-configurable thresholds, per-game custom thresholds, or next-tier
  "N wins to go" hints.
- New tier artwork or textures; a separate tier-up screen; earned-date stamps
  per tier.
- Any schema change: no new counters, no `StickerData` extension, no backup
  format or merge-rule change.
- Child-facing text of any kind for tiers (words live only in parent
  insights).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | A single shared derivation maps a game's wins counter to its tier (0: <1 win, 1: ≥1, 2: ≥5, 3: ≥15), consumed by the shelf, the award flow, and parent insights. | must |
| FR-2 | The Hub sticker shelf renders each game's sticker with the treatment variant for its current tier, textlessly and uniformly across all games, using only existing textures. | must |
| FR-3 | When a completed session's win moves the game across a tier threshold, the session-end celebration replays the shared sticker-award overlay with the new tier's treatment (tier 3 the richest) and the existing sticker sound; tier 1 is today's first-completion moment unchanged, and a non-crossing win celebrates exactly as today. | must |
| FR-4 | Parent Progress insights label each game's current tier in words, derived from the same FR-1 derivation. | must |
| FR-5 | Profiles existing at launch derive their tiers from lifetime wins silently (no migration, no celebration replay on load or restore); tier state follows the wins counter through backup restore and profile reset. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No schema change: `SCHEMA_VERSION` stays 1, `StickerData` is unchanged, and backup format/merge semantics are untouched — tiers survive restore purely by deriving from the merged wins counter. |
| NFR-2 | No new dependencies and no new texture assets; the bundle, module-size, and texture validators pass unchanged. |
| NFR-3 | The no-fail stance is preserved: tiers are never lost except by profile reset (which clears wins and stickers together, as today), no pressure mechanics are introduced, and nothing child-facing gains text. |
| NFR-4 | The full gate `pnpm verify` passes, with tier behavior additionally evidenced by a seeded-wins Chromium journey. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Derivation is exact at every boundary: 0 wins → tier 0, 1 and 4 → tier 1, 5 and 14 → tier 2, 15+ → tier 3, proven by unit tests over the shared derivation. | FR-1 |
| AC-2 | The sticker shelf renders all four tier states per game with distinct textless treatments built from existing textures, for every game, proven by component/unit tests. | FR-2 |
| AC-3 | A session crossing 4→5 wins triggers the tier-up celebration with the tier-2 treatment and sticker sound; a non-crossing win does not replay it; the tier-1 crossing keeps today's first-completion award behavior. | FR-3 |
| AC-4 | Parent Progress insights show the correct tier word for a profile seeded at each tier, proven by unit tests. | FR-4 |
| AC-5 | A profile with 20 lifetime wins shows tier-3 stickers silently on first Hub load (no celebration replay), and after profile reset shows tier 0 everywhere. | FR-5 |
| AC-6 | Schema version, `StickerData` shape, and backup merge behavior are byte-for-byte unchanged; existing storage/backup tests pass unmodified, and bundle/module-size/texture validators pass. | NFR-1, NFR-2 |
| AC-7 | The seeded-wins Chromium journey passes (crossing celebration + evolved shelf asserted in the browser) and `pnpm verify` is green on the track branch. | FR-3, NFR-4 |

## Edge Cases

- Abandoned session: no win is recorded, so no tier crossing can occur and
  nothing celebrates.
- Backup restore jumping wins past one or more thresholds: the higher tier
  simply derives on next render — silent, no celebration replay (FR-5).
- A single session crossing multiple thresholds: wins normally increment by
  exactly 1 per completed session, so this cannot occur through play; if it
  ever did (future multi-win sessions), only the highest newly crossed tier
  celebrates.
- Profile switch: tiers always derive from the active profile's wins, never
  from another profile's counters.
- Profile reset: wins return to zero and tiers derive back to tier 0,
  matching today's sticker reset behavior.

## Dependencies

- **Tracks:** none required to start. The sticker album, tap-to-place input
  (RM-16), and the unified verify gate (RM-20) are already merged ancestors
  of the base branch.
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** The 1 / 5 / 15 thresholds are a deliberate first guess. The
  app ships no analytics, so there is no retention data to tune against yet;
  thresholds change later only with playtest evidence.
- **Assumption:** Tier treatments (e.g. frame/glow/star composition) are
  achievable by composing existing textures at runtime within the current
  texture/bundle budgets. If composition proves infeasible in Phase 2, fall
  back to the plainest distinguishable treatment and record the deviation.
- **Assumption:** `wins` increments exactly once per completed session in the
  shared result-recording path, and every game routes completions through it;
  derivation and crossing detection both rely on that single bookkeeping
  point.

## References

- `conductor/roadmap.md` item RM-17 (origin of this track).
- `src/types/index.ts` — `StickerData`, `GameProgress` (`wins` counter).
- `src/game/progressLogic.ts` — result recording where wins are booked.
- `src/game/hub/gridShelf.ts` — sticker shelf rendering.
- `src/scenes/gameSceneView.ts` — shared sticker-award celebration.
- `src/game/insightsSummary.ts` — parent insights summary.
