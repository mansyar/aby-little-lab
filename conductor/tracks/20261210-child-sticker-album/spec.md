# Give the child a sticker album on the Hub — Specification

## Overview

Replace the Hub's unused top-left component — the ProfileChip avatar/profile-switch
chip — with a "My stickers" entry tile that opens the child's own sticker album:
a full-screen grid of all 25 games where earned stickers show in colour with
mastery-tier stars underneath, and unearned games show as soft silhouettes.
Tapping an earned sticker celebrates and opens that game; tapping a silhouette
gives a gentle wiggle. The parent album in Settings/Progress is unchanged.

## Problem / Motivation

The sticker collection is currently invisible to the child: the full album lives
on the parent-gated Progress page (`src/components/settings/stickerAlbum.ts`),
and the Hub shows only a small earned-sticker shelf (`HubScene.ts` — "Read the
active profile's sticker flags directly: the shelf already…"). Meanwhile the
prime top-left Hub spot is occupied by the ProfileChip
(`HubScene.ts:83` — "Profile chip + picker: active avatar, switch UI (top-left,
kid-tappable)"), which exists for switching between profiles in a household
that, by the product's current reality, has exactly one child player — so the
chip is dead UI. Giving the top-left spot to the album makes the child's own
collection legible and motivating ("look what I've collected — and there are
more to get"), which is the natural child-facing payoff of the earns/tier
systems already shipped.

## Goals & Success Metrics

- **Goal:** From the Hub's top-left tile, the child opens an album showing all
  25 games as colour stickers (earned, with tier stars) or silhouettes
  (unearned), and can tap a sticker to replay its game.
- **Metric:** Album slots derive exactly from `GAME_REGISTRY` × the active
  profile's sticker flags and mastery tiers; earned taps launch the game scene
  via the Hub's existing navigation; silhouettes never navigate. Covered by
  derivation unit tests, Hub wiring tests, and an e2e journey.

## Scope

### In Scope

- **Hub entry:** the album tile takes the ProfileChip's top-left placement on
  the Hub. The chip is no longer placed on the Hub; if Hub placement is its
  only consumer, the component and its tests are retired with it.
- **Album view:** a dedicated full-screen album view (the Hub board is replaced
  while it is open) with a back control returning to the Hub board. Grid of
  exactly the `GAME_REGISTRY` games (25), derived read-only from the active
  profile.
- **Slot rendering:** earned → existing sticker texture in colour plus a row of
  tier stars underneath (tier from existing mastery thresholds 1/5/15);
  unearned → the same texture as a soft silhouette (tint/alpha), no new art.
- **Interactions:** tap earned sticker → celebration pop with the existing
  success sound, then launch that game through the Hub's existing scene
  navigation; tap silhouette → gentle wiggle only; back tile → Hub board.
- **Tests:** derivation unit tests (slot count, earned/silhouette split, star
  counts at tier boundaries), Hub wiring tests (tile placement, chip absence,
  open/back, tap routing), and an e2e journey over a fixture profile with
  earned stickers.

### Out of Scope

- The parent sticker album in Settings/Progress, and the Hub earned-sticker
  shelf — both unchanged this track.
- The profile system itself: no storage/schema/settings changes, no profile
  data removal. Only the chip's Hub placement is retired; any Settings-side
  profile management is untouched.
- New sticker art, new sounds, or any change to earning/tier rules — the album
  only reads existing sticker flags and mastery tiers.
- Editing album contents (no spending, gifting, or rearranging stickers).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | The Hub's top-left spot shows the album entry tile in place of the ProfileChip; tapping it opens the album view. | must |
| FR-2 | The album lists exactly the `GAME_REGISTRY` games (25); each slot is earned-colour or silhouette according to the active profile's sticker flag for that game. | must |
| FR-3 | Earned stickers show tier stars reflecting the game's mastery tier (existing thresholds 1/5/15 completions); unearned slots show no stars. | must |
| FR-4 | Tapping an earned sticker plays the celebration pop/sound and launches that game; tapping a silhouette wiggles gently and never navigates. | must |
| FR-5 | A back control returns from the album to the Hub board; album contents re-derive from the active profile on every open. | must |
| FR-6 | Parent album, Hub shelf, earning/tier logic, and profile storage behave exactly as today. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Read-only derivation: no persisted state, storage schema, or settings change — the album renders from existing profile flags and tier helpers. |
| NFR-2 | No new art assets or bundle risk: silhouettes reuse sticker textures via tint/alpha; shell bundle stays ≤200 kB (`pnpm verify` size gate). |
| NFR-3 | Reduced-motion and sound settings honoured: pop/wiggle follow the existing reduced-motion handling; celebration sound stays silent when sound is off. |
| NFR-4 | Clean teardown: album listeners/objects are removed on close and scene shutdown, matching existing Hub overlay behaviour. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Unit tests: derivation yields exactly 25 registry slots; earned/silhouette split follows profile flags; star counts correct at tier boundaries (0, 1, 4, 5, 14, 15 completions). | FR-2, FR-3 |
| AC-2 | Hub tests: album tile occupies the top-left spot and the ProfileChip is absent from the Hub; open/back works; tapping an earned slot routes to its game scene; tapping a silhouette stays in the album. | FR-1, FR-4, FR-5 |
| AC-3 | E2E: with a fixture profile holding earned stickers at different tiers, the album shows colour + stars for earned games and silhouettes for the rest; tapping an earned sticker loads that game. | FR-2, FR-3, FR-4 |
| AC-4 | Existing parent-album and Hub-shelf tests stay green, unchanged in behaviour. | FR-6 |
| AC-5 | `pnpm verify` green (typecheck, lint, unit tests, journeys, bundle budget) on the integrated branch. | NFR-1–NFR-4 |

## Edge Cases

- **Fresh profile (nothing earned):** the album opens as an all-silhouette grid — an invitation, not an error; taps only wiggle.
- **Everything earned:** a full-colour grid with stars; every tap replays its game.
- **Rapid taps during the pop:** a second tap mid-celebration must not double-launch or corrupt navigation — launch at most once per tap intent.
- **Sound off / reduced motion:** the pop is silent/static; navigation still happens.
- **Profile switching:** no longer reachable from the Hub after this track (by design, per the single-profile household); profile data itself is untouched.

## Dependencies

- **Tracks:** none (base `master` @ `a5c36ae4` includes RM-25 co-play prompts, RM-24 watch-me, RM-23 procedural round two, RM-22 Help fix).
- **External:** none. Sticker textures and tier helpers already exist (`stickerKeyForGame`, `src/game/masteryTiers.ts`); no new assets.

## Open Questions & Assumptions

- **Assumption:** "Unused component on top left" is the ProfileChip (avatar/profile-switch chip, top-left inset). Replacing its Hub placement retires profile switching from the Hub only; the profile system and storage are not modified.
- **Assumption:** The album is a full-screen takeover of the Hub board while open (overlay-style within the Hub scene, reusing its game navigation), with a back control — not a separate scene — unless implementation finds the nav seam cleaner otherwise.
- **Assumption:** The existing Hub earned-sticker shelf stays as-is this track; the album tile replaces the chip, not the shelf.

## References

- Roadmap RM-26 (`conductor/roadmap.md`, Later — pulled up on user selection).
- `src/scenes/HubScene.ts` (ProfileChip placement line 83, shelf derivation lines 102–105), `src/components/ProfileChip.ts`, `src/components/settings/stickerAlbum.ts` (parent album, unchanged), `src/game/masteryTiers.ts` (tier thresholds/`tierOf`), `src/game/gameRegistry.ts` (`GAME_REGISTRY`, `stickerKeyForGame`), `docs/PRD.md`.
