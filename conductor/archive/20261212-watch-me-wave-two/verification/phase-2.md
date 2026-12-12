# Phase 2 Evidence — Shape Sorter drag + Animal Trace path wiring

- Track: 20261212-watch-me-wave-two — Extend watch-me demos and captions to all games
- Phase: 2 — Shape Sorter + Animal Trace wiring (P2.T1, P2.T2)
- Date: 2026-12-12
- Branch: t3/4f9d789d
- Base commit: 928da6f9248095b74b5523a2738ce0a43a2a54b1
- Head commit: 5841449 (feat(watch-me): wire Animal Trace remaining-path demo with RM-24 gates)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| unit + typecheck (exact verification) | `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck` | 0 | 187 test files / 3991 tests passed (script runs the full suite); `tsc --noEmit` and `tsc --noEmit -p e2e/tsconfig.json` clean |
| unit + typecheck (attempt 1) | same exact verification | 1 | 52 failures in the four pre-existing ShapeSorter/AnimalTrace flow+scene test files: with no settled voice those environments read voice `unavailable`, so the new silent autoplay fired and consumed/locked the first gestures under test. Fixed by applying the Phase 3 settled-voice stub pattern (see Deviations); retry 1 of 2 used |
| unit + typecheck (attempt 2) | same exact verification | 1 | 1 failure left: `shapeSorterFlow` "ignores a late Back hold…" — `triggerAllPointerdowns` also taps the new watch-again glyph, starting a demo that locks the board so no round-advance was scheduled. Test now dismisses that demo via `tryConsumeTap()` before completing rounds; retry 2 of 2 used, then green above |
| lint/format | `pnpm exec biome check` on all touched files | 0 | Clean after applying formatter suggestions |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 | RM-24 semantics (silent first-round autoplay only when sound off or settled voice `unavailable`, never voiced/`pending`; persistent textless glyph; any tap ends demo and is consumed; reduced motion) on the wave-2 drag/trace scenes | Both scenes own a `WatchMeDemo` with `armSilentAutoplay` using a point+path provider, glyph at top-right inset 64 via `attachWatchAgainGlyph`, transitioning flags (`inputLocked` ShapeSorter; `currentPair.complete` AnimalTrace). Harness tests: silent autoplay fires in the unavailable-voice stub env, voiced/`pending` never autoplay (shared component suite, unchanged), glyph tap replays | pass |
| FR-2 | Each demo performs the game's real gesture: drag/trace press-move-release along the path, then returns control | ShapeSorter: pure `getWatchMeDemoPath()` = first unplaced shape container → matching slot (`isMatch`), skipping `placed`, null when none remain; harness drives the mock hand-tween chain asserting both waypoints. AnimalTrace: `remainingTracePath` helper (same `slice(currentPoint + 1)` as `e2eRoundGeometry`) = remaining `pathPoints`; harness asserts the full remaining waypoint list, and glyph replay after progress demos only the remaining tail | pass |
| AC-2 | Per-scene trigger tests: silent autoplays on first round; voiced and `pending` do not | New describes in `watchMeDemoScenes.test.ts` for `shape-sorter` and `animal-trace` following the RM-24 CHOICE pattern: silent-env autoplay with expected waypoints; voiced-env no autoplay (glyph replay instead); first real answer closes autoplay (drop/progress-advancing press), miss does not notify | pass |
| AC-3 | Glyph tests: every wave-2 scene exposes the glyph; tapping replays the demo for current round/state | Harness asserts glyph at (960, 64) in 1024-wide mock for both scenes; tap replays current state (next unplaced shape after an answer; remaining trace tail after progress). Behavioural-id list in the coverage guard now includes `shape-sorter`/`animal-trace`; `EXPECTED_WIRED`/`WATCH_ME_DEMO_GAME_IDS` unchanged (exact-12 flip is Phase 6) | pass |

## Scene wiring notes

- ShapeSorter (`src/scenes/ShapeSorterScene.ts`, standalone): arm/stop silent autoplay in `initRound()`; stop on re-init; demo nullified on shutdown/re-entry. `handleBoardDrop` gates `tryConsumeTap()` first, then `notifyFirstAnswerGiven()` on a real drop; board `isLocked` includes `watchMeDemo.isPlaying`.
- AnimalTrace (`src/scenes/AnimalTraceScene.ts`, standalone): scene `pointerdown` handler registered before `renderPair(0)` so it runs ahead of the demo's own scene-input listener (registered when a demo starts). A consumed press clears `isPointerDown`/`pointerDownAt`, so the same press's move/release cannot advance. `checkProximity` notifies only when `tryAdvancePath` actually returns a new progress object. Arm/stop in `renderPair(index)`; glyph fallback target is the first remaining point.
- Mid-demo consumption: ShapeSorter drop consumed with no answer recorded; AnimalTrace down+up consumed with no progress change, and the next legitimate press advances normally (both asserted in harness tests).

## Deviations

- Outside the brief's Touches, smallest-necessary test support only: `src/__tests__/scenes/shapeSorterFlow.test.ts`, `shapeSorterScene.test.ts`, `animalTraceFlow.test.ts`, `animalTraceScene.test.ts` gained the Phase 3 settled-voice stub (`speechSynthesis.getVoices() => [{ voiceURI: "test-voice", … }]`) in `beforeEach`, including inside wholesale `window` replacements, plus `vi.unstubAllGlobals()` in `shapeSorterScene.test.ts`'s `afterEach`. Reason: those environments otherwise read as settled-unavailable voice, so the new silent autoplay correctly fired and broke their drop/tap flows (52 failures on attempt 1). This mirrors the established RM-24 pattern in `shadowMatchFlow.test.ts`/`bigSmallFlow.test.ts` exactly; no production code or test assertions changed for these files except the one Back-hold test noted in Commands (dismisses the glyph-started demo the shared helper now triggers).

## Evidence paths

- `src/scenes/ShapeSorterScene.ts` — `getWatchMeDemoPath()`, standalone demo lifecycle, drop gates
- `src/scenes/AnimalTraceScene.ts` — `remainingTracePath`, `getWatchMeDemoPath()`, pointerdown consume gate, advance-only notify
- `src/__tests__/scenes/watchMeDemoScenes.test.ts` — per-scene silent/voiced/glyph/consume/first-answer tests for both scenes; coverage guard extended
- `src/__tests__/scenes/shapeSorterFlow.test.ts`, `shapeSorterScene.test.ts`, `animalTraceFlow.test.ts`, `animalTraceScene.test.ts` — settled-voice stubs (deviation above)
- This file: `conductor/tracks/20261212-watch-me-wave-two/verification/phase-2.md`
