# Interpret Learning Progress for parents with avoided-game and home-practice suggestions — Implementation Plan

> **Branch:** `feat/20261209-progress-interpretation`
> **Base:** `master` @ `0ea602f914ef392f8c5cd0953d1888810dcaf670`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Pure guidance derivation

- **Goal:** Deterministically derive exactly one guidance result—or the neutral fallback—from a profile’s existing progress.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-5, NFR-1, NFR-2, NFR-3, AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-9
- **Touches:** `src/game/insightsGuidance.ts`, `src/__tests__/game/insightsGuidance.test.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js`
- **Status:** verified

- [x] **P1.T1: Guidance model and calendar math** — covers: FR-1, FR-2
  - [x] **P1.T1.1: Define guidance result/evidence types and thresholds** — covers: FR-1, FR-2
  - [x] **P1.T1.2: Normalize progress and compute DST-safe local-day gaps** — covers: FR-1, FR-2
- [x] **P1.T2: Classification and priority selection** — covers: FR-2, FR-3, FR-5
  - [x] **P1.T2.1: Build per-game evidence with clamped wins and scored taps only** — covers: FR-2
  - [x] **P1.T2.2: Classify low-accuracy, rarely-finished, stale, and untried candidates** — covers: FR-2
  - [x] **P1.T2.3: Apply evidence-first priority, deterministic tie-breaks, and fallback** — covers: FR-3, FR-5
- [x] **P1.T3: Derivation unit tests** — covers: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-9
  - [x] **P1.T3.1: Test thresholds, priority conflicts, boundaries, and ties** — covers: AC-1, AC-2, AC-3, AC-4, AC-5
  - [x] **P1.T3.2: Test no-answer games, probes, malformed records, purity, and fallback** — covers: AC-6, AC-7, AC-9

## Phase 2: Overview guidance block

- **Goal:** Render the derived guidance as a fourth Overview block for the viewed profile without changing other Progress pages.
- **Depends on:** Phase 1
- **Covers:** FR-4, FR-6, FR-7, NFR-4, AC-8, AC-10
- **Touches:** `src/components/settings/ProgressOverlay.ts`, `src/__tests__/components/settings/ProgressOverlay.test.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js`
- **Status:** verified

- [x] **P2.T1: Render and publish the guidance block** — covers: FR-4, FR-6
  - [x] **P2.T1.1: Derive guidance once per render from the viewed profile** — covers: FR-6
  - [x] **P2.T1.2: Draw the fourth Overview block and publish it in drawn-lines state** — covers: FR-4
- [x] **P2.T2: Overlay component tests** — covers: FR-6, FR-7
  - [x] **P2.T2.1: Assert page-0 statements plus guidance or fallback** — covers: FR-4, FR-7
  - [x] **P2.T2.2: Assert profile switching, page count, rows, and sticker album remain unchanged** — covers: FR-6, FR-7

## Phase 3: Browser journey proof

- **Goal:** Prove a parent sees the guidance through the real Settings → Progress journey.
- **Depends on:** Phase 2
- **Covers:** FR-4, FR-5, FR-7, AC-10
- **Touches:** `e2e/journeys/insights.spec.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js && pnpm exec playwright test e2e/journeys/insights.spec.ts --project=chromium`
- **Status:** in_progress

- [ ] **P3.T1: Update the seeded insights journey** — covers: FR-4, FR-7
  - [ ] **P3.T1.1: Expect four Overview lines with existing statements, page count, and paging unchanged** — covers: FR-7
  - [ ] **P3.T1.2: Assert seeded Shape Sorter low-accuracy guidance and neutral wording** — covers: FR-4
- [ ] **P3.T2: Add the low-evidence journey** — covers: FR-5
