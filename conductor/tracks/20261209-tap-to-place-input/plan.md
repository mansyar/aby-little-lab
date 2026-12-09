# Add a tap-to-place alternative input for drag and trace games — Implementation Plan

> **Branch:** `feat/20261209-tap-to-place-input`
> **Base:** `master` @ `c90877c081252015d0ec17cee2033036e64091a5`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: DragBoard tap-to-place shell

- **Goal:** All five DragBoard games support forgiving tap-select/tap-place with outcomes identical to drag drops, while drag behavior is unchanged.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-5, AC-1
- **Touches:** `src/game/dragBoardEngine.ts`, `src/game/dragBoardTypes.ts`, `src/game/dragBoard.ts`, `src/__tests__/game/dragBoard.test.ts`, `src/__tests__/utils/dragJuice.test.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js`
- **Status:** pending

- [ ] **P1.T1: Add failing DragBoard tap-selection tests** — covers: FR-1, FR-3
  - [ ] **P1.T1.1: Cover select, switch, deselect-by-retap, and deselect-by-empty-tap**
  - [ ] **P1.T1.2: Cover tap-withdraw, input-lock suppression, and shutdown clearing selection**
  - [ ] **P1.T1.3: Cover multi-capacity slot tap-place**
- [ ] **P1.T2: Implement tap-select/tap-place in the DragBoard engine** — covers: FR-1, FR-2, FR-3, FR-5
  - [ ] **P1.T2.1: Add tap-vs-drag discrimination without changing drag threshold behavior**
  - [ ] **P1.T2.2: Route tap-place through the existing drop/validation and wrong-answer paths**
  - [ ] **P1.T2.3: Reuse existing pickup/drop audio and lift feedback; clear selection on lock and shutdown**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261209-tap-to-place-input/verification/phase-1.md
-->

## Phase 2: Animal Trace tap-next-ring

- **Goal:** Tapping the next unvisited waypoint ring advances Animal Trace with the same progression and completion as pointer tracing; off-ring taps are ignored without penalty.
- **Depends on:** none
- **Covers:** FR-4, AC-2
- **Touches:** `src/scenes/AnimalTraceScene.ts`, `src/game/animalTraceLogic.ts`, `src/__tests__/scenes/animalTraceScene.test.ts`, `src/__tests__/scenes/animalTraceFlow.test.ts`, `src/__tests__/game/animalTraceLogic.test.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js`
- **Status:** pending

- [ ] **P2.T1: Add failing Animal Trace tap tests** — covers: FR-4
  - [ ] **P2.T1.1: Cover next-ring advance and off-ring tap being ignored**
  - [ ] **P2.T1.2: Cover tap-fed completion and unchanged pointer tracing**
- [ ] **P2.T2: Implement tap-next-ring input** — covers: FR-4
  - [ ] **P2.T2.1: Wire ring taps through the existing waypoint progression**
  - [ ] **P2.T2.2: Preserve lift/stray no-penalty semantics, completion events, and sounds**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261209-tap-to-place-input/verification/phase-2.md
-->

## Phase 3: Tap-only browser journeys and docs

- **Goal:** Browser journeys prove a drag round and an Animal Trace path complete by taps alone, existing drag journeys still pass, and public docs describe the tap alternative.
- **Depends on:** Phase 1, Phase 2
- **Covers:** FR-1, FR-4, FR-5, AC-3, AC-4, AC-5
- **Touches:** `e2e/journeys/tap-to-place.spec.ts`, `e2e/fixtures/trace.ts`, `docs/PRD.md`, `docs/TDD.md`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js && pnpm exec playwright test --project=chromium e2e/journeys/tap-to-place.spec.ts e2e/journeys/animal-trace.spec.ts e2e/journeys/shape-sorter.spec.ts e2e/journeys/story-order.spec.ts`
- **Status:** pending

- [ ] **P3.T1: Add tap-only drag journey** — covers: FR-1, AC-3
- [ ] **P3.T2: Add tap-only Animal Trace journey** — covers: FR-4, AC-4
- [ ] **P3.T3: Sync public docs for the tap alternative input** — covers: AC-5

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261209-tap-to-place-input/verification/phase-3.md
-->
