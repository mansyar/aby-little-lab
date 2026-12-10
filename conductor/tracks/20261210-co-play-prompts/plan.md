# Co-play prompts for grown-up and child — Implementation Plan

> **Branch:** `feature/20261210-co-play-prompts`
> **Base:** `master` @ `afc00522ab54e0a7c54b0f2e185973e3965e0bd5`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Prompt pools and rotation logic

- **Goal:** Pure-logic module deals a curated, copy-screened prompt per in-scope game in seeded no-repeat rotation.
- **Depends on:** none
- **Covers:** FR-1, FR-5, AC-1
- **Touches:** `src/game/coPlayPrompts.ts`, `src/__tests__/game/coPlayPrompts.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/game/coPlayPrompts.test.ts`
- **Status:** verified

- [x] **P1.T1: Curated pools** — covers: FR-1
  - [x] **P1.T1.1: Author 6–8 prompts per game** for `feelings-faces`, `story-order`, `how-many`, `add-it-up`, `pattern-builder`, `odd-one-out` — second-person, specific, never corrective
  - [x] **P1.T1.2: Copy screen** — every line reads well cold, fits the strip, and needs no game-state knowledge
- [x] **P1.T2: Seeded rotation** — covers: FR-1
  - [x] **P1.T2.1: `nextPrompt(gameId, rng)` deal logic** — shuffled bag per game per playthrough; reshuffle only when exhausted
  - [x] **P1.T2.2: Coverage guard** — pool keys equal exactly the six enumerated ids (test against `GAME_REGISTRY`)

## Phase 2: Prompt strip component and scene wiring

- **Goal:** The between-rounds strip (text + tap-to-hear) appears at each in-scope scene's report seam and never blocks the child.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-3, FR-4, FR-6, AC-2, AC-3, AC-4
- **Touches:** `src/components/CoPlayPromptStrip.ts`, `src/scenes/{FeelingsFaces,StoryOrder,HowMany,AddItUp,PatternBuilder,OddOneOut}Scene.ts`, `src/__tests__/components/coPlayPromptStrip.test.ts`, `src/__tests__/scenes/*`
- **Verification:** `pnpm vitest run src/__tests__/components/coPlayPromptStrip.test.ts src/__tests__/scenes/` (in-scope suites) and `pnpm typecheck`
- **Status:** verified

- [x] **P2.T1: Strip component** — covers: FR-3, FR-4
  - [x] **P2.T1.1: `show(prompt)` / `hide()`** — adult-facing text line + `SpeakerButton` tap-to-hear; never auto-speaks
  - [x] **P2.T1.2: Mute honesty** — tap-to-hear silent under sound-off/unavailable voice, text still visible; teardown on shutdown
- [x] **P2.T2: Scene adoption** — covers: FR-2, FR-6
  - [x] **P2.T2.1: Wire the report seam** in `feelings-faces`, `story-order`, `how-many` — strip shows on round completion; progression input unchanged
  - [x] **P2.T2.2: Wire the report seam** in `add-it-up`, `pattern-builder`, `odd-one-out`
- [x] **P2.T3: Wiring and guard tests** — covers: AC-3, AC-4
  - [x] **P2.T3.1: Per-scene tests** — round completion shows the strip; child's next input advances with no extra tap; answers/scoring unchanged
  - [x] **P2.T3.2: Coverage guard** — the nineteen out-of-scope scenes have no strip wiring

## Phase 3: Journeys and docs sync

- **Goal:** E2E proof in real journeys; living docs describe co-play; full gates green.
- **Depends on:** Phase 2
- **Covers:** AC-5, AC-6
- **Touches:** `e2e/journeys/*` (in-scope specs), `docs/PRD.md`, `docs/TDD.md`, `conductor/product.md`, `README.md` (only where behavior is described), `conductor/tracks/20261210-co-play-prompts/verification/`
- **Verification:** `pnpm playwright test e2e/journeys/feelings-faces.spec.ts e2e/journeys/how-many.spec.ts` (or the in-scope equivalents), `pnpm verify`, `node scripts/validate-docs.js`
- **Status:** in_progress

- [ ] **P3.T1: E2E journeys** — covers: AC-5
  - [ ] **P3.T1.1: Two in-scope journeys** assert the strip appears between rounds and the journey completes normally
- [ ] **P3.T2: Doc sync** — covers: AC-6
  - [ ] **P3.T2.1: PRD/TDD/product.md** — co-play behavior, six-game coverage, prompts-only contract
- [ ] **P3.T3: Integrated verification** — covers: AC-6
  - [ ] **P3.T3.1: `pnpm verify`** green incl. bundle budget; evidence recorded under `verification/integrated.md`
