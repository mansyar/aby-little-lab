# Integrated Verification — Watch Me demos and captions for all games

- Track: 20261212-watch-me-wave-two — Extend watch-me demos and captions to all games
- Date: 2026-12-12
- Branch: t3/4f9d789d
- Head commit at first writing: 84a610f5 (test(watch-me): flip coverage guard to all 25 games; evidence commit follows)
- Result: **verified (attempt 2)** — attempt 1 was blocked on three track-caused gate items (Biome formatting/lint, `WatchMeDemo.ts` module size, stale living-doc counts); all three were remediated within track scope (commits `3cfabe35`, `303647d6`) and the full `pnpm verify` gate then exited 0. No product-behaviour failure was found at any attempt.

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
| Module-size split verification (fix 1): `pnpm test ... && pnpm typecheck && node scripts/validate-module-size.js && biome check` on both component files | 1 | 0 | Glyph controller extracted to `src/components/watchMeDemoGlyph.ts` (241 lines); `WatchMeDemo.ts` 723 → 563 lines; public surface unchanged via delegators/re-exports; `watchMeDemo.test.ts` untouched; full suite green (commit `3cfabe35`) |
| Biome + docs remediation (primary) | 1 | 0 | `biome check --write` on `GameSceneBase.ts`/`WordBuilderScene.ts` (format + import order) plus manual optional-chain fix at `GameSceneBase.ts:204`; living-doc counts refreshed 187/3,970 → 188/4,094 at all 8 claim sites (commit `303647d6`); `validate-docs.js` then 5/5 green |
| `pnpm verify` (full gate, attempt 2, primary-run at head `303647d6`) | 2 | 0 | **Exit 0** — check, typecheck, coverage (188/4,094; thresholds met), build, bundle, module-size, textures, PWA (16/16), docs (5/5) all green |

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
| AC-7 | `pnpm verify` green | Attempt 1 exit 1 (three track-caused items below); after remediation commits `3cfabe35` + `303647d6`, attempt 2 exit 0 (primary-run) | pass |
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

## Attempt-1 blockers and their resolution (P6.T2 attempt 2)

1. Biome check (verify layer 1): format in `WatchMeDemo.ts`/`GameSceneBase.ts`, import order in `WordBuilderScene.ts`,
   optional-chain lint at `GameSceneBase.ts:204` — resolved in `303647d6` (`biome check --write` on the two scene files
   plus the manual optional-chain rewrite; `WatchMeDemo.ts` was already Biome-clean after the split in `3cfabe35`).
2. Module-size: `WatchMeDemo.ts` 723 > 600 — resolved in `3cfabe35`: the persistent glyph unit (constants, options type,
   attach/replay/destroy controller, defensive target resolvers) extracted verbatim to `src/components/watchMeDemoGlyph.ts`
   (241 lines); `WatchMeDemo.ts` is now 563 lines with thin delegators and re-exports, so the public surface and every caller
   are unchanged and `watchMeDemo.test.ts` needed no edits.
3. Docs validator: stale suite counts refreshed 187/3,970 → 188/4,094 at all 8 claim sites (`README.md:55`,
   `docs/TDD.md:1406,1412`, `docs/perf-baseline.md:3,719,1058,1091,1152`) in `303647d6`; `validate-docs.js` 5/5 green.
   (This overlaps the planned post-review docs-sync counts refresh; done here because the gate requires it now.)

## Result

**Verified** — attempt 2 of P6.T2. The full `pnpm verify` gate exits 0 at head `303647d6` (primary-run): Biome check,
typecheck (both projects), unit suite 188 files / 4,094 tests with coverage thresholds met (95.99 statements / 87.73 branches /
95.47 functions / 97.75 lines vs 90/85/88/95), production build, bundle, module-size, textures, PWA (16/16), and docs (5/5)
validators all green. AC-7 satisfied. No scene was missing demo or caption wiring.
