# Extend watch-me demos and captions to all games — Implementation Plan

> **Branch:** `feat/20261212-watch-me-wave-two`
> **Base:** `master` @ `b5c3239c7eecb2f4de6420b14f3db92a40cddd93`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Gesture forms + scene-hook inventory

- **Goal:** `WatchMeDemo` can perform a press-move-release waypoint gesture (drag/trace) and a next-correct-step demonstration; every wave-2 scene's correct-target/state hook is inventoried with its minimal exposure surface.
- **Depends on:** none
- **Covers:** FR-2, AC-1, AC-6
- **Touches:** `src/components/WatchMeDemo.ts`, `src/__tests__/components/watchMeDemo.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/components/watchMeDemo.test.ts && pnpm typecheck`
- **Status:** pending

- [ ] **P1.T1: Extend WatchMeDemo gesture forms** — covers: FR-2
  - [ ] **P1.T1.1: Waypoint drag/trace form (press → move → release) with tap-consumption preserved**
  - [ ] **P1.T1.2: Reduced-motion static form for the drag gesture**
- [ ] **P1.T2: Inventory demo hooks for the 13 wave-2 scenes** — covers: FR-1, FR-2

## Phase 2: Wire drag/trace scenes

- **Goal:** Shape Sorter and Animal Trace demo their real drag/trace gestures under RM-24 trigger semantics; guard expectations extended in lockstep so the suite stays green at every phase boundary.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-2, AC-2, AC-3
- **Touches:** `src/scenes/ShapeSorterScene.ts`, `src/scenes/AnimalTraceScene.ts`, `src/__tests__/scenes/watchMeDemoScenes.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck`
- **Status:** pending

- [ ] **P2.T1: Wire ShapeSorter demo** — covers: FR-1, FR-2
- [ ] **P2.T2: Wire Animal Trace demo** — covers: FR-1, FR-2

## Phase 3: Wire sequence/build scenes

- **Goal:** Story Order, Number Order, Word Builder, Pattern Builder, and Decode It demo their next correct step (tap or drag as the game requires) under RM-24 semantics.
- **Depends on:** Phase 2
- **Covers:** FR-1, FR-2, AC-2, AC-3
- **Touches:** `src/scenes/StoryOrderScene.ts`, `src/scenes/NumberOrderScene.ts`, `src/scenes/WordBuilderScene.ts`, `src/scenes/PatternBuilderScene.ts`, `src/scenes/DecodeItScene.ts`, `src/__tests__/scenes/watchMeDemoScenes.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck`
- **Status:** pending

- [ ] **P3.T1: Wire Story Order + Number Order** — covers: FR-1, FR-2
- [ ] **P3.T2: Wire Word Builder + Pattern Builder + Decode It** — covers: FR-1, FR-2

## Phase 4: Wire memory, programming, and Pop Freeze scenes

- **Goal:** Memory Match, Musical Memory, Robot Path, Fix-It Machine, Repeat Machine, and Pop Freeze demo their current correct action; Musical Memory's demo tap is visual only.
- **Depends on:** Phase 3
- **Covers:** FR-1, FR-2, AC-2, AC-3
- **Touches:** `src/scenes/MemoryMatchScene.ts`, `src/scenes/MusicalMemoryScene.ts`, `src/scenes/RobotPathScene.ts`, `src/scenes/FixItMachineScene.ts`, `src/scenes/RepeatMachineScene.ts`, `src/scenes/PopFreezeScene.ts`, `src/__tests__/scenes/watchMeDemoScenes.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck`
- **Status:** pending

- [ ] **P4.T1: Wire Memory Match + Musical Memory** — covers: FR-1, FR-2
- [ ] **P4.T2: Wire Robot Path + Fix-It Machine + Repeat Machine** — covers: FR-1, FR-2
- [ ] **P4.T3: Wire Pop Freeze** — covers: FR-1, FR-2

## Phase 5: Caption fallback in every game

- **Goal:** Every game's narrator wires the caption option; silent sessions display the existing spoken rule string as a caption, voiced sessions never caption.
- **Depends on:** Phase 4
- **Covers:** FR-3, AC-4
- **Touches:** `src/components/RoundNarrator.ts`, `src/scenes/*.ts`, `src/__tests__/components/roundNarrator.test.ts`, `src/__tests__/scenes/captionFallbackScenes.test.ts`
- **Verification:** `pnpm test -- --run src/__tests__/components/roundNarrator.test.ts src/__tests__/scenes/captionFallbackScenes.test.ts && pnpm typecheck`
- **Status:** pending

- [ ] **P5.T1: Generalize the Feelings caption paint/clear pattern into a shared helper** — covers: FR-3
- [ ] **P5.T2: Wire caption fallback in all 25 scenes' narrators** — covers: FR-3
- [ ] **P5.T3: Per-scene caption tests (silent shows, voiced never, boundary flip clears)** — covers: FR-3

## Phase 6: Coverage guard + integrated verification

- **Goal:** The guard proves all 25 games demo-wired and caption-wired with no stale 12-game expectations; the full gate is green with integrated evidence recorded.
- **Depends on:** Phase 5
- **Covers:** FR-4, FR-5, AC-5, AC-7, NFR-1, NFR-2, NFR-3
- **Touches:** `src/scenes/ChoiceRoundScene.ts`, `src/__tests__/scenes/watchMeDemoScenes.test.ts`
- **Verification:** `pnpm verify`
- **Status:** pending

- [ ] **P6.T1: Flip coverage guard to all 25 (demo + caption)** — covers: FR-4
- [ ] **P6.T2: Integrated verification evidence** — covers: FR-5, AC-7
