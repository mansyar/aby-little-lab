# Add tiered mastery goals beyond the first-completion sticker — Implementation Plan

> **Branch:** `feat/20261209-tiered-mastery-goals`
> **Base:** `master` @ `718ff2c4c25ea0257b3dc2e56f0f0386764151cb`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Tier Derivation + Crossing Detection

- **Goal:** A shared pure derivation maps wins to tier (0/1/5/15) and the
  result-recording path exposes before/after crossing, unit-proven at every
  boundary including retroactive derivation, reset, and restore-jump.
- **Depends on:** none
- **Covers:** FR-1, FR-5, NFR-1, AC-1, AC-5, AC-6
- **Touches:** `src/game/masteryTiers.ts`, `src/game/progressLogic.ts`, `src/__tests__/game/masteryTiers.test.ts`, `src/__tests__/game/progressLogic.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/game/masteryTiers.test.ts src/__tests__/game/progressLogic.test.ts`
- **Status:** verified

- [x] **P1.T1: Tier derivation function** — covers: FR-1
  - [x] **P1.T1.1: Thresholds and pure tierOf(wins) derivation in a new masteryTiers module**
  - [x] **P1.T1.2: Boundary unit tests (0/1/4/5/14/15 wins)**
- [x] **P1.T2: Crossing detection in the recording path** — covers: FR-1, FR-5
  - [x] **P1.T2.1: Before/after crossing helper wired so session-end consumers can detect a newly crossed tier**
  - [x] **P1.T2.2: Unit tests — abandon (no win) never crosses, 4→5 crosses, restore-jump and reset derive silently with no crossing flag**

## Phase 2: Shelf Treatments, Tier-Up Celebration, Parent Words

- **Goal:** The shelf renders per-tier textless treatments from existing
  textures, a crossing replays the award celebration with the new treatment
  (tier 1 unchanged, non-crossing wins unchanged), and parent insights label
  tiers in words.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-3, FR-4, NFR-2, NFR-3, AC-2, AC-3, AC-4
- **Touches:** `src/game/hub/gridShelf.ts`, `src/scenes/gameSceneView.ts`, `src/scenes/GameSceneBase.ts`, `src/game/insightsSummary.ts`, `src/components/settings/ProgressOverlay.ts`, `src/__tests__/scenes/hubEngagement.test.ts`, `src/__tests__/game/hubGrid.test.ts`, `src/__tests__/scenes/gameSceneBase.test.ts`, `src/__tests__/game/insightsGuidance.test.ts`, `src/__tests__/components/settings/ProgressOverlay.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/scenes/hubEngagement.test.ts src/__tests__/game/hubGrid.test.ts src/__tests__/scenes/gameSceneBase.test.ts src/__tests__/game/insightsGuidance.test.ts src/__tests__/components/settings/ProgressOverlay.test.ts`
- **Status:** verified

- [x] **P2.T1: Shelf tier treatments** — covers: FR-2
  - [x] **P2.T1.1: Render per-tier treatment variants in the sticker shelf from existing textures only (plainest distinguishable fallback recorded as deviation if composition is infeasible)**
  - [x] **P2.T1.2: Four-state shelf tests across games, textless**
- [x] **P2.T2: Tier-up celebration replay** — covers: FR-3
  - [x] **P2.T2.1: Award celebration accepts the reached tier treatment and reuses the sticker sound; tier 3 richest**
  - [x] **P2.T2.2: Tests — crossing celebrates with new treatment, tier 1 matches today's first-completion moment, non-crossing win unchanged**
- [x] **P2.T3: Parent insights tier words** — covers: FR-4
  - [x] **P2.T3.1: Per-game tier labels in the insights summary/overlay from the shared derivation**
  - [x] **P2.T3.2: Unit tests at each seeded tier**

## Phase 3: Seeded-Wins Journey, Docs, Full Gate

- **Goal:** A Chromium journey proves the tier-up moment and silent tier-3
  derivation in the browser, living docs describe mastery tiers, and the
  full `pnpm verify` gate is recorded green.
- **Depends on:** Phase 2
- **Covers:** FR-3, NFR-4, AC-6, AC-7
- **Touches:** `e2e/journeys/mastery-tiers.spec.ts`, `e2e/fixtures/game.ts`, `docs/TDD.md`, `docs/PRD.md`
- **Verification:** `pnpm build && pnpm exec playwright test e2e/journeys/mastery-tiers.spec.ts`
- **Status:** verified

- [x] **P3.T1: Seeded-wins Chromium journey** — covers: FR-3, AC-7
  - [x] **P3.T1.1: Seeding helper/fixtures for wins counters in the journey harness**
  - [x] **P3.T1.2: Journey — seed 4 wins, complete one session, assert tier-up celebration + tier-2 shelf; seed 20 wins, assert tier-3 shelf with no celebration on Hub load**
- [x] **P3.T2: Docs sync** — covers: NFR-4
  - [x] **P3.T2.1: Describe mastery tiers in TDD/PRD where living docs state the behavior**
- [x] **P3.T3: Full gate evidence** — covers: AC-6, AC-7
  - [x] **P3.T3.1: Run `pnpm verify` and record the result in phase evidence**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-<n>.md
-->
