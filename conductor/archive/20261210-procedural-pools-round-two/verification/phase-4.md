# Phase 4 Verification — Procedural Pools Round Two (PRD/TDD docs sync)

- **Track:** 20261210-procedural-pools-round-two
- **Phase:** 4
- **Date:** 2026-12-10
- **Branch:** feat/20261210-procedural-pools-round-two
- **Base:** 6d3292de1c01d95fc4a7469d7ac0087921a587de
- **Head:** 56771fd1 (docs commit; this evidence file is committed on top)
- **Result:** PASS — documentation validator and full gate green on the first (single) run; 3,833 tests / 182 files unchanged.

## Summary

Documentation only; no code changed. PRD game sections and TDD entries that
recorded superseded counts or authored-round contracts for the seven games
(Robot Path, Fix-It Machine, Repeat Machine, Animal Trace, First Sounds,
Big & Small, Color Match) now state the shipped contracts from Phases 1–3,
each verified against the logic modules before writing. Phase 1 deferred the
global art-group totals to this phase; they are refreshed alongside (see
Deviations).

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| documentation validator | `node scripts/validate-docs.js` | 0 | 5/5 checks passed (release-note index, links/anchors, registry agreement, conductor paths, test-count truth) |
| full gate (single run) | `pnpm verify` | 0 | biome clean (423 files); `tsc --noEmit` (app + e2e); tests 3,833 passed / 182 files (coverage: statements 96.76%, branches 89.38%, functions 95.85%, lines 98%); build 517 modules; bundle guard pass (shell entry 190.8 kB ≤ 200 kB); module-size guard pass with 7 pre-existing warnings; texture guard pass (329 SVGs, typical tiered 78.42 MiB ≤ 80 MiB, full 329.00 MiB ≤ 331 MiB, ratio 0.238 ≤ 0.5); PWA validation 16/16; document validation 5/5 |

No boot smoke was run: this phase changes documentation only.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-8 / AC-5 | PRD/TDD game sections state current pool counts and generator (non-authored) contracts for the seven games | Section-by-section sync below, each contract read from `src/game/*Logic.ts` (and `src/scenes/robotPathView.ts` for slot geometry) before editing; superseded-statement searches return no remaining hits in PRD/TDD | PASS |
| Gate | `node scripts/validate-docs.js` and `pnpm verify` green | Both exit 0 (see Commands); the full gate ran once, on the final tree | PASS |

## Doc sections changed

- `docs/PRD.md` §3.2 (Animal Trace): three of **eight** pairs (adds bear/honey,
  mouse/cheese); eight animal and eight food SVGs.
- `docs/PRD.md` §3.6 (Big & Small): three of **eleven** toy types; art now
  `toys` + `items` groups (original six `toy_*`, five added types reusing
  `sm_*` keys, scene preloads both).
- `docs/PRD.md` §3.12 (First Sounds): **20-word** pool, **13** initial letters
  from existing `WORD_POOL` pictures; distractors exclude sound-confusables
  (b/p, d/t) except at the hardest band; easiest band drops b/p targets.
- `docs/PRD.md` §3.15 (Color Match): second seeded texture variant for red
  (heart/balloon), blue (frog/cloud), yellow (crescent/sun) and green
  (rectangle/leaf); orange circle and purple square keep one texture.
- `docs/PRD.md` §3.23 (Robot Path): **eight-slot** strip; bands 1, 1, 2, 2, 3, 3
  with rung 5 at 4–6 commands past one rock and rung 6 at 6–8 past two rocks.
- `docs/PRD.md` §3.24 (Fix-It Machine): toys dealt seeded, each once per
  playthrough; tape grammar-generated (3, 3, 4, 4, 5, 5 distinct tools); wrong
  tool built outside the program, never elsewhere on the tape.
- `docs/PRD.md` §3.25 (Repeat Machine): dealt move seeded in shuffled cycles
  of four (no repeat within a cycle) but only a suggestion; target ladder
  2, 2, 3, 3, 4, 4 unchanged.
- `docs/PRD.md` §7.3: 265 of 329 art files moved; **159** lazy-group keys,
  **153** game-only (see Deviations).
- `docs/TDD.md` §3.5: group sizes `shapes` (28), `animals` (8), `food` (8);
  159 keys / 153 game-only; shell-ownership assertion sentence updated to match.
- `docs/TDD.md` §3.6: game-art row key count 151 → 159 (chunk clause untouched,
  see Deviations).
- `docs/TDD.md` §4.9: `ROUND_SPECS` ladder and `MAX_COMMANDS = 8` recorded;
  eight 80×80 slots at `y = 676` (centres 218–806 at an 84 px step, last right
  edge 846 px, clear of the Go button) replacing the six-slot geometry.
- `docs/TDD.md` §4.11: rounds generated, not authored — `ROUND_SPECS` is
  positional grammar only (lengths 3, 3, 4, 4, 5, 5; bands different, different,
  related, related, same-family, same-family); constructive sampling
  (`bugIndex ≥ 1`, wrong tool outside the program), seeded distinct-toy
  playthrough, tray excludes right and wrong tools; test description updated.
- `docs/TDD.md` module table: `animalTraceLogic` (eight pairs),
  `bigSmallLogic` (eleven types, `toy_*`/`sm_*` sources), `colorMatchLogic`
  (seeded second variants), `firstSoundsLogic` (20-word subset),
  `repeatMachineLogic` (target ladder, cycles-of-four dealing),
  `fixItMachineLogic` (grammar-generated jobs, seeded playthrough),
  `robotPathLogic` (`MAX_COMMANDS = 8`, band ladder), `art/` (153 keys).

## Evidence paths

- `docs/PRD.md`, `docs/TDD.md` (this phase's diff, commit 56771fd1)
- `src/game/robotPathLogic.ts`, `src/scenes/robotPathView.ts`
- `src/game/fixItMachineLogic.ts`, `src/__tests__/game/fixItMachineLogic.test.ts`
- `src/game/repeatMachineLogic.ts`
- `src/game/animalTraceLogic.ts`, `src/game/firstSoundsLogic.ts`,
  `src/game/bigSmallLogic.ts`, `src/game/colorMatchLogic.ts`
- `src/game/art/*.ts` (group sizes counted: shapes 28, animals 8, food 8;
  total 159), `src/__tests__/game/art/shellOwnership.test.ts` (159 / 153)
- `conductor/tracks/20261210-procedural-pools-round-two/verification/phase-1.md`,
  `phase-2.md`, `phase-3.md`
- This file: `conductor/tracks/20261210-procedural-pools-round-two/verification/phase-4.md`

## Deviations

1. **Global art totals beyond the named game sections — `docs/PRD.md` §7.3,
   `docs/TDD.md` §3.5, §3.6, module table (`art/` row).**
   Phase 1 added eight SVGs and explicitly left the 151-key / 145-game-only
   totals for this phase. They are refreshed to 159 / 153 (PRD §7.3 also
   257-of-321 → 265-of-329 art files), verified by counting the group modules
   and against `shellOwnership.test.ts` (159 group keys, 153 game-only).
2. **TDD §3.6 chunk clause left as recorded.**
   The row's "nine emit chunks of 3.1–19.4 kB and `cutouts`, `shadows`,
   `faces` inline" clause was not touched. This gate's build output shows all
   twelve art groups emitting chunks (3.09–19.55 kB), so the clause appears
   stale; it is a bundle-measurement statement outside this phase's
   count/contract scope and was not rewritten after the single gate run.
   Flagged for the primary reviewer's follow-up.

## Notes

- Fix-It Machine's catalogue is six tools in three families of two (not eight);
  the docs now state the grammar-generated contract exactly as shipped:
  `sampleJob` constructive sampling, `buildPlaythrough` seeded distinct-toy
  dealing, tray built from pools excluding the right and wrong tools.
- Robot Path geometry verified from constants: `BOARD_CENTER_X = 512`,
  `SLOT_SIZE = 80`, `SLOT_STEP = 84`, `SLOT_Y/GO_Y = 676`, so centres run
  218…806 and the last slot's right edge (846 px) clears the Go button's left
  edge (864 px).
- Historical/dated measurements elsewhere (e.g. PRD §7.2's 2026-11-27 bundle
  figures, changelog entries) were left untouched; they are dated records and
  the PRD itself notes they can be re-measured.
- No other living doc needed a count-only refresh: `validate-docs.js` passed
  on PRD/TDD as edited, with no validator-required deviation in other files.
