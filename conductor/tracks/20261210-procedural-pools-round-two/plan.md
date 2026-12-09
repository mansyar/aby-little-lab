# Procedural round two — Implementation Plan

> **Branch:** `feat/20261210-procedural-pools-round-two`
> **Base:** `master` @ `3fe4a485538e992dca0cf6d5870c1d86aa54febf`

> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: New art assets and preload wiring

- **Goal:** The new SVGs exist and load: two animal+food pairs for Animal Trace and a second object texture for at least four Color Match colours, each following the existing style contract (512 viewBox, flat fills, stroke) and swatch-fill equality where applicable.
- **Depends on:** none
- **Covers:** FR-4 (art), FR-7 (art), NFR-3
- **Touches:** `src/assets/svg/**`, `src/scenes/PreloadScene.ts`, asset/preload tests under `src/__tests__/**`
- **Verification:** `npm test` (asset/preload tests green) and `npm run build`
- **Status:** verified

- [x] **P1.T1: Animal Trace new pair art** — covers: FR-4
  - [x] **P1.T1.1: Two new animal SVGs in `src/assets/svg/animals/` matching the current six's style**
  - [x] **P1.T1.2: Two matching food SVGs paired with the new animals**
- [x] **P1.T2: Color Match second-object textures** — covers: FR-7
  - [x] **P1.T2.1: At least four new object SVGs whose fill equals their colour's swatch fill**
- [x] **P1.T3: Preload wiring** — covers: FR-4, FR-7
  - [x] **P1.T3.1: Register the new textures in the existing art groups the two games load**

## Phase 2: Programming generators

- **Goal:** Robot Path band 3 widened, Fix-It jobs grammar-generated, Repeat Machine actions dealt in seeded cycles — all with seeded invariant tests in the games' existing logic test files.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, AC-1, AC-2, AC-3, NFR-1, NFR-2
- **Touches:** `src/game/robotPathLogic.ts`, `src/game/fixItMachineLogic.ts`, `src/game/repeatMachineLogic.ts`, `src/__tests__/game/robotPathLogic.test.ts`, `src/__tests__/game/fixItMachineLogic.test.ts`, `src/__tests__/game/repeatMachineLogic.test.ts`
- **Verification:** `npm test`
- **Status:** verified

- [x] **P2.T1: Robot Path band-3 widening** — covers: FR-1
  - [x] **P2.T1.1: Rung 5 = 4–6 steps / 1 rock, rung 6 = 6–8 steps / 2 rocks; bands and positions unchanged**
  - [x] **P2.T1.2: Seeded tests: solution legality, step ranges, rock counts, 7–8-step reachability**
- [x] **P2.T2: Fix-It grammar generation** — covers: FR-2
  - [x] **P2.T2.1: Seeded distinct-toy deal and program sampling (lengths 3,3,4,4,5,5; distinct tools)**
  - [x] **P2.T2.2: Band-filtered wrong tool (outside program, bug index ≥ 1) with bounded retries**
  - [x] **P2.T2.3: Seeded invariant tests over many seeds, including same-seed reproducibility**
- [x] **P2.T3: Repeat Machine seeded action cycles** — covers: FR-3
  - [x] **P2.T3.1: Shuffled-cycle action dealing; count ladder and target rules unchanged**
  - [x] **P2.T3.2: Seeded tests for counts and cycle distinctness**

## Phase 3: Thin-pool expansions

- **Goal:** The four pools reach their new floors using Phase 1 art and existing textures, with deals, bands, and win targets unchanged.
- **Depends on:** Phase 1
- **Covers:** FR-4, FR-5, FR-6, FR-7, AC-4
- **Touches:** `src/game/animalTraceLogic.ts`, `src/game/firstSoundsLogic.ts`, `src/game/bigSmallLogic.ts`, `src/game/colorMatchLogic.ts`, scene files only where a pool is consumed with hardcoded keys, the four games' logic tests
- **Verification:** `npm test`
- **Status:** verified

- [x] **P3.T1: Animal Trace 8 pairs** — covers: FR-4
  - [x] **P3.T1.1: Extend the type unions and pair list with the Phase 1 art; authored waypoints for new pairs**
- [x] **P3.T2: First Sounds expansion** — covers: FR-5
  - [x] **P3.T2.1: Grow the phonics word list from `WORD_POOL` to ≥18 words / ≥12 letters**
- [x] **P3.T3: Big & Small toy expansion** — covers: FR-6
  - [x] **P3.T3.1: Grow the toy list to ≥10 types from already-loaded textures**
- [x] **P3.T4: Color Match texture variants** — covers: FR-7
  - [x] **P3.T4.1: Colour→textures lists with seeded variant dealing; pools unchanged**
  - [x] **P3.T4.2: Pool-floor tests for all four games**

## Phase 4: Docs sync

- **Goal:** PRD (and TDD where it records these contracts) describe the new pools and generators; validators and the full suite pass.
- **Depends on:** Phase 2, Phase 3
- **Covers:** FR-8, AC-5
- **Touches:** `docs/PRD.md`, `docs/TDD.md`
- **Verification:** `node scripts/validate-docs.js` and `npm test`
- **Status:** verified

- [x] **P4.T1: Sync game-section counts and generator contracts** — covers: FR-8
  - [x] **P4.T1.1: PRD §3.2, §3.6, §3.12, §3.15, §3.23, §3.24, Repeat Machine section**
  - [x] **P4.T1.2: TDD entries only where the old contracts are recorded there**
