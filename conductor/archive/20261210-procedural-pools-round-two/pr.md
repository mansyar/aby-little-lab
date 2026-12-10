## Summary

Programming games get seeded procedural generators (Robot Path band-3
widening, a positional Fix-It tape grammar, Repeat Machine shuffled-cycle
dealing) and four thin pools grow over the new art: Animal Trace 6→8 pairs,
First Sounds 18→20 words, Big & Small 6→11 toy types, Color Match gains a
second seeded texture for four colours. No deals, bands, win targets,
storage, schema, or adaptive rules change.

## Track

- **ID:** `20261210-procedural-pools-round-two`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261210-procedural-pools-round-two/spec.md`](conductor/archive/20261210-procedural-pools-round-two/spec.md)
- **Plan:** [`conductor/archive/20261210-procedural-pools-round-two/plan.md`](conductor/archive/20261210-procedural-pools-round-two/plan.md)
- **Review:** [`conductor/archive/20261210-procedural-pools-round-two/review.md`](conductor/archive/20261210-procedural-pools-round-two/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Art assets and preload wiring | New animal/food artwork and Color Match shape variants registered in the existing art groups | verified | `f81752c5` | Texture cap re-baselined 322→331 MiB for the 8 new SVGs; typical set 78.42 MiB stays ≤80 MiB |
| 2: Programming generators | Robot Path, Fix-It, Repeat Machine seeded generators | verified | `1d12c5df` | Robot strip slots resized 96px@104→80px@84 so 8 slots clear the Go button |
| 3: Thin-pool expansions | Pool floors for Animal Trace, First Sounds, Big & Small, Color Match | verified | `895d9daf` | Big & Small reuses existing `items`-group textures (toys group has only 7 keys) |
| 4: Docs sync | PRD/TDD describe the shipped contracts | verified | `8d6c14d7` | Deferred global art totals also refreshed (159 keys / 153 game-only) |

## Requirements

- [x] `FR-1` — Robot Path band 3: rung 5 deals 4–6 steps/1 rock, rung 6 deals 6–8 steps/2 rocks; star stays on tile 9, rocks off the solution walk (test: `src/__tests__/game/robotPathLogic.test.ts`)
- [x] `FR-2` — Fix-It grammar: seeded distinct-toy playthrough deal, lengths 3,3,4,4,5,5, bug index never 0, wrong tool never in program (test: `src/__tests__/game/fixItMachineLogic.test.ts`)
- [x] `FR-3` — Repeat Machine counts 2,2,3,3,4,4 with shuffled-cycle action dealing, no repeat within a cycle of four (test: `src/__tests__/game/repeatMachineLogic.test.ts`)
- [x] `FR-4` — Animal Trace 8 pairs including bear/honey and mouse/cheese, preloaded via the existing art groups
- [x] `FR-5` — First Sounds 20 words / 13 letters drawn from `WORD_POOL`
- [x] `FR-6` — Big & Small 11 toy types rendered at both scales
- [x] `FR-7` — Color Match second seeded texture for red/blue/yellow/green with swatch-fill equality (test: `src/__tests__/game/colorMatchLogic.test.ts`)
- [x] `FR-8` — PRD/TDD synchronized; `node scripts/validate-docs.js` passes
- [x] `NFR-1` — No storage, schema, or adaptive-model files changed
- [x] `NFR-2` — Generators use seeded `Rng`/`shuffle` only, with bounded-retry fallbacks
- [x] `NFR-3` — New SVGs follow the 512 viewBox / flat-fill / swatch-equality contract in existing preload groups
- [x] `NFR-4` — No new dependencies
- [x] `AC-1` — Robot Path seeded legality plus 7–8-step reachability sweeps
- [x] `AC-2` — Fix-It playthrough invariants and same-seed reproducibility
- [x] `AC-3` — Repeat counts and cycle distinctness
- [x] `AC-4` — Pool floors: Animal ≥8 pairs, First Sounds ≥18 words/≥12 letters, Big & Small ≥10 types, Color ≥4 colours × ≥2 textures
- [x] `AC-5` — Full suite, build, and docs validation green

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit | `pnpm vitest run` (3,833 tests) | pass | `conductor/archive/20261210-procedural-pools-round-two/verification/integrated.md` |
| lint | `pnpm check` | pass | `conductor/archive/20261210-procedural-pools-round-two/verification/integrated.md` |
| typecheck | `pnpm typecheck` | pass | `conductor/archive/20261210-procedural-pools-round-two/verification/integrated.md` |
| build | `pnpm build` + bundle/module-size/texture/PWA validators | pass | `conductor/archive/20261210-procedural-pools-round-two/verification/integrated.md` |
| smoke | boot smoke (3 samples, median 0.73s ≤ 3.0s budget) | pass | `conductor/archive/20261210-procedural-pools-round-two/verification/integrated.md` |
| docs | `pnpm verify` (incl. `validate-docs` 5/5) | pass | `conductor/archive/20261210-procedural-pools-round-two/verification/integrated.md` |

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 3 findings (F1 High: Fix-It related band dealt 3-card/`undefined` tapes; F2 Low: stale TDD counts/chunk claims; F3 Low: scene-count correction from the F2 refresh)
- **Accepted/deferred:** 0 (strict mode; round-1 out-of-scope notes — Repeat `action` not surfaced in UI, historical `perf-baseline.md` figures — were not filed)

## Deviations and risks

- Robot Path 7–8-step routes on 3×3 cannot avoid revisiting tiles, so `walkRoute` inserts back-and-forth pairs; the star appears only on the final command and rocks sit off every visited tile.
- Big & Small's new types reuse existing `items`-group textures because the `toys` art group holds only 7 keys; the scene preloads `[toys, items]` with hub-prewarm parity.
- Animal Trace paths are generated per round for all pairs (no authored per-pair waypoints existed), so the new pairs inherit generated, test-proven completable paths.
- The spec's "8 tools" edge for Fix-It is wrong against the code: the catalogue is 6 tools in 3 families of 2, and the grammar is built on the actual catalogue.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration, feature-flag, or data rollback needed: storage, schema, and adaptive behaviour are untouched.
