# Generate procedural question pools at runtime — Implementation Plan

> **Branch:** `feat/20261210-procedural-pools`
> **Base:** `master` @ `3bc9fb21872d9628b99c0944db9e83db03943553`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Counting generation

- **Goal:** Counting rounds are generated at runtime within existing band configs with no-repeat exclusion and curated fallback preserved
- **Depends on:** none
- **Covers:** FR-1, FR-5, FR-6, AC-1, AC-5, AC-6
- **Touches:** `src/game/countLogic.ts`, `src/__tests__/game/countLogic.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/game/countLogic.test.ts && pnpm typecheck`
- **Status:** verified (checkpoint 10aaf51f)

- [x] **P1.T1: Runtime counting generator** — covers: FR-1, FR-6
  - [x] **P1.T1.1: Seeded generation from existing primitives within band configs**
  - [x] **P1.T1.2: Determinism under the existing `Rng` interface**
- [x] **P1.T2: No-repeat preservation and curated fallback** — covers: FR-1, FR-5
  - [x] **P1.T2.1: Existing no-repeat target exclusion respected by generated rounds**
  - [x] **P1.T2.2: Unsatisfiable constraints fall back deterministically to today's curated draw; never throws**
- [x] **P1.T3: Seeded unit proofs** — covers: AC-1, AC-5, AC-6
  - [x] **P1.T3.1: Band constraints, solvability, and target coverage across seeds**
  - [x] **P1.T3.2: Fallback and determinism cases**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261210-procedural-pools/verification/phase-1.md
-->

## Phase 2: Comparison generation

- **Goal:** Comparison rounds are generated at runtime within existing band rules and are always solvable
- **Depends on:** none
- **Covers:** FR-2, FR-5, FR-6, AC-2, AC-5, AC-6
- **Touches:** `src/game/moreLessLogic.ts`, `src/__tests__/game/moreLessLogic.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/game/moreLessLogic.test.ts && pnpm typecheck`
- **Status:** verified (checkpoint b60714a2)

- [x] **P2.T1: Runtime comparison generator** — covers: FR-2, FR-6
  - [x] **P2.T1.1: Seeded generation within `moreLessLogic` band rules**
  - [x] **P2.T1.2: Determinism under the existing `Rng` interface**
- [x] **P2.T2: Solvability guarantee and curated fallback** — covers: FR-2, FR-5
  - [x] **P2.T2.1: Every generated round has a determinable correct answer under today's rules**
  - [x] **P2.T2.2: Unsatisfiable constraints fall back deterministically; never throws**
- [x] **P2.T3: Seeded unit proofs** — covers: AC-2, AC-5, AC-6
  - [x] **P2.T3.1: Band constraints, always-solvable, and coverage across seeds**
  - [x] **P2.T3.2: Fallback and determinism cases**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261210-procedural-pools/verification/phase-2.md
-->

## Phase 3: Pattern generation

- **Goal:** Pattern rounds are generated at runtime following existing per-band pattern rules and are always completable
- **Depends on:** none
- **Covers:** FR-3, FR-5, FR-6, AC-3, AC-5, AC-6
- **Touches:** `src/game/patternBuilderLogic.ts`, `src/__tests__/game/patternBuilderLogic.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/game/patternBuilderLogic.test.ts && pnpm typecheck`
- **Status:** verified (checkpoint f8db1976)

- [x] **P3.T1: Runtime pattern generator** — covers: FR-3, FR-6
  - [x] **P3.T1.1: Seeded generation following existing per-band pattern rules**
  - [x] **P3.T1.2: Determinism under the existing `Rng` interface**
- [x] **P3.T2: Completability guarantee and curated fallback** — covers: FR-3, FR-5
  - [x] **P3.T2.1: Every generated pattern is completable under today's rules**
  - [x] **P3.T2.2: Unsatisfiable constraints fall back deterministically; never throws**
- [x] **P3.T3: Seeded unit proofs** — covers: AC-3, AC-5, AC-6
  - [x] **P3.T3.1: Rule conformance, completability, and coverage across seeds**
  - [x] **P3.T3.2: Fallback and determinism cases**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261210-procedural-pools/verification/phase-3.md
-->

## Phase 4: Texture audit, docs, and full gate

- **Goal:** Texture budget verified at current thresholds, docs synced, and the full `pnpm verify` gate (including the three games' e2e journeys) passes
- **Depends on:** Phase 1, Phase 2, Phase 3
- **Covers:** FR-4, NFR-1, NFR-2, NFR-3, NFR-4, AC-4
- **Touches:** `docs/TDD.md`, `docs/PRD.md`
- **Verification:** `pnpm verify`
- **Status:** verified (checkpoint cc8b9946)

- [x] **P4.T1: Texture-key audit** — covers: FR-4, AC-4, NFR-3
  - [x] **P4.T1.1: Audit generator texture keys against existing registry; additions only if `validate-textures` passes at current thresholds (default none)**
  - [x] **P4.T1.2: Confirm bundle and module-size validators unchanged**
- [x] **P4.T2: Docs sync and full gate** — covers: NFR-1, NFR-2, NFR-4
  - [x] **P4.T2.1: Sync `docs/TDD.md` / `docs/PRD.md` behavior notes if needed**
  - [x] **P4.T2.2: Run `pnpm verify`; existing e2e journeys for counting, comparison, and pattern games pass**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261210-procedural-pools/verification/phase-4.md
-->
