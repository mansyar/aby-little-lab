# Phase 2 verification — Animal Trace tap-next-ring

- **Result:** verified (orchestrator re-ran the combined chain after Phase 1 landed)
- **Checkpoint:** `387834dc` feat(trace): add tap-next-ring input to Animal Trace
- **Files:** `src/game/animalTraceLogic.ts`, `src/scenes/AnimalTraceScene.ts`, `src/__tests__/game/animalTraceLogic.test.ts`, `src/__tests__/scenes/animalTraceScene.test.ts`, `src/__tests__/scenes/animalTraceFlow.test.ts` (+26 tests, written first, red→green)

## Design evidence
- Shared core in `animalTraceLogic.ts`: `TRACE_TOLERANCE = 60` (moved from scene), `nextWaypointIndex(progress)`, `tryAdvancePath(progress, pathPoints, x, y)` — advances only within tolerance of the next unvisited waypoint, otherwise returns the same progress reference.
- Scene `checkProximity` delegates to `tryAdvancePath` (same reference = miss = no-op), so tracing and tapping share one progression/hop/completion path, sounds, `recordCorrect()`, mascot/feedback flow. `pointerup` treats press→release within 10px as a tap and re-checks at the release point (exactly one advance per tap). Off-ring/visited/future taps: no state change, no penalty. Pointer tracing unchanged.

## Verification (orchestrator, combined with Phase 1 tree)
Same combined chain as phase-1.md — EXIT=0: 171 files / 3,717 tests pass (incl. all 3 Animal Trace suites, 96 tests); coverage above gates; build/bundle/module-size/textures/PWA PASS. Phase-2-scoped biome clean; zero Animal Trace typecheck errors.
