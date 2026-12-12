# Phase 3 Evidence — Sequence/build scenes wiring

- Track: 20261212-watch-me-wave-two — Extend watch-me demos and captions to all games
- Phase: 3 — Wire sequence/build scenes (P3.T1, P3.T2)
- Date: 2026-12-12
- Branch: t3/4f9d789d
- Base commit: 539ed24b8bb268047ac7b165d83621e0eb93143d
- Head commit: d724bbb0 (style(test): format watch-me harness helper; evidence commit follows)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| unit + typecheck (exact verification, attempt 1) | `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck` | 1 | 38 failures: 30 in the five scenes' own flow/scene tests (settled-unavailable voice → new silent autoplay consumed/locked first gestures) and 8 harness Story/Number path failures (mock containers carried no x/y, so no glide was produced). Both fixed without production changes outside Touches (see Deviations); retry 1 of 2 used |
| unit + typecheck (exact verification, final) | `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck` | 0 | 187 test files / 4007 tests passed (script runs the full suite); `tsc --noEmit` and `tsc --noEmit -p e2e/tsconfig.json` clean |
| unit (targeted confirmation) | `pnpm exec vitest run` on harness + decodeIt + patternBuilder + patternBuilderFlow + wordBuilder + storyOrder + numberOrder scene tests | 0 | 7 files / 192 tests passed; harness re-run alone after the format fix: 67 tests passed |
| lint/format | `pnpm exec biome check` on all touched files | 0 | Clean after one formatter fix in `watchMeDemoScenes.test.ts` (commit d724bbb0) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 | RM-24 semantics (silent first-round autoplay only when sound off or settled voice `unavailable`, never voiced/`pending`; persistent textless glyph; any tap ends demo and is consumed; reduced motion) on the wave-2 sequence/build scenes | StoryOrder/NumberOrder/PatternBuilder/DecodeIt inherit the ChoiceRoundScene lifecycle with `watchMeDemoEnabled() → true`; WordBuilder owns a standalone `WatchMeDemo` (lazy `ensureWatchMeDemo`, glyph at width−64/64, arm in `renderRound()`, stop in `clearRound()`/shutdown). Harness tests cover silent autoplay, voiced no-autoplay, glyph replay, mid-demo tap consumption, first-answer closing autoplay for all five scenes | pass |
| FR-2 | Each demo performs the game's real gesture — sequence/build: the next correct step — then returns control | StoryOrder: `watchMeDemoPath()` = next correct panel's live container position → first slot not holding `solution[i]` (`rowPositions`, SLOT_Y 264). NumberOrder: card with `numeral === solution[i]` → first empty/wrong slot (`computePositions`, SLOT_Y 520). WordBuilder: point = first unblanked tile matching `word.word[filledSlots]`. PatternBuilder/DecodeIt: inherited scan over pure `isChoiceCorrect`. Harness asserts both waypoints of the Story/Number drags (via `driveHandTweenChain`), the next-letter tile for WordBuilder, and the correct choice for Pattern/Decode | pass |
| AC-2 | Per-scene trigger tests: silent autoplays on first round; voiced and `pending` do not | New harness cases for all five scenes following the established patterns: CHOICE loop cases for PatternBuilder/DecodeIt; path cases (a)–(e) for StoryOrder/NumberOrder; standalone case (a)–(e) for WordBuilder — silent-env autoplay fires with expected target(s), voiced-env no autoplay with glyph replay instead, first real answer closes autoplay | pass |
| AC-3 | Glyph tests: every wave-2 scene exposes the glyph; tapping replays the demo for current round/state | Harness asserts glyph at (960, 64) in the 1024-wide mock for all five scenes and tap-replay of the current next step. Coverage guard extended: `decode-it`/`number-order` removed from the no-glyph out-of-scope list (positive assertions instead), `memory-match` remains out-of-scope for Phase 4; `WATCH_ME_DEMO_GAME_IDS` and the exact-12 `EXPECTED_WIRED` assertion unchanged (Phase 6 flips). Behavioural-id expectation widened to include the five new scenes plus Pattern/Decode via CHOICE_CASES, mirroring the Phase 2 precedent | pass |

## Scene wiring notes

- StoryOrder (`src/scenes/StoryOrderScene.ts`, ChoiceRoundScene): `watchMeDemoEnabled() → true`; `watchMeDemoPath()` reads live panel container positions at play time (current pos → slot pos for the first slot not holding `solution[i]`); `isChoiceCorrect` stays always false so the path override is the demo source. DragBoard `isLocked` gains `watchMeDemo.isPlaying`; inherited gates fire at `resolveWholeRound`; transitioning = `inputLocked`.
- NumberOrder (`src/scenes/NumberOrderScene.ts`, ChoiceRoundScene): enabled + `watchMeDemoPath()` (first empty/wrong slot; card by numeral → slot pos). Board `isLocked` gains `isPlaying` (also guards the `onTap` speak-number path); gates at `validateBoard` → `resolveWholeRound`.
- WordBuilder (`src/scenes/WordBuilderScene.ts`, standalone GameSceneBase): own `watchMeDemo` field with lazy `ensureWatchMeDemo()` (mirrors ShapeSorter), glyph attach at inset 64 with `isRoundTransitioning: () => this.inputLocked`, armed at end of `renderRound()`, stopped in `clearRound()` and nullified on shutdown/re-entry. `handleTile` order: `tryConsumeTap()` → `inputLocked` → `notifyFirstAnswerGiven()` before the correct/wrong branch. Pure point accessor: expected letter = `words[wordIndex].word[filledSlots]`; first tile in `tileLetterValues[]` with that value (consumed tiles blanked to `""`).
- PatternBuilder / DecodeIt (ChoiceRoundScene): minimal surface only — `watchMeDemoEnabled() → true` override; inherited default scan works because `isChoiceCorrect` is pure for both (`getCorrectShape(round)` / `decodeLogic.isCorrect(round, index)`). Inherited gates/lifecycle cover consumption and first-answer close.

## Deviations

- Pre-authorized settled-voice test stubs (Phase 2 lesson, brief-approved): `src/__tests__/scenes/decodeItScene.test.ts`, `patternBuilderScene.test.ts`, `patternBuilderFlow.test.ts`, `wordBuilderScene.test.ts`, `storyOrderScene.test.ts`, `numberOrderScene.test.ts` each stub `speechSynthesis.getVoices() => [{ voiceURI: "test-voice", lang: "en-US", name: "Test" }]` at file top level (inside the existing top-level `beforeEach` in patternBuilderFlow). Reason: those environments otherwise read as settled-unavailable voice, so the new silent autoplay correctly fired and consumed/locked the first gestures under test (30 failures on attempt 1; Story/Number joined after the mock fix below). Mirrors `shadowMatchFlow.test.ts` exactly; no production code or existing assertions changed.
- Mock fix outside Touches: `src/__tests__/helpers/phaserMock.ts` container factory now copies x/y from construction args via `positionFromArgs` (matching the image/rectangle factories). Reason: real Phaser containers carry their construction position, but the mock dropped it, leaving Story/Number panel/card `container.x/y` undefined in tests so the path provider produced no numeric glide (8 harness failures). Test-support only; no production change.

## Notes (including inventory corrections)

- Inventory verified against source; one access correction: the ChoiceRoundScene `watchMeDemo` field is nullable, so the Story/Number board `isLocked` reads use `this.watchMeDemo?.isPlaying === true` (typecheck-enforced).
- NumberOrder `validateBoard` returns early while any slot is empty, so gates are only reachable on a full board; the harness first-answer case supplies the full solution ids to reach them. Production behavior unchanged.
- Coverage guard note: `behaviouralIds` and its expected set both widen by the five new scenes (and Pattern/Decode ride CHOICE_CASES), so the guard keeps asserting exact equality against the union; exported `WATCH_ME_DEMO_GAME_IDS` and `EXPECTED_WIRED` (exact 12) untouched for Phase 6.
- Attempt history: attempt 1 exit 1 (38 failures, both causes above) → stubs + mock fix → targeted 7-file run green (192 tests) → final exact verification exit 0 (187 files / 4007 tests, typecheck clean). One formatter-only fix after the green run, re-verified by harness-only run (67 tests) and biome check.

## Evidence paths

- `src/scenes/StoryOrderScene.ts` — enabled + `watchMeDemoPath()` drag override, board lock
- `src/scenes/NumberOrderScene.ts` — enabled + `watchMeDemoPath()` drag override, board lock
- `src/scenes/WordBuilderScene.ts` — standalone lifecycle, `watchMeDemoTargetPoint()`, `handleTile` gates
- `src/scenes/PatternBuilderScene.ts`, `src/scenes/DecodeItScene.ts` — enable overrides
- `src/__tests__/scenes/watchMeDemoScenes.test.ts` — per-scene silent/voiced/glyph/consume/first-answer tests for all five scenes; coverage guard extended
- `src/__tests__/helpers/phaserMock.ts` — container position args (deviation above)
- `src/__tests__/scenes/{storyOrderScene,numberOrderScene,wordBuilderScene,patternBuilderScene,patternBuilderFlow,decodeItScene}.test.ts` — settled-voice stubs (deviation above)
- This file: `conductor/tracks/20261212-watch-me-wave-two/verification/phase-3.md`
