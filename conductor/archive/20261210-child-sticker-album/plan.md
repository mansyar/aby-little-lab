# Give the child a sticker album on the Hub — Implementation Plan

> **Branch:** `feat/20261210-child-sticker-album`
> **Base:** `master` @ `a5c36ae4977bcb9df0119b0ba3411224be596274`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Album derivation and view component

- **Goal:** Pure derivation of the 25 album slots plus the child-facing album view (colour/silhouette slots, tier stars, pop/wiggle hooks).
- **Depends on:** none
- **Covers:** FR-2, FR-3, AC-1
- **Touches:** `src/game/childStickerAlbum.ts` (or the logic home the codebase patterns suggest), `src/components/ChildStickerAlbum.ts`, `src/__tests__/game/childStickerAlbum.test.ts`, `src/__tests__/components/childStickerAlbum.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/game/childStickerAlbum.test.ts src/__tests__/components/childStickerAlbum.test.ts`
- **Status:** verified

- [x] **P1.T1: Slot derivation** — covers: FR-2, FR-3
  - [x] **P1.T1.1: `deriveAlbumSlots(profile)`** — one slot per `GAME_REGISTRY` game: `gameId`, earned flag from the profile's sticker flags, tier (existing `tierOf`/thresholds) and star count for earned slots
  - [x] **P1.T1.2: Boundary tests** — 25 slots always; fresh profile all-silhouettes; star counts at 0/1/4/5/14/15 completions
- [x] **P1.T2: Album view component** — covers: FR-2, FR-3
  - [x] **P1.T2.1: Grid rendering** — earned stickers via existing `stickerKeyForGame` textures in colour with star row; silhouettes via tint/alpha of the same textures
  - [x] **P1.T2.2: Interaction hooks** — earned tap → pop callback (sound honours sound settings, motion honours reduced-motion); silhouette tap → wiggle callback; teardown leaves no live listeners

## Phase 2: Hub integration (album tile replaces ProfileChip)

- **Goal:** The top-left Hub spot opens the album instead of the profile chip; earned taps launch games through existing Hub navigation; back returns to the board.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-4, FR-5, FR-6, AC-2, AC-4
- **Touches:** `src/scenes/HubScene.ts`, `src/components/ProfileChip.ts` (retire if Hub-only), `src/__tests__/scenes/hubScene.test.ts`, `src/__tests__/components/ProfileChip.test.ts` (retire/relocate if unused)
- **Verification:** `pnpm vitest run src/__tests__/scenes/hubScene.test.ts` and parent-album/shelf suites; `pnpm typecheck`
- **Status:** verified

- [x] **P2.T1: Replace the chip** — covers: FR-1
  - [x] **P2.T1.1: Album tile at top-left** — same placement/inset the chip occupied; tap opens the album view
  - [x] **P2.T1.2: ProfileChip disposition** — remove from Hub; delete component + tests if no other consumer remains, otherwise leave the component unused-by-Hub and note why
- [x] **P2.T2: Album wiring** — covers: FR-4, FR-5, FR-6
  - [x] **P2.T2.1: Open/back** — board replaced by album on open, restored on back; contents re-derive on every open
  - [x] **P2.T2.2: Tap routing** — earned tap pops then launches the game scene via existing Hub nav (at most once during the pop); silhouette tap wiggles in place; shelf and parent album untouched

## Phase 3: Journeys and docs sync

- **Goal:** E2E proof with an earned-sticker fixture; living docs describe the child album and the chip's removal; full gates green.
- **Depends on:** Phase 2
- **Covers:** AC-3, AC-5
- **Touches:** `e2e/journeys/hub*.spec.ts` (hub journey equivalent), `docs/PRD.md`, `docs/TDD.md`, `conductor/product.md`, `README.md` (only where Hub/profile-chip behaviour is described), `conductor/tracks/20261210-child-sticker-album/verification/`
- **Verification:** `pnpm playwright test e2e/journeys/<hub journey>`, `pnpm verify`, `node scripts/validate-docs.js`
- **Status:** verified

- [x] **P3.T1: E2E journey** — covers: AC-3
  - [x] **P3.T1.1: Fixture profile with earned stickers at mixed tiers** — open album from top-left tile, assert colour/stars vs silhouettes, tap an earned sticker and assert its game scene loads, go back
- [x] **P3.T2: Doc sync** — covers: AC-5
  - [x] **P3.T2.1: PRD/TDD/product.md** — child album behaviour, chip retirement from Hub, read-only derivation contract
- [x] **P3.T3: Integrated verification** — covers: AC-5
  - [x] **P3.T3.1: `pnpm verify`** green incl. bundle budget; evidence recorded under `verification/integrated.md`
