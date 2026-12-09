## Summary

Add tiered mastery goals beyond the first-completion sticker. Each game's mastery tier derives purely from its existing lifetime `wins` counter (tier 0 <1, tier 1 ≥1, tier 2 ≥5, tier 3 ≥15) — no schema change, no new textures or dependencies, no child-facing text.

- **Shelf treatments (FR-2):** the sticker shelf renders textless per-tier treatments from existing textures/effects (tint + gold ring, tier-3 dots); tier 0/1 unchanged.
- **Tier-up celebration (FR-3):** a win crossing 1/5/15 replays the existing award celebration with the new tier's treatment (tier-1 first-completion moment unchanged; non-crossing wins and abandons unchanged).
- **Parent words (FR-4):** insights summary and Progress overlay label each game's tier in grown-up words ("first win", "5 wins: getting steady", "15 wins: a true master of this game") from the same derivation.
- **Silent derivation (FR-5):** existing profiles derive tiers retroactively at launch with no migration or replay; restore/reset follow the wins counter.

## Verification

- Phase gates independently re-verified by the primary (guard `ok=true` per phase; exact per-phase commands exit 0).
- Integrated: `pnpm verify` exit 0 at final head — biome, typecheck, 181 files / 3,772 tests, coverage thresholds, build, bundle, module-size, textures, PWA 16/16, validate-docs 5/5.
- Chromium journey (`e2e/journeys/mastery-tiers.spec.ts`): seeded 4 wins → one win replays the tier-2 celebration and shelves tier 2; seeded 20 wins → tier-3 shelf on Hub load with no celebration. 2 passed.
- Review: PASS_WITH_NITS; both Low nits fixed in round 1 (tier-frame guard, crossing-path parity docs).

## Notes

- Recorded deviations: shelf implementation in `stickerShelf.ts` (where the code lives), one stats-line test expectation, living-docs suite-count refresh.
- Head branch is the worktree branch `t3/conductor-track-20261209-tiered-mastery-goals` (track was executed in an existing T3 worktree per tasking), based on `master` (`718ff2c4`).

Conductor track: 20261209-tiered-mastery-goals
