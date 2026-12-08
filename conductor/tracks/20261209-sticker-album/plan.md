# Add a parent-facing sticker collection album in Progress — Implementation Plan

> **Branch:** `feat/20261209-sticker-album`
> **Base:** `master` @ `62ec7940`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Album model & cell presentation

- **Goal:** Registry-driven album cells, count, and earned/unearned rendering exist as a tested module, before any overlay wiring.
- **Depends on:** none
- **Covers:** FR-2, FR-3, FR-4, FR-5, FR-8; AC-2, AC-3, AC-4, AC-5, AC-10; NFR-1, NFR-2, NFR-5
- **Touches:** `src/components/settings/stickerAlbum.ts` (new), `src/__tests__/components/settings/stickerAlbum.test.ts` (new)
- **Verification:** `pnpm test -- --run src/__tests__/components/settings/stickerAlbum.test.ts && pnpm typecheck && pnpm check`
- **Status:** verified

- [x] **P1.T1: Album view-model builder** — covers: FR-2, FR-3, FR-8
  - [x] **P1.T1.1:** Build ordered cells from `GAME_REGISTRY` + the viewed profile's sticker record (`stickerKeyForGame` keys, labels, earned flags, relative earned-date labels via `progressLogic` semantics — omitted when `earnedAt` is null/invalid).
  - [x] **P1.T1.2:** Derive the earned/total header values, including the fresh-profile zero case.
- [x] **P1.T2: Album cell & grid rendering** — covers: FR-4, FR-5, NFR-2, NFR-3
  - [x] **P1.T2.1:** Earned cell — full-color sticker texture (`displayScale`), label, earned-date text.
  - [x] **P1.T2.2:** Unearned cell — dimmed dashed slot using the `EMPTY_SLOT_*` presentation constants, label, no date, touch-inert.
  - [x] **P1.T2.3:** Single-page grid geometry fitting the existing panel; all objects registered in the overlay lifecycle bucket.

## Phase 2: Progress overlay integration

- **Goal:** The album is reachable as the final Progress page through the parental gate, with paging, viewed-profile chips, and read-only behavior proven.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-6, FR-7; AC-1, AC-6, AC-7; NFR-3
- **Touches:** `src/components/settings/ProgressOverlay.ts`, `src/__tests__/components/settings/ProgressOverlay.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/components/settings/ProgressOverlay.test.ts src/__tests__/components/settings/stickerAlbum.test.ts && pnpm typecheck && pnpm check`
- **Status:** verified

- [x] **P2.T1: Paging wiring** — covers: FR-1
  - [x] **P2.T1.1:** Add the album as the final page in `render()`/page-count after the stats pages; `open()` still resets to Overview and `e2eState` reflects the new page count.
- [x] **P2.T2: Viewed-profile data path** — covers: FR-7
  - [x] **P2.T2.1:** Read the viewed profile's stickers via `getProfiles()` (the `BackupPanel` precedent); chip switches re-render the album without mutating the active profile.
- [x] **P2.T3: Component tests** — covers: FR-1, FR-6, FR-7
  - [x] **P2.T3.1:** Gate → album as last page; cell completeness/order; earned vs unearned presentation.
  - [x] **P2.T3.2:** Chip isolation between profiles; album cells touch-inert and storage/active-profile unchanged after browsing.

## Phase 3: Consistency proof, docs & full verification

- **Goal:** Reset/backup reflection is proven, documentation matches the shipped behavior, and the full configured gate is green.
- **Depends on:** Phase 2
- **Covers:** FR-9, FR-10; AC-8, AC-9, AC-10; NFR-1, NFR-4, NFR-5
- **Touches:** album/overlay tests, `conductor/product.md`, `docs/PRD.md`, `docs/TDD.md` (only the sections enumerating Progress pages/stickers)
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js`
- **Status:** in_progress

- [ ] **P3.T1: Reset & backup consistency tests** — covers: FR-9, FR-10
  - [ ] **P3.T1.1:** After `resetProgress()`, the album shows 0-of-N with every slot unearned.
  - [ ] **P3.T1.2:** After a backup import/merge fixture, earned cells and dates reflect the merged stickers.
- [ ] **P3.T2: Documentation sync** — covers: NFR-5
  - [ ] **P3.T2.1:** Update the sticker/progress descriptions in `conductor/product.md` and any Progress-page inventory in `docs/PRD.md`/`docs/TDD.md`.
- [ ] **P3.T3: Full verification** — covers: NFR-4, NFR-5
  - [ ] **P3.T3.1:** Run the configured verification chain and smoke layer; confirm the module-size guard reports no new warnings.
