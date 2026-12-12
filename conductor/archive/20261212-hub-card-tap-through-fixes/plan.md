# Fix hub first-run card tap-through, album contrast, and blank Go button

> **Branch:** `fix/20261212-hub-card-tap-through-fixes`
> **Base:** `master` @ `3d88eb47182a3446e066462a73575ff471b0262f`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

### Phase 1: Fix the three Hub-critique defects

- **Goal:** Card taps stay on the card, album Back is legible, and Go shows its label — each guarded by a red→green regression test.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
- **Touches:** `src/components/ParentGuideCard.ts`, `src/game/hub/hubAlbum.ts`, `src/scenes/RepeatMachineScene.ts`, `src/__tests__/components/ParentGuideCard.test.ts`, `src/__tests__/components/Hub.parentGuide.test.ts`, `src/__tests__/components/Settings.parentGuide.test.ts`, `src/__tests__/components/childStickerAlbum.test.ts`, `src/__tests__/scenes/repeatMachineScene.test.ts`
- **Verification:** `pnpm verify` (inner loops: the three targeted test files per task)
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 7ef089ad..b53813e8
- **Evidence:** conductor/tracks/20261212-hub-card-tap-through-fixes/verification/phase-1.md

- [x] **P1.T1: Contain `ParentGuideCard` input** — covers: FR-1, FR-2, AC-1, AC-2, AC-3
  - [x] **P1.T1.1: Add failing containment tests** — panel-body tap over a tile/chip point activates nothing beneath; dismiss tap (down+up) activates nothing beneath. Extend `Hub.parentGuide.test.ts` (and `ParentGuideCard`/`Settings.parentGuide` suites if the sink needs component-level proof).
  - [x] **P1.T1.2: Make the panel an interactive sink** — panel consumes pointer events in its rect with guide/dismiss staying topmost; update the stale "never blocks play" contract comment to the containment contract. Add a Hub-side gesture guard only if the failing tests prove component containment insufficient.
- [x] **P1.T2: Give the album Back label a dark ink color** — covers: FR-3, AC-4
  - [x] **P1.T2.1: Assert the Back color token** — failing test in `childStickerAlbum.test.ts`: Back text color equals the dark ink token used for text on light backdrops (not the default).
  - [x] **P1.T2.2: Set the explicit color** — pass the existing ink color token in `createAlbumBack`'s `textStyle`; hit area and press guard untouched.
- [x] **P1.T3: Label Repeat Machine's Go control** — covers: FR-4, AC-5
  - [x] **P1.T3.1: Assert the Go label** — failing test in `repeatMachineScene.test.ts`: non-empty label object centred at `(GO_X, GO_Y)` after build and after a round rebuild.
  - [x] **P1.T3.2: Add the centred label** — create the label with the Go rect in `RepeatMachineScene` using existing typography/ink tokens; label non-interactive so the rect keeps its 112px hit; ensure single creation across round rebuilds and scene shutdown cleanup.
