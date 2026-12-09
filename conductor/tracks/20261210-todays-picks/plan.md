# Add a 'Today's picks' session ritual to the Hub — Implementation Plan

> **Branch:** `feat/20261210-todays-picks`
> **Base:** `master` @ `fdae9de9cb1964ed8caec418e71f029f5e590669`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Picks derivation logic

- **Goal:** Pure deterministic derivation of 3 daily picks from existing signals, proven by seeded unit tests including edge profiles
- **Depends on:** none
- **Covers:** FR-1, FR-2, AC-1, AC-2, AC-4
- **Touches:** `src/game/hub/todaysPicks.ts`, `src/__tests__/game/hub/todaysPicks.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/game/hub/todaysPicks.test.ts && pnpm typecheck`
- **Status:** verified

- [x] **P1.T1: Derivation from existing signals** — covers: FR-1
  - [x] **P1.T1.1: Mix priority untried → longest-not-played → nearest tier threshold (1/5/15 via `tierOf`) with deterministic tie-breaks**
  - [x] **P1.T1.2: Local-calendar-date key; no stored state, no new counters**
- [x] **P1.T2: Edge profiles** — covers: AC-4
  - [x] **P1.T2.1: Brand-new profile and all-played-today profiles still yield exactly 3 unique picks**
  - [x] **P1.T2.2: Null/degenerate signals never throw and never duplicate a pick**
- [x] **P1.T3: Determinism proofs** — covers: AC-1, AC-2
  - [x] **P1.T3.1: Same date + signals → identical picks (stable within the day)**
  - [x] **P1.T3.2: Next-day re-derivation under an injected date**

**Result:** verified
**Checkpoint:** e97b9daa
**Evidence:** conductor/tracks/20261210-todays-picks/verification/phase-1.md

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261210-todays-picks/verification/phase-1.md
-->

## Phase 2: Hub ribbon and launch

- **Goal:** Silent textless ribbon row above the Hub grid; pick taps launch through the identical path as grid tiles
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-5, AC-3
- **Touches:** `src/scenes/HubScene.ts`, `src/game/hub/hubGridConstants.ts`, `src/game/hub/gridLayout.ts`, `src/game/hubPaging.ts`, `src/game/hub/pageBoard.ts`, `src/__tests__/scenes/hubScene.test.ts`, `src/__tests__/game/hub/gridLayout.test.ts`, `src/__tests__/game/hubPaging.test.ts`, `src/__tests__/game/hubGrid.test.ts`, `src/__tests__/game/hub/pageBoard.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/scenes/hubScene.test.ts && pnpm typecheck`
- **Status:** verified
- **Decision (2026-12-10, primary, after attempt-1 blocker):** Wide board 6→7 columns (tile width 144→120, height 116/threshold unchanged) freeing a row for the ribbon; ribbon height = grid tile height; ribbon hidden while a group filter is active (filtered geometry unchanged); paged board re-anchors below the ribbon. See `.conductor/runs/20261210-todays-picks/phase-2-brief.md` v2.

- [x] **P2.T1: Ribbon rendering** — covers: FR-3, FR-5
  - [x] **P2.T1.1: Ribbon row above the grid reusing existing tile art; derived when the Hub shows**
  - [x] **P2.T1.2: Textless and silent — no new sounds, words, or settings surface**
- [x] **P2.T2: Pick launch path** — covers: FR-4
  - [x] **P2.T2.1: Pick tap launches its game through the identical path as the grid tile**
  - [x] **P2.T2.2: No check-off/stamp state added; grid behavior unchanged**

**Result:** verified (attempt 2, after attempt-1 layout blocker; deviations: `firstWordsIntegration.test.ts` + `hubPlayTime.test.ts` 144→120 expectation fixes)
**Checkpoint:** 467013e9
**Evidence:** conductor/tracks/20261210-todays-picks/verification/phase-2.md

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261210-todays-picks/verification/phase-2.md
-->

## Phase 3: Journey, docs, and full gate

- **Goal:** Chromium journey proves the ribbon and launch path in a browser; docs synced if needed; full gate green
- **Depends on:** Phase 1, Phase 2
- **Covers:** AC-3, AC-4, NFR-1, NFR-2, NFR-3
- **Touches:** `e2e/journeys/hub-todays-picks.spec.ts`, `src/game/hub/hubE2E.ts`, `docs/TDD.md`, `docs/PRD.md`
- **Verification:** `pnpm verify && pnpm test:e2e:run e2e/journeys/hub-todays-picks.spec.ts`
- **Status:** verified

- [x] **P3.T1: Chromium Hub journey** — covers: AC-3
  - [x] **P3.T1.1: Ribbon renders with the seeded day's picks; picks stable within the day**
  - [x] **P3.T1.2: Tapping a pick launches the correct game; grid launches unaffected**
- [x] **P3.T2: Docs sync** — covers: NFR-1
  - [x] **P3.T2.1: Sync `docs/TDD.md` / `docs/PRD.md` behavior notes only if needed**
- [x] **P3.T3: Full gate** — covers: NFR-2, NFR-3
  - [x] **P3.T3.1: `pnpm verify` green with unchanged thresholds (`SCHEMA_VERSION` stays 1)**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** 2684865e
**Evidence:** conductor/tracks/20261210-todays-picks/verification/phase-3.md
-->

**Result:** verified (14 deviation files outside Touches: lazy e2e-bridge split for the bundle gate, `ribbonRow.ts` extraction for the module-size gate, ribbon-object exclusions in 3 scene suites, suite-count refreshes; see phase-3 evidence)
**Checkpoint:** 2684865e
**Evidence:** conductor/tracks/20261210-todays-picks/verification/phase-3.md
