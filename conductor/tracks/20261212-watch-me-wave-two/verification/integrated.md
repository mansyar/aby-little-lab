# Integrated Verification — Watch Me demos and captions for all games

- Track: 20261212-watch-me-wave-two — Extend watch-me demos and captions to all games
- Date: 2026-12-12
- Branch: t3/4f9d789d
- Head commit: 84a610f5 (test(watch-me): flip coverage guard to all 25 games; evidence commit follows)
- Result: **blocked** — P6.T1 guard flip verified; the full `pnpm verify` gate fails on three out-of-scope items detailed below (no product-behaviour failure)

## Commands

| Command | Attempts | Exit | Summary |
|---|---|---|---|
| `pnpm test -- --run src/__tests__/scenes/watchMeDemoScenes.test.ts && pnpm typecheck` (Phase 6 exact verification) | 1 | 0 | 188 test files / 4094 tests passed (full suite; script ignores file args); both `tsc --noEmit` projects clean |
| `pnpm verify` (full gate: check + typecheck + coverage + build + bundle/module-size/textures/PWA/docs validators) | 1 | 1 | Stopped at layer 1 (`pnpm check`): Biome 3 errors + 1 warning — format in `src/components/WatchMeDemo.ts` and `src/scenes/GameSceneBase.ts`, import order in `src/scenes/WordBuilderScene.ts`, optional-chain lint warning in `GameSceneBase.ts`. All present at base 3c3df10f; none in Phase 6 files. No whole-gate re-run (no in-scope fix; downstream layers run individually below) |
| `pnpm test:coverage` | 1 | 0 | 188 / 4094 passed; statements 95.99%, branches 87.73%, functions 95.47%, lines 97.75% (thresholds 90/85/88/95) |
| `pnpm build` | 1 | 0 | Production build + PWA generation OK |
| `node scripts/validate-bundle.js` | 1 | 0 | Shell entry 191.8 kB ≤ 200 kB |
| `node scripts/validate-module-size.js` | 1 | 1 | FAIL: `src/components/WatchMeDemo.ts` 723 lines > 600 (475 on `origin/master`; grew in track Phases 1–4). Fix = split/refactor that component — outside Phase 6 touches |
| `node scripts/validate-textures.js` | 1 | 0 | 330 SVGs within tier budgets |
| `node scripts/validate-pwa.js` | 1 | 0 | 16 passed, 0 failed |
| `node scripts/validate-docs.js` | 1 | 1 | FAIL: living docs state stale suite truth (187 files / 3,970 tests) vs derived 188 / 4,094 — `README.md:55`, `docs/TDD.md:1406,1412`, `docs/perf-baseline.md` (×5). Validator instructs refreshing the documents; docs sync is outside Phase 6 touches |

## Cumulative summary

Per-phase evidence: [`phase-1.md`](phase-1.md) · [`phase-2.md`](phase-2.md) · [`phase-3.md`](phase-3.md) ·
[`phase-4.md`](phase-4.md) · [`phase-5.md`](phase-5.md) · [`phase-6.md`](phase-6.md)

Suite growth across the track: 187 files / 3,983 tests (Phase 1) → 3,991 (Phase 2) → 4,007 (Phase 3) → 4,033 (Phase 4) →
188 files / 4,094 (Phase 5, caption suite added) → 188 / 4,094 (Phase 6, guard rewritten in place). Typecheck clean at every phase.

| ID | Requirement (spec.md numbering) | Evidence | Status |
|---|---|---|---|
| FR-1 | All 25 games demo-wired with RM-24 semantics (silent first round, then glyph; voiced never autoplays) | Phases 1–4 wiring evidence; Phase 6 three-way guard in `watchMeDemoScenes.test.ts` | pass |
| FR-2 | Each wave-2 scene demos a real gesture (drag/trace path, next correct step, phased targets) | phase-2.md (shape-sorter, animal-trace), phase-3.md (pattern-builder, decode-it, word-builder, story/number-order), phase-4.md (memory-match, musical-memory, robot-path, fix-it/repeat-machine, pop-freeze) | pass |
| FR-3 | Caption fallback in every narrator scene: silent env paints the exact spoken guidance, voiced env paints none | phase-5.md; `captionFallbackScenes.test.ts` registry-coverage equality over all 25 ids | pass |
| FR-4 | Coverage guard proves demo + caption wiring for all 25, replacing the 12-game expectations | Phase 6 P6.T1 (this phase): demo three-way equality + caption coverage incl. explicit N/A | pass |
| FR-5 | The 12 original games keep identical demo behaviour | Phases 1–5 regression suites; full 188-file suite green unchanged in count | pass |
| AC-1…AC-3, AC-6 | Gesture / trigger / glyph / reduced-motion behavioural tests | Phases 1–4 harness suites (`watchMeDemoScenes.test.ts` tables) | pass |
| AC-4 | Caption behaviour tests (silent paints, voiced none, advance refreshes) | phase-5.md (61 tests) | pass |
| AC-5 | Coverage guard green at 25 (spec numbering) | Phase 6 P6.T1 | pass |
| AC-7 | `pnpm verify` green | This file: gate exit 1 on out-of-scope items below | **blocked** |
| NFR-1…NFR-3 | plan.md Phase 6 non-functional requirements (no new deps/behaviour change beyond scope; evidence complete) | Phase 6 diff confined to the exported id list + two test files + evidence | pass |

**Numbering drift (flagged, not resolved):** spec.md numbers captions as FR-3 and the coverage guard as FR-4, with AC-5 verifying FR-4.
plan.md Phase 5/6 cross-references captions as "FR-3" in its task text, while `phase-5.md` acceptance tables cite captions as "FR-4 / AC-5" and add a
"C-3" row that does not exist in spec.md. This file uses spec.md numbering throughout; the drift is recorded here for the reviewer rather than silently
picking one mapping in the phase evidence.

## Coverage-guard final state

- Demo: `WATCH_ME_DEMO_GAME_IDS` (`src/scenes/ChoiceRoundScene.ts`) = all 25 registry ids. Guard in `watchMeDemoScenes.test.ts` asserts three-way
  equality — `wiredGameIds()` (behavioural tables) == `EXPECTED_WIRED` (25 ids) == `new Set(WATCH_ME_DEMO_GAME_IDS)` — plus exported set == registry
  set, no duplicates, and `noGlyphGameIds()` empty. Every game wires the glyph; there is no out-of-scope remainder.
- Caption: `captionFallbackScenes.test.ts` asserts an explicit outcome for every registry id — 8 prompt scenes (caption == exact spoken string, voiced
  none, advance refreshes), 14 static-rule scenes (rule always written, captioning state tracked), word-builder, feelings-faces (custom caption), and
  the single recorded N/A: **musical-memory** (`CAPTION_NOT_APPLICABLE`, explicit in code citing phase-5.md — no spoken text; guidance is the played
  melody, so nothing is painted).

## Recorded deviations (all phases, for one-place audit)

- Phase 1 (`phase-1.md`): default-null `watchMeDemoPath()` hook added in `ChoiceRoundScene.ts` beyond the brief's touches so later phases get the
  waypoint form; original 12 unaffected.
- Phase 2 (`phase-2.md`): settled-voice stubs (`getVoices() => [test-voice]`) added to shapeSorterFlow/shapeSorterScene/animalTraceFlow/
  animalTraceScene tests (environments read settled-unavailable voice; first gestures were consumed by autoplay); Back-hold glyph failure fixed by
  dismissing the demo via `tryConsumeTap()`.
- Phase 3 (`phase-3.md`): settled-voice stubs in decodeItScene, patternBuilderScene, patternBuilderFlow, wordBuilderScene, storyOrderScene,
  numberOrderScene tests; `src/__tests__/helpers/phaserMock.ts` container factory now copies x/y via `positionFromArgs` (test-support fix).
- Phase 4 (`phase-4.md`): settled-voice stubs in memoryMatchScene, musicalMemoryScene, musicalMemoryFlow, fixItMachineScene, repeatMachineScene,
  robotPathScene, popFreezeScene, popFreezeFlow, sceneRngEquivalence tests; `memoryMatchScene` test helper `getFaceImages` excludes `icon_hand`;
  PopFreeze accessor finite-position fallback in production code (mock physics image lacks x/y; real behaviour unchanged).
- Phase 5 (`phase-5.md`): settled-voice stubs in addItUpScene, animalTraceFlow, bigSmallFlow, patternBuilderFlow, popFreezeFlow, shadowMatchFlow,
  shapeSorterFlow, takeAwayScene, howManyScene, gameSceneBase tests; one pre-existing assertion changed in `gameSceneBase.test.ts` (sfx-off case now
  expects `speakSentence` not called at all under captioning — stronger silence); production edits confined to GameSceneBase/ChoiceRoundScene/nine prompt
  scenes/Story+Number teardown/standalone refreshes/RoundNarrator comment; `WATCH_ME_DEMO_GAME_IDS` left untouched for Phase 6.
- Phase 6 (`phase-6.md`): brief's stated export site (`WatchMeDemo.ts`) corrected to `ChoiceRoundScene.ts` (actual site, per plan.md touches);
  `wiredGameIds()`/`noGlyphGameIds()` implemented (did not exist at base); caption N/A made an explicit named constant; `pnpm verify` not re-run as a
  whole after the out-of-scope check failure (downstream layers run individually instead).

## Blockers for the primary

1. Biome check (verify layer 1): format `src/components/WatchMeDemo.ts`, format `src/scenes/GameSceneBase.ts`, import order
   `src/scenes/WordBuilderScene.ts`, optional-chain lint `GameSceneBase.ts:201` — mechanical fixes in Phase 1–5 files, outside Phase 6 touches.
2. Module-size: `src/components/WatchMeDemo.ts` at 723 lines > 600 — needs a component split (or an explicit waiver decision); production refactor,
   outside Phase 6 touches.
3. Docs validator: refresh stale suite counts (187 / 3,970 → 188 / 4,094) in `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` during the normal
   post-review docs-sync step.

## Result

**Blocked** — P6.T1 (guard flip) and the Phase 1–5 work are verified by the full unit suite (188 files / 4,094 tests), typecheck, coverage thresholds,
build, bundle, textures, and PWA validators. AC-7 (`pnpm verify` green) cannot be certified: the gate exits 1 on the three out-of-scope items above
(Biome formatting/lint in earlier-phase files, `WatchMeDemo.ts` module size, stale docs counts). No product-behaviour failure was found; no scene was
missing demo or caption wiring.
