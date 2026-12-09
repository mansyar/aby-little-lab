# Phase 3 Verification — Procedural Pools Round Two (Animal Trace, First Sounds, Big & Small, Color Match)

- **Track:** 20261210-procedural-pools-round-two
- **Phase:** 3
- **Date:** 2026-12-10
- **Branch:** feat/20261210-procedural-pools-round-two
- **Base:** 713e2d85dd31900aefa7f2e3fef261afa33204f6
- **Head:** cb0d5140 (code commits b64b1704, 44d99f84, dd7628a9, af4cff4f, cb0d5140; this evidence file is committed on top)
- **Result:** PASS — full gate green on the second run after one recorded fix; 3,833 tests / 182 files.

## Summary

Pool floors only (AC-4); deals, bands, and win targets unchanged. Animal Trace
grows from 6 to 8 pairs (bear/honey, mouse/cheese) using the Phase 1 art already
registered in the `animals`/`food` groups; trace paths stay generated per round
by `generatePathPoints`, so the new pairs inherit the same generated waypoints
as the existing six. First Sounds grows from 12 to 20 words / 13 letters, grown
only from existing `WORD_POOL` pictures (BEAR, DUCK, FOX, KITE, MAP, MOON, NUT,
RING added); sound-confusable pairs (B/P, D/T) and the classic ladder are
unchanged. Big & Small grows from 6 to 11 toy types (kite, boat, airplane,
duck, bell added), every type rendered at both scales through a new
`TOY_TEXTURES` map; the five new types reuse existing `items`-group textures
(see Deviations). Color Match keeps six colours and the easy/hard pools; red,
blue, yellow, and green each gain a second texture (Phase 1 `shape_balloon_red`,
`shape_cloud_blue`, `shape_sun_yellow`, `shape_leaf_green`) dealt seeded in
`buildRound`, with all fills equal to their swatches.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| targeted tests (attempt 1) | `pnpm test -- --run <4 logic files>` (expanded to the full suite) | 1 | 181 passed files, 1 failed (`bigSmallFlow.test.ts`); 7 failed / 3,826 passed of 3,833. Helpers keyed toy images by the `toy_` prefix, so the new `sm_*` toy textures were invisible to them. |
| fix attempt 1 | scene-test helpers key off `TOY_TEXTURES` instead of the `toy_` prefix (see Deviations) | — | `TOY_TEXTURE_KEYS = new Set(Object.values(TOY_TEXTURES))`; 5 predicates updated. |
| targeted tests (attempt 2) | `pnpm exec vitest run <4 logic files> bigSmallFlow.test.ts prewarm.test.ts` | 0 | 6 files passed, 201 tests passed. |
| full gate (attempt 1) | `pnpm verify` | 1 | All stages passed until document validation: living docs state 3,825 tests; derived truth is 182 files / 3,833 tests (8 sites). |
| fix attempt 2 | count-only refresh `3,825 → 3,833 tests` in `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` | 0 | Validator-anticipated deviation (brief line 66). |
| full gate (attempt 2) | `pnpm verify` | 0 | All stages passed, including PWA validation 16/16 and document validation 5/5; 7 pre-existing module-size warnings only. |

No boot smoke was run: this phase is logic/data-only. The one scene preload
change (Big & Small) is covered by the hub prewarm parity test and the Big &
Small scene-flow tests in the gate.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-4 / AC-4 | Animal Trace pool ≥ 8 pairs, distinct animals/foods; new pairs bear/honey and mouse/cheese; every pair completable at all bands | `ALL_PAIRS` floor test (≥8, distinct animals/foods, exact 8 incl. bear/honey, mouse/cheese); per-pair texture-registration test (`animal_*`/`food_*` keys in preloaded groups); per-pair generated-path completion test across shifts −1/0/1 via `generatePathPoints` + `tryAdvancePath` | PASS |
| FR-5 / AC-4 | First Sounds ≥ 18 words / ≥ 12 letters from existing `WORD_POOL` pictures; sound-confusable pairs and band ladder unchanged | Pool is 20 words / 13 letters (added BEAR, DUCK, FOX, KITE, MAP, MOON, NUT, RING, all already in `WORD_POOL`); easy pool 11 letters (B/P dropped); existing 200-sample sound/visual exclusion suites green | PASS |
| FR-6 / AC-4 | Big & Small ≥ 10 toy types from already-loaded textures; every toy at both scales; deal/bands/win target unchanged | Pool is 11 types; `TOY_TEXTURES` test (every type → distinct texture in toys∪items groups); both-scales test over `ALL_TOYS`; `SELECT_COUNT`/win-target suites unchanged in shape | PASS |
| FR-7 / AC-4 | Color Match ≥ 4 colours with ≥ 2 seeded texture variants; six colours and easy/hard pools unchanged; fills equal swatches | `COLOR_TEXTURES` tests (red/blue/yellow/green ×2, orange/purple ×1; original texture first; all keys distinct and registered in music∪shapes); 200-seed observation test (both variants dealt for each doubled colour); exact pool/fill tests unchanged | PASS |
| NFR-1 | No storage schema or adaptive-logic change | No changes to adaptive shift logic or storage; existing suites green in the full gate | PASS |
| NFR-2 | Seeded `Rng`/`shuffle` only, no new randomness source | All deals go through the existing `shuffle`/`rng` seams (`selectThreePairs`, `generatePhonicsPlaythrough`, `selectToys`, `buildRound`) | PASS |
| Gate | `pnpm verify` green | Attempt 2 exit 0 (see Commands) | PASS |

## Evidence paths

- `src/game/animalTraceLogic.ts`, `src/__tests__/game/animalTraceLogic.test.ts`
- `src/game/firstSoundsLogic.ts`, `src/__tests__/game/firstSoundsLogic.test.ts`
- `src/game/bigSmallLogic.ts`, `src/__tests__/game/bigSmallLogic.test.ts`
- `src/game/colorMatchLogic.ts`, `src/__tests__/game/colorMatchLogic.test.ts`
- `src/scenes/BigSmallScene.ts`, `src/game/hub/artPrewarm.ts`, `src/__tests__/game/hub/prewarm.test.ts`, `src/__tests__/scenes/bigSmallFlow.test.ts` (deviations, below)
- `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` (deviation, below)
- This file: `conductor/tracks/20261210-procedural-pools-round-two/verification/phase-3.md`

## Deviations

1. **Outside Touches — Big & Small preload: `src/scenes/BigSmallScene.ts`, `src/game/hub/artPrewarm.ts`, `src/__tests__/game/hub/prewarm.test.ts`.**
   The `toys` art group holds only 7 keys (including `toy_box`, the slot graphic),
   so ≥10 types cannot come from the group's stock alone. The five new types reuse
   existing textures already shipped in the `items` group (`sm_kite`, `sm_boat`,
   `sm_airplane`, `sm_duck`, `sm_bell`); the scene now preloads `[toys, items]`,
   toy sprites resolve through the new `TOY_TEXTURES` map instead of the hardcoded
   `` `toy_${type}` `` key, and the hub prewarm table/test were updated to match
   (required by the key-for-key preload parity test).
2. **Outside Touches — `src/__tests__/scenes/bigSmallFlow.test.ts`.**
   Test helpers identified toy images by the `toy_` key prefix; with `sm_*` textures
   in the pool they under-counted toys and completion never fired (7 failures on
   targeted attempt 1). Helpers now key off `Object.values(TOY_TEXTURES)`.
3. **Animal Trace waypoints are generated, not authored per pair.**
   The brief asks for waypoints for the new pairs "in the same shape as the current
   six pairs"; the current six have no authored waypoint arrays — paths are
   generated per round by `generatePathPoints(start, end, waypointsFor(shift), rng)`
   (shipped randomized-path behavior). The new pairs therefore inherit generated
   waypoints, and the new test proves every pair × band produces a completable
   path. No per-pair authored arrays were introduced.
4. **Count-only docs refresh — `README.md`, `docs/TDD.md`, `docs/perf-baseline.md`.**
   8 sites updated `3,825 tests → 3,833 tests` (+8 net new tests this phase) so the
   document validator passes; anticipated by the brief ("beyond the count-only
   deviation noted above").

## Notes

- Deals, band ladders, and win targets are byte-for-byte the previous shapes:
  Animal Trace still deals 3 of the pool, First Sounds the classic [2×6] ladder,
  Big & Small 3 of the pool with `WIN_TARGET=6`, Color Match 4 cards from the
  unchanged easy (4 colours) / hard (6 colours) pools.
- New tests added without deriving values from the wall clock; seeded generators
  only (`mulberry32` from the shared random helper, scripted-rng shuffles).
