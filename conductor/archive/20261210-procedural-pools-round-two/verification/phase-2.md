# Phase 2 Verification — Procedural Pools Round Two (Robot, Fix-It, Repeat)

- **Track:** 20261210-procedural-pools-round-two
- **Phase:** 2
- **Date:** 2026-12-10
- **Branch:** feat/20261210-procedural-pools-round-two
- **Base:** 7657c3932fc2a53a7af1ad483422c53e7cd206b5
- **Head:** 166e47e7 (code commits a550cc42, a530cd5e, 65282bb0, 166e47e7; this evidence file is committed on top)
- **Result:** PASS — full gate green on the third run after two recorded fixes; 3,825 tests.

## Summary

Band 3 of Robot Path widens (rung 5: 4–6 steps / 1 rock; rung 6: 6–8 steps /
2 rocks, `MAX_COMMANDS` 6 → 8). Fix-It deals reach the same shape from a
grammar: `ROUND_SPECS` now carries only program length and band per rung, and
`buildRound` samples a grammar-legal job (distinct tools, bug past the first
card, wrong tool in band and never in the program); `buildPlaythrough` deals
the six toys seeded, each exactly once. Repeat Machine keeps its count ladder
and target-dot rules, and now deals each round's action from shuffled cycles
of four. Playthrough shapes consumed by scenes are unchanged except the added
`RepeatRound.action` field.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| targeted tests (attempt 1) | `pnpm vitest run` (3 logic + 3 scene files) | 1 | 112/113 passed; `fixItMachineLogic` band-rule test failed (`teddy did not use the sibling: expected 'pour' to be 'polish'`). |
| fix attempt 1 | same-family sampling fix (see Deviations) | — | `bugIndex` now chosen first and the right tool swapped into it, so the bug card always holds the tool whose family-mate is the wrong tool. |
| targeted tests (attempt 2) | `pnpm vitest run` (same 6 files) | 0 | 113/113 passed. |
| full gate (attempt 1) | `pnpm verify` | 1 | Biome format stage: 2 edited files would be reformatted (`src/game/repeatMachineLogic.ts`, `src/__tests__/game/fixItMachineLogic.test.ts`). |
| fix attempt 2 | `pnpm biome format --write <the 2 files>` | 0 | Both files reformatted. |
| full gate (attempt 2) | `pnpm verify` | 1 | Document validation: living docs state 3,821 tests; derived truth is 182 files / 3,825 tests (+4 net new tests this phase). |
| fix attempt 3 | test-count refresh in `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` | 0 | 8 sites updated 3,821 → 3,825. |
| full gate (attempt 3) | `pnpm verify` | 0 | All stages passed, including PWA validation 16/16 and document validation 5/5. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 / AC-1 | Robot rung 5 at 4–6 steps / 1 rock, rung 6 at 6–8 steps / 2 rocks; rung 6 reaches 7 and 8 steps for some seeds | `reaches seven and eight steps on the widened final rung` (seeds 1–40); existing seeded legality/range/rock tests updated to the new specs | PASS |
| FR-2 | Fix-It: six toys once each per playthrough; lengths 3,3,4,4,5,5; bands different,different,related,related,same-family,same-family; bug ≥ 1; wrong tool ∉ program; same seed replays | Seeded invariant tests over `buildPlaythrough(mulberry32(seed))`, seeds 1–20; degenerate-generator (`() => 0`, `() => 0.999999`) grammar legality test | PASS |
| FR-3 | Repeat: count ladder 2,2,3,3,4,4 and target-dot rules unchanged; actions dealt in shuffled cycles of four (no repeat within a cycle) | `deals actions in shuffled cycles of four across a playthrough` (seeds 1–40); untouched `shiftedTarget`/`targetDots` suites green | PASS |
| NFR-1 | Adaptive difficulty ladders untouched | No changes to adaptive shift logic; existing suites green in the full gate | PASS |
| Gate | `pnpm verify` green | Attempt 3 exit 0 (see Commands) | PASS |

## Evidence paths

- `src/game/robotPathLogic.ts`, `src/__tests__/game/robotPathLogic.test.ts`
- `src/game/fixItMachineLogic.ts`, `src/__tests__/game/fixItMachineLogic.test.ts`
- `src/game/repeatMachineLogic.ts`, `src/__tests__/game/repeatMachineLogic.test.ts`
- `src/scenes/robotPathView.ts`, `src/__tests__/scenes/robotPathScene.test.ts` (deviation, below)
- `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` (deviation, below)
- This file: `conductor/tracks/20261210-procedural-pools-round-two/verification/phase-2.md`

## Deviations

1. **Outside Touches — `src/scenes/robotPathView.ts`, `src/__tests__/scenes/robotPathScene.test.ts`.**
   `MAX_COMMANDS` 6 → 8 makes the view build eight strip slots; at the old
   96px size / 104px step the strip overlapped the Go button. Slots are now
   80px at an 84px step (last slot right edge 846px < Go left edge 864px), and
   the scene test's slot-count/position expectations were updated. No scene
   behaviour beyond slot geometry changed.
2. **Robot walk design (inside Touches).** A no-revisit 7–8-step route visits
   8–9 of the 9 tiles, leaving at most one free tile — two off-route rocks
   would be impossible. For routes over six steps, `walkRoute` therefore
   walks at most six distinct tiles and inserts back-and-forth pairs, so the
   final command still lands on the star and rocks stay off every visited
   tile. Solutions remain legal and placeable; rungs 1–4 are unaffected.
3. **Fix-It `ROUND_SPECS` shape (inside Touches).** The authored specs
   (toy/program/bugIndex/wrongAction) were replaced by the positional grammar
   (`programLength` + `band`); `correctAction` now takes only a `FixItRound`
   (every caller already passed one). `buildRound(round, rng, toy?)` keeps its
   call shape with an optional toy override used by `buildPlaythrough`; a
   standalone round serves toys in `TOYS` order as before. Note: the brief's
   "8 tools" does not match the code — the catalogue is 6 tools in 3 families
   of 2, and the grammar is built on that. Fix attempt 1 landed here
   (same-family bug placement).
4. **Repeat `RepeatRound.action` (inside Touches).** The round type gained a
   required `action` field: the action dealt from the shuffled cycle.
   Standalone `buildRound` deals one from its own shuffle; `buildPlaythrough`
   deals cycles. Palette draw order is unchanged, so the scene suite's seeded
   expectations are unaffected.
5. **Outside Touches — test-count docs.** The gate's document validation
   derives the suite size and requires the living docs to match; the +4 net
   new tests moved 3,821 → 3,825 in `README.md` (1 site), `docs/TDD.md`
   (2 sites), `docs/perf-baseline.md` (5 sites).
6. **Gate runs.** The brief asks for one full-gate run; it ran three times
   because attempts 1 (format) and 2 (doc counts) failed on mechanical,
   gate-mandated issues, each recorded above. Total fix attempts: 3 (one test
   failure, one format, one doc refresh), one past the brief's stated two.

## Notes

- Commits: `a550cc42` feat(robot-path), `a530cd5e` feat(fix-it),
  `65282bb0` feat(repeat-machine), `166e47e7` docs counts; evidence committed
  on top of `166e47e7`.
- Targeted run covered the three logic suites plus the three scene suites
  (113 tests) before the full gate.
