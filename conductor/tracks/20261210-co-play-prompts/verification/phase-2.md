# Phase 2 verification — CoPlayPromptStrip component and six-scene wiring

- Track: `20261210-co-play-prompts`
- Phase base: `b3aa0f67f8036a85c4a9cecee63bfc22ab3abe26`
- Branch: `feature/20261210-co-play-prompts`
- Executor report: tasks P2.T1–P2.T3 complete (see commits below and the
  phase report JSON). This file records executor evidence only; the primary
  verification section is owned by the primary agent.

## Deliverables

### P2.T1 — `CoPlayPromptStrip` component

Commit: `b08a2ae3` — `feat(components): add co-play prompt strip with tap-to-hear`

- New `src/components/CoPlayPromptStrip.ts`:
  - Constructor creates only an empty, invisible, origin-0.5 text
    (22px `#2d3748`, word-wrap 560 by default, bottom-centred). No glyph and
    no spoken output at construction.
  - `show(prompt)` paints the prompt and makes the text visible, then
    (re)creates a fresh `SpeakerButton` glyph to the right of the wrapped
    text with `muted: !getSettings().sfxEnabled`. Show never speaks.
  - Tapping the glyph calls `speakSentence(prompt, getSettings().sfxEnabled)`
    — the same gating narration replay uses — and returns silently when the
    strip is destroyed, the prompt is empty, or voice is unavailable. Under
    sound-off the glyph renders dimmed and the tap stays silent; the text
    remains visible either way.
  - `hide()` clears the prompt, hides the text, and destroys the glyph.
  - `destroy()` is idempotent, destroys glyph and text, and releases the
    speech-lifecycle subscription through `SpeakerButton.destroy()`.
  - No tween is created on show, so the strip simply appears (no motion to
    gate for reduced-motion settings); one text object plus one glyph is the
    whole footprint.

### P2.T2 — wiring in the six in-scope scenes

Commit: `c9fa84a8` — `feat(scenes): surface co-play prompt after each completed round`

Each of `FeelingsFacesScene`, `StoryOrderScene`, `HowManyScene`,
`AddItUpScene`, `PatternBuilderScene`, and `OddOneOutScene` now owns:

- `promptStrip` / `promptDealer` fields, set up per scene visit in `create()`
  (any previous strip is destroyed, the dealer is created with the scene's
  seeded `this.rng`, and a `shutdown` handler destroys the strip if it is
  still the scene's current strip).
- A `showCoPlayPrompt()` seam call from `onCorrect` — the existing
  round-completion hook in `ChoiceRoundScene.handleCorrect` — dealing exactly
  one prompt per completed round via `promptDealer.next(gameId)`.
- `promptStrip.hide()` as the first line of `clearRoundContent`, so the
  child's normal timed progression dismisses the strip as the next round
  renders. No scene requires an extra dismissal tap; scoring, narration, and
  adaptive behaviour are untouched.

Seam notes:

- `FeelingsFacesScene.onCorrect` shows the prompt independently of its
  missing-card guard, so a completed round always surfaces one.
- `PatternBuilderScene.onCorrect` shows the prompt after the snap tween is
  set up, leaving the snap animation undisturbed.
- `HowManyScene` and `OddOneOutScene` gained minimal `onCorrect` overrides;
  `AddItUpScene` gained `create`/`onCorrect`/`clearRoundContent` overrides in
  its own file (wiring deliberately not placed in the shared
  `GroupMathScene`, which `TakeAwayScene` also uses and which must stay
  unwired).
- On the final round the prompt surfaces during the completion celebration
  and is torn down on scene shutdown.

### P2.T3 — tests

Commit: `14d89f10` — `test: cover co-play prompt strip, scene wiring, and coverage guard`

- New `src/__tests__/components/coPlayPromptStrip.test.ts` (10 tests):
  shows the prompt text and glyph at the expected position; never auto-speaks
  on show; tap speaks with sound on; tap stays silent with sound off
  (dimmed glyph) and with voice unavailable while the text remains; hide
  dismisses and dead glyphs stay silent; re-show replaces prompt and glyph;
  show creates no tween; destroy tears down text, glyph, and the speech
  subscription and is idempotent (AC-2).
- Per-scene wiring tests in the six existing scene suites (7 tests), each
  driven through the scene's own round-completion path (correct tap / filled
  correct strip): the strip is hidden after a wrong tap, visible with a
  prompt from that game's pool after the correct completion with
  `playCorrect` fired exactly once, and the scene's normal progression delay
  advances `roundIndex` to 1 with the strip hidden and no extra dismissal
  tap (AC-3). `HowManyScene` additionally covers shutdown teardown of the
  strip.
- Coverage guard (AC-4) in the component suite: iterates `GAME_REGISTRY`
  minus `CO_PLAY_GAME_IDS` (19 games) and asserts each out-of-scope scene
  module references neither `CoPlayPromptStrip`, nor
  `createCoPlayPromptDealer`, nor `coPlayPrompts`; a positive control asserts
  all six in-scope scenes do reference the strip.

## TDD red records

- `pnpm vitest run src/__tests__/components/coPlayPromptStrip.test.ts`
  before the component existed: exit 1 (`Failed to resolve import
  "../../components/CoPlayPromptStrip"`).
- Six scene suites with wiring tests added before scene wiring: exit 1 —
  exactly the 7 new wiring tests failed (`promptStrip` undefined), 128
  existing tests passed.
- Component suite after the component but before scene wiring: 9 passed,
  1 failed — only the AC-4 guard positive control, the correct red pending
  wiring.

## Verification commands (final state)

1. `pnpm vitest run src/__tests__/components/coPlayPromptStrip.test.ts`
   — PASS, exit 0 (10/10 tests).
2. `pnpm vitest run src/__tests__/scenes/howManyScene.test.ts
   src/__tests__/scenes/oddOneOutScene.test.ts
   src/__tests__/scenes/addItUpScene.test.ts
   src/__tests__/scenes/feelingsFacesScene.test.ts
   src/__tests__/scenes/storyOrderScene.test.ts
   src/__tests__/scenes/patternBuilderScene.test.ts`
   — PASS, exit 0 (135/135 tests: 128 existing + 7 new wiring tests).
3. `pnpm typecheck` — PASS, exit 0.
4. `pnpm verify` — exit 1, solely at the final `validate-docs` layer:
   - Biome check: PASS (430 files).
   - Typecheck: PASS.
   - Coverage run: PASS (186 test files / 3,941 tests).
   - Build: PASS; bundle, module-size, texture, and PWA validators: PASS.
   - `validate-docs`: FAIL only on the suite-count drift — derived truth is
     186 files / 3,941 tests while the living docs still state 184 files /
     3,912 tests (`README.md:55`, `docs/TDD.md:1390`, `docs/TDD.md:1396`,
     `docs/perf-baseline.md:3`, `:643`, `:982`, `:1015`, `:1076`). Per the
     phase brief this is the documented Phase-3 carry-over and was not fixed
     here.

Environment note: the first full `pnpm verify` attempt stopped earlier, at
the coverage layer, on two environmental/knock-on failures since resolved —
`artDeclarations.test.ts` did not yet know the new `coPlayPrompts` game
module (fixed; see deviations), and `artGroups.test.ts` hit its 30s timeout
under cold transform (passes warm in ~15s; its import graph is untouched by
this phase). The final run above reached `validate-docs` with all code
layers green.

## Deviations

- `src/__tests__/scenes/artDeclarations.test.ts` (+1 line): added
  `"coPlayPrompts"` to `NON_ART_GAME_MODULES`. Required because the six
  wired scenes now import `game/coPlayPrompts`, and that suite fails on any
  scene game-module import it cannot classify. The file sits under the
  brief's `src/__tests__/scenes/*` Touches glob but outside the six named
  suites, so it is recorded here rather than silently absorbed.

## Files changed

- `src/components/CoPlayPromptStrip.ts` (new)
- `src/scenes/{AddItUp,FeelingsFaces,HowMany,OddOneOut,PatternBuilder,StoryOrder}Scene.ts`
- `src/__tests__/components/coPlayPromptStrip.test.ts` (new)
- `src/__tests__/scenes/{addItUp,feelingsFaces,howMany,oddOneOut,patternBuilder,storyOrder}Scene.test.ts`
- `src/__tests__/scenes/artDeclarations.test.ts` (deviation above)
- This evidence file.

## Primary verification

- Phase Guard: `ok: true`, no blockers, clean tree, no state/secret
  violations, squash guard allowed (the guard's brace-glob Touches parsing
  lists the six scene files under `outside_touches` cosmetically; all six
  are in the brief's Touches).
- Independent re-runs by the primary: component suite + six scene suites
  exit 0 (7 files, 145 tests passed, 45.36s); `pnpm check` exit 0 (430
  files); `pnpm typecheck` exit 0.
- Diff inspection: wiring is a minimal per-scene adoption at the
  round-completion seam (`show` in `onCorrect`, `hide` in
  `clearRoundContent`, per-visit seeded dealer created after playthrough
  generation so seeded sequences are unchanged, shutdown teardown);
  scoring/narration paths untouched. The `artDeclarations.test.ts`
  deviation (+1 line classifying `coPlayPrompts` as a non-art module) is a
  required knock-on inside the `src/__tests__/scenes/*` Touches glob and is
  accepted.
- Accepted records: `b08a2ae3`, `c9fa84a8`, `14d89f10`, `a097cf97`,
  squash-folded into the single feat commit for this phase.
- Living-docs count sync (derived truth now 186 files / 3,941 tests) is
  carried to Phase 3 docs sync; the executor's final `pnpm verify` attempt
  is documented above as failing only at `validate-docs` on those stale
  counts, with every code layer green.
