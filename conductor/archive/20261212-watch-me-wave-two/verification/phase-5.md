# Phase 5 Evidence — Caption fallback in every interactive scene

- Track: 20261212-watch-me-wave-two — Extend watch-me demos and captions to all games
- Phase: 5 — Wire caption fallback into every interactive scene (P5.T1–P5.T2)
- Date: 2026-12-12
- Branch: t3/4f9d789d
- Base commit: a1f1966f (Phase 4 recorded)
- Head commit: 97c064a6 (test(captions): settle test voices in pre-existing scene tests; evidence commit follows)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| unit + typecheck (exact verification, attempt 1) | `pnpm test -- --run src/__tests__/components/roundNarrator.test.ts src/__tests__/scenes/captionFallbackScenes.test.ts && pnpm typecheck` | 0 | 188 test files / 4094 tests passed (script runs the full suite regardless of the file argument; the new caption file adds one file and 61 tests over Phase 4's 187/4033); `tsc --noEmit` and `tsc --noEmit -p e2e/tsconfig.json` clean. No retry used |
| unit (new file, targeted) | `pnpm vitest run src/__tests__/scenes/captionFallbackScenes.test.ts` | 0 | 61 tests passed on first run |
| unit (full scenes + components, pre-commit) | `pnpm vitest run src/__tests__/scenes/ src/__tests__/components/` | 0 | 82 files / 1779 tests passed after the settled-voice test stubs (see Deviations) |
| typecheck (intermediate) | `pnpm typecheck` | 0 | Clean after the wiring commits, before the test commits |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-4 / AC-5 | Caption fallback in EVERY interactive scene: silent env paints each scene's narrator-driven guidance as written text at round boundaries; voiced env paints none; round-advance shows the new round's guidance, never a stale one | `captionFallbackScenes.test.ts` (61 tests): per-round prompt scenes assert silent `isCaptioning === true` + caption equals the exact string the round speaks, voiced paints none, and advancing shows the new round's guidance with the old string absent from live texts; static-rule scenes assert `isCaptioning` flips with availability while the always-written rule line stays visible and unduplicated; Musical Memory asserts captioning state with no paint (recorded N/A, below); a mid-play SFX-flip case captions at the next boundary. Registry guard asserts the handled set equals all 25 `GAME_REGISTRY` game ids | pass |
| C-3 | No behavior change when voiced; demo hand unaffected | No speech strings were edited anywhere (grep of the diff: only `captionGuidance` hooks and boundary refreshes added); the caption option is injected only as a default in `GameSceneBase.createRoundNarrator`, so voiced rendering, glyphs, and demo targets are untouched; the Watch Me harness suite passed unchanged in the full-suite run | pass |

## Narrator audit (every `RoundNarrator` in `src/scenes/`)

Construction sites: `GameSceneBase.createRoundNarrator` (the single injection point) and `gameSceneView.createSpokenInstruction` (`src/scenes/gameSceneView.ts`, which delegates to the base helper). The caption option is now wired once in the base helper whenever the caller omits it; Feelings Faces supplies its own and is gated off from the base paint.

| Scene (game id) | Narrator wiring | Caption text source |
|---|---|---|
| Alphabet (`alphabet-match`) | `createRoundNarrator` (replay + per-round speak) | Base caption — `round.target` (exact `speakLetter` string) |
| Word Match (`word-match`) | `createRoundNarrator` | Base caption — `round.target` (exact `speakWord` string) |
| How Many (`how-many`) | `createRoundNarrator` | Base caption — number word for `round.target` (mirrors `speakNumber`; local list in the scene) |
| First Sounds (`first-sounds`) | `createRoundNarrator` | Base caption — `round.word` (exact `speakWord` string) |
| More or Less (`more-less`) | `createRoundNarrator` | Base caption — `round.mode` (exact `speakWord` string) |
| Odd One Out (`odd-one-out`) | `createRoundNarrator` | Base caption — `promptFor(round.oddTexture)` (exact `speakWord` string) |
| Color Match (`color-match`) | `createRoundNarrator` | Base caption — `promptFor(round.targetColorId)` (exact `speakWord` string) |
| Decode It (`decode-it`) | `createRoundNarrator` | Base caption — `round.target` (exact `speakWord` string) |
| Word Builder (`word-builder`) | standalone `createRoundNarrator` | Base caption — `word.word` (exact `speakWord` string), refreshed before the round's speak in `renderRound` |
| Feelings Faces (`feelings-faces`) | `createRoundNarrator` with its own `caption` option | Custom scenario caption (pre-existing, unchanged); base paint gated off — no double-paint |
| Pattern Builder, Add It Up, Take Away, Story Order, Number Order, Robot Path, Fix-It Machine, Repeat Machine (ChoiceRound family) | `createSpokenInstruction` (static rule label + announce) | Written rule always visible (pre-existing label); `isCaptioning` live, `announce` suppressed while captioning, boundary refresh in `ChoiceRoundScene.renderRound`; no duplicate paint |
| Shape Sorter, Animal Trace, Memory Match, Pop Freeze, Shadow Match, Big Small (standalone) | `createSpokenInstruction` | Written rule always visible; boundary refresh at `initRound` / `renderPair` / `renderRound`; Pop Freeze respawns never repaint |
| Musical Memory (`musical-memory`) | standalone `createRoundNarrator`, replay = tone playback | **N/A (recorded):** no spoken text exists in this scene — guidance is the tone sequence itself. Captioning state is tracked and refreshed at `playSequence()`, but nothing is painted; no copy invented |

## Design notes

- Wiring point: `GameSceneBase.createRoundNarrator` injects `caption: { onChange: (c) => this.applyCaptionFallback(c) }` only when the caller omits `caption`, so Feelings Faces keeps its custom scenario caption and the base helper never double-paints. The base owns one lazily-created caption text (styling mirrors Feelings Faces: 24px `#2d3748`, wrap 760, centred), destroyed on round teardown, narrator replacement, and scene shutdown.
- Guidance hook: protected `captionGuidance()` in the base returns `null` by default; the nine per-round prompt scenes override it with the exact string their round speaks plus a layout-safe anchor clear of the play area and the (960, 64) glyph. Static-rule scenes return `null` because `createSpokenInstruction` already writes the rule unconditionally — duplicating it would be a second line, and hiding it when voiced would change voiced behavior.
- Boundary refresh: `ChoiceRoundScene.renderRound` refreshes after `clearRound()` and before `buildRoundContent()` speaks; standalone scenes refresh at `initRound` / `renderPair` / `renderRound` / playback start. The refresh is silent (no glyph rebuild, no re-spoken rule); mid-round flips surface at the next boundary. `StoryOrderScene`/`NumberOrderScene` `clearRound` overrides call `clearCaptionFallback()` first so their non-`super` teardown still clears the base caption.
- `src/components/RoundNarrator.ts` change is comment-only (the `caption` option doc now says scenes wire it via the base helper); no `RoundNarrator` semantics changed. `src/__tests__/components/roundNarrator.test.ts` needed no additions — boot captioning, pending-defer-then-settle, and silent refresh were already covered there.

## Deviations

- Pre-authorized settled-voice test stubs: `addItUpScene`, `animalTraceFlow`, `bigSmallFlow`, `patternBuilderFlow`, `popFreezeFlow`, `shadowMatchFlow`, `shapeSorterFlow`, `takeAwayScene`, `howManyScene`, and `gameSceneBase` tests now stub `speechSynthesis.getVoices() => [{ voiceURI: "test-voice", lang: "en-US", name: "Test" }]` (harness files additionally set `mockSpeech.isSpeechSupported` true with restore in `afterEach`). Reason: jsdom has no `speechSynthesis`, so the newly caption-wired narrators correctly booted into captioning and suppressed the `announce` speech those tests assert. These environments must read as voiced; silent behavior is covered by the new caption suite instead. One intermediate run failed 12 tests across these 10 files before the stubs; all pass after.
- `gameSceneBase.test.ts` sfx-off assertion: the "stays silent and dims the glyph" case previously expected `speakSentence` to be called with `(COPY, false)`; under caption fallback the announce is suppressed entirely (there is no spoken call to make), so the assertion is now `not.toHaveBeenCalled()` with an explanatory comment. This is stronger silence, matching FR-4; recorded here as the one changed pre-existing assertion.
- No other files outside the brief's Touches were modified: production edits are confined to `GameSceneBase`, `ChoiceRoundScene`, the nine prompt scenes, StoryOrder/NumberOrder teardown, the standalone boundary refreshes, and the `RoundNarrator` comment. `WATCH_ME_DEMO_GAME_IDS`, demo behavior, and all speech strings are untouched (Phase 6 owns the coverage flip).

## Evidence paths

- `src/scenes/GameSceneBase.ts` — caption-option injection, base caption paint/clear, `captionGuidance` hook, boundary `refreshCaptionFallback`
- `src/scenes/ChoiceRoundScene.ts` — refresh before `buildRoundContent` speaks
- `src/scenes/{Alphabet,WordMatch,HowMany,FirstSounds,MoreLess,OddOneOut,ColorMatch,DecodeIt}Scene.ts`, `src/scenes/WordBuilderScene.ts` — per-round `captionGuidance` overrides (exact spoken strings)
- `src/scenes/{ShapeSorter,AnimalTrace,MemoryMatch,PopFreeze,ShadowMatch,BigSmall,MusicalMemory}Scene.ts` — standalone boundary refreshes
- `src/scenes/{StoryOrder,NumberOrder}Scene.ts` — caption clear in non-`super` `clearRound` overrides
- `src/components/RoundNarrator.ts` — comment-only caption-option doc update
- `src/__tests__/scenes/captionFallbackScenes.test.ts` — 61 tests: silent paints / voiced none / boundary flip per prompt scene, Feelings Faces custom caption, static-rule `isCaptioning` + written rule, Musical Memory N/A, 25-game registry coverage
- `src/__tests__/scenes/{addItUpScene,animalTraceFlow,bigSmallFlow,gameSceneBase,howManyScene,patternBuilderFlow,popFreezeFlow,shadowMatchFlow,shapeSorterFlow,takeAwayScene}.test.ts` — settled-voice stubs (deviations above)
- This file: `conductor/tracks/20261212-watch-me-wave-two/verification/phase-5.md`
