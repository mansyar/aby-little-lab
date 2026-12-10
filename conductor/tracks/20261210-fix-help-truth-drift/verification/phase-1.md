# Phase 1 Verification — Derive Help truth and correct product.md

- **Track:** `20261210-fix-help-truth-drift` — Fix parent Help truth drift and derive counts from the registry
- **Phase:** 1 — Derive Help truth and correct product.md
- **Date:** 2026-12-10
- **Branch:** `fix/20261210-fix-help-truth-drift`
- **Base commit:** `7a3f8e0c239603b52d2bf0cf6241d12011f6a77b`
- **Head commit (code + product):** `8740aaff478179f8395e07db0744427391802f63` (`docs(product): correct stale 24-game suite claims`), on top of `12e5ae1b1bfba0ccf513ae2dd431c897242fc40b` (`fix(help): derive progress counts and tiers from the registry`). This evidence file is committed on top of that head as a separate docs commit (see the phase report).
- **Result:** verified

## Summary of change

- `src/components/settings/helpContent.ts`: the `progress-adaptive` topic now derives its numbers instead of carrying literals. `TOTAL_GAMES` is `GAME_REGISTRY.length`; `ADAPTIVE_GAMES` is that total minus the declared fixed-design set (`robot-path`, `fix-it-machine`) present in the registry (`FIXED_DESIGN_GAME_IDS`, declared once in the module). The tier wording is built from `MASTERY_TIER_THRESHOLDS.join("/")` plus the `MASTERY_TIER_WORDS` phrases for tiers 1–3. Rendered today, the intro reads "See plays, wins, accuracy, three-win mastery star and the 1/5/15 mastery tiers (first win; 5 wins: getting steady; 15 wins: a true master of this game), and last played for each game." and the first point reads "23 of 25 games adapt to recent answers." The other three points (ten taps / six / 90% / 50% / once per playthrough / snapshot) are unchanged, and the topic stays within the intro + at-most-four-points contract.
- Import safety was checked before wiring: `src/game/gameRegistry.ts` has only type-only imports (`../types`) and is pure data; `src/game/insightsSummary.ts` imports only pure logic modules (`gameRegistry`, `insightsLogic`, `masteryTiers`, `playTimeLogic`, `progressLogic`/`adaptiveLogic`, all type-only or Phaser-free) and nothing imports `helpContent` back, so there is no cycle and no scene code enters the Help chunk. The shell entry stayed within budget in the full gate (188.1 kB ≤ 200 kB; `parent-help` chunk 27.20 kB), confirming the import added no bloat problem.
- `src/__tests__/components/settings/helpContent.test.ts`: the `progress-adaptive` assertions were rewritten to compute expectations independently — importing `GAME_REGISTRY`, `MASTERY_TIER_THRESHOLDS` and `MASTERY_TIER_WORDS` directly (no derivation helper from `helpContent.ts`), asserting both fixed-design ids exist in the registry, computing adaptive/total from the registry minus the fixed set, and checking the intro for the three-win star, the joined tier counts and each tier phrase. Stale literals ("22 of 24 games adapt", the old intro wording) were removed.
- `conductor/product.md`: suite-size claims corrected from 24 to 25 games (lines 3 and 11), the section 3.1 heading word updated to "Twenty-Five", and the number words on lines 54, 57 and 58 updated ("twenty-five"). Line 59 now states "for each of the 25 games" with paging "6 + 6 + 6 + 6 + 1" (verified against `PROGRESS_PAGE_SIZE = 6` in `src/components/settings/ProgressOverlay.ts` and the 25-entry registry). Line 88 now states "25 game tiles grid (7×4 at 120×116px — rows 7/7/7/4) … collapsing to three pages of 5×2 (10 + 10 + 5)" (verified against `GRID_COLS = 7`, `GRID_ROWS = 4`, `TILE_WIDTH = 120`, `TILE_HEIGHT = 116` in `src/game/hub/hubGridConstants.ts` and `PAGE_SIZE = 10` in `src/game/hubPaging.ts`).

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| unit (red, pre-fix) | `pnpm exec vitest run src/__tests__/components/settings/helpContent.test.ts` | 1 | Run against the still-unfixed `helpContent.ts` after rewriting the test (AC-4 red proof). 1 failed / 10 passed: `AssertionError: expected 'See plays, wins, accuracy, three-win …' to contain 'three-win mastery star'` — Received: `"See plays, wins, accuracy, three-win mastery, and last played for each game."` at `helpContent.test.ts:94`. |
| unit + static + documents (plan verification, after fix) | `pnpm exec vitest run src/__tests__/components/settings/helpContent.test.ts && pnpm typecheck && node scripts/validate-docs.js` | 0 | 11/11 tests passed; `tsc --noEmit` (app + e2e) clean; docs validation 5 passed / 0 failed. Re-run after the formatting fix below with the same result (11/11, typecheck clean, docs 5/0). |
| static (full gate, attempt 1) | `pnpm verify` | 1 | Biome format errors only: suggested formatting for `helpContent.test.ts` (tier-phrase array layout, long `expect` line) and `helpContent.ts` (`ADAPTIVE_GAMES` line join). Fixed by hand to the formatter's layout (retry 1 of 2). |
| full gate (`verify_phase`) | `pnpm verify` | 0 | Biome check clean (423 files); typecheck clean; one coverage run: 182 test files / 3,833 tests passed, coverage 96.77 statements / 89.38 branches / 95.86 functions / 98 lines (above the 90/85/88/95 gates); production build succeeded; `validate-bundle` PASS (shell entry 188.1 kB ≤ 200 kB, Phaser chunk present); `validate-module-size` PASS (7 pre-existing warnings); `validate-textures` PASS; `validate-pwa` 16/0; `validate-docs` 5/0. |
| documents (grep) | native grep pattern `24\|twenty-four\|Twenty-Three\|twenty-three` on `conductor/product.md` | 0 (3 hits, none a suite claim) | Remaining hits: line 50 table row number `24` (Fix-It Machine), line 72 `1024×768`, line 132 date `2026-11-24`. No "24 distinct mini-games", "24 games" report, or "twenty-four" suite claims remain. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Rendered `progress-adaptive` copy states the adaptive/total counts computed from `GAME_REGISTRY` minus the declared fixed-design set (23 of 25 today), with no count literals in the topic source. | `helpContent.ts` derives `TOTAL_GAMES`/`ADAPTIVE_GAMES` and interpolates them into the first point; the literal `"22 of 24 games adapt to recent answers."` is gone. The rewritten test asserts `topic.points[0]` equals the independently computed `${adaptive} of ${total} games adapt to recent answers.` and passed in the plan verification and full gate. | Pass |
| AC-2 | Rendered tier wording matches the mastery tier constants/phrases; the expectation follows the same constants independently. | Intro interpolates `MASTERY_TIER_THRESHOLDS.join("/")` and the joined `MASTERY_TIER_WORDS[1..3]` phrases. The test computes `tierCounts` and `tierPhrases` itself from those imports and asserts each appears in the intro; a threshold/phrase change moves both sides together. | Pass |
| AC-3 | The Help intro mentions both the 3-win mastery star and the tiers. | Intro contains "three-win mastery star" and "1/5/15 mastery tiers (first win; 5 wins: getting steady; 15 wins: a true master of this game)"; asserted directly on `topic.intro` in the test. | Pass |
| AC-4 | The rewritten test fails against the pre-fix literals (red before the fix) and passes after; a registry addition changes the rendered total without a Help edit. | Red run recorded above (exit 1, 1 failed / 10 passed against unfixed copy). After the fix the same file passes 11/11. Because both the copy and the test expectation read `GAME_REGISTRY.length`, adding a registry entry changes the rendered total with no Help edit; the test also asserts both fixed-design ids exist in the registry, so a stale set entry is caught. | Pass |
| AC-5 | `conductor/product.md` contains no "24 distinct mini-games" / 24-game report claims; suite/report facts match code constants. | Lines 3, 11, 54, 57, 58 updated to 25/twenty-five; line 59 report now "for each of the 25 games" with 6+6+6+6+1 paging (`PROGRESS_PAGE_SIZE = 6`, 25 games); line 88 tile grid updated to the verified 7×4 / 10+10+5 layout. Grep above shows only non-claim hits (row number, 1024, date). | Pass |
| AC-6 | Full quality gates pass with no unrelated changes, copy-only (NFR-1). | `pnpm verify` exit 0 (see commands table): check, typecheck, coverage run (182 files / 3,833 tests), build and all artifact/docs validators passed. `git diff --stat` at verification time touched only the three Touches files; no behavior, storage, schema, dependency or layout change beyond the corrected strings and the derivation wiring. | Pass |

## Evidence paths

- `conductor/tracks/20261210-fix-help-truth-drift/verification/phase-1.md` (this file)
- `src/components/settings/helpContent.ts` (commit `12e5ae1b1bfba0ccf513ae2dd431c897242fc40b`)
- `src/__tests__/components/settings/helpContent.test.ts` (commit `12e5ae1b1bfba0ccf513ae2dd431c897242fc40b`)
- `conductor/product.md` (commit `8740aaff478179f8395e07db0744427391802f63`)

## Deviations

- `conductor/product.md` (§3.1 table): the heading now reads "Twenty-Five Mini-Games", but the table itself still lists 24 rows — the 25th game (Repeat Machine) has no row. Per the brief, no table row was added and the document was not restructured; the missing row is recorded here as a known gap for a follow-up rather than expanded into this phase.

## Notes

- The fixed-design set is declared once in `helpContent.ts` (`FIXED_DESIGN_GAME_IDS`) and independently re-declared in the test, so a stale entry on either side fails the suite (the test also asserts both ids exist in `GAME_REGISTRY`).
- The `pnpm verify` first attempt failed only on Biome formatting in the two code files; the formatter's suggested layout was applied by hand and the gate then passed (retry 1 of 2). The plan verification command was re-run after that formatting fix and passed again, so the recorded green runs are against the final bytes.
- No files outside the phase `Touches` list were modified. The `conductor/product.md` edits beyond lines 11 and 59 (heading word, lines 3/54/57/58 number words, line 59 paging arithmetic, line 88 grid arithmetic) are suite-size/report facts in the same Touches file, each verified against the code constants named above.

## Primary verification

- Working tree clean at acceptance; changed files vs `7a3f8e0c` are exactly the three `Touches` files plus this evidence file. No state files outside the declared `Touches` exception (`conductor/product.md`, P1.T3) and no secret-like paths.
- Primary re-ran the plan Verification command on the exact accepted tree: `pnpm exec vitest run src/__tests__/components/settings/helpContent.test.ts` — 11/11 passed (exit 0). `pnpm typecheck` — exit 0. `node scripts/validate-docs.js` — 5 passed / 0 failed (exit 0), including "The README, the PRD and the TDD agree with GAME_REGISTRY". `pnpm check` — exit 0 (423 files).
- Full gate (`pnpm verify`) was run by the subagent on this same tree (exit 0; 182 files / 3,833 tests; coverage above gates; build and all artifact/docs validators pass; shell entry 188.1 kB). No non-`conductor/` file changed after the subagent's run, so its result stands; the primary re-runs the full gate at integrated verification (§5).
- Acceptance checked against the subagent evidence: AC-1/AC-2/AC-3 pass (derived `${ADAPTIVE_GAMES} of ${TOTAL_GAMES}` and tier counts/phrases interpolated; intro names the three-win mastery star and the 1/5/15 tiers). AC-4 pass (red run exit 1 recorded pre-fix; green 11/11 after; test derives expectations independently and asserts both fixed-design ids exist in the registry). AC-5 pass (grep shows no remaining 24-game suite claims; paging/grid arithmetic verified against the cited constants). AC-6 pass (full gate green, copy-only diff).
- Deviation accepted: `conductor/product.md` §3.1 heading now reads "Twenty-Five Mini-Games" while the table still lists 24 rows (no Repeat Machine row). Recorded above; adding the row was explicitly out of scope for this phase.
- Verdict: **accepted**. Primary verification passed on the exact tree the subagent left.
