# Review — 20261210-fix-help-truth-drift

- **Round:** 1
- **Verdict:** PASS_WITH_NOTES
- **Reviewer:** `conductor-reviewer` subagent (`ses_da24496e3ffetA03r57rIvgDuI`), independent read-only review
- **Reviewed diff:** `7a3f8e0c..95534cc8` on `fix/20261210-fix-help-truth-drift`
- **Date:** 2026-12-10

## Verdict rationale

Help counts/tiers correctly derived (23 of 25) with an independent red/green test and clean gates; the remaining `product.md` table gap is an out-of-scope follow-up. No blockers.

## Findings

### should-fix (accepted as recorded follow-up, out of this track's scope)

- `conductor/product.md:23-50` — §3.1 heading now reads "Twenty-Five Mini-Games" but the table lists only 24 rows (#1–24, no Repeat Machine row). Heading/table count disagree. Fix: add the Repeat Machine row in a follow-up (explicitly out of scope here; recorded in `verification/phase-1.md`).

### nit (pre-existing, out of scope)

- `conductor/product.md:57-58` — "twelve rule-narrators" contradicts the same paragraphs' "thirteenth"/"fourteenth" and "All twenty-five games are now voiced" (10+10+1+1+2=24 enumerated). Pre-existing. Correct the narrator count/arithmetic in a follow-up.

## Verified by reviewer

- `helpContent.ts` derives `TOTAL_GAMES` from `GAME_REGISTRY.length` (25), `ADAPTIVE_GAMES` minus fixed-design `[robot-path, fix-it-machine]` (23), tier counts via `MASTERY_TIER_THRESHOLDS.join("/")` ("1/5/15"), phrases via `MASTERY_TIER_WORDS[1..3]`; no stale literals remain.
- Test computes expectations independently (own fixed-design set, registry length, thresholds/words; no import of the derivation) and asserts both fixed ids exist; red pre-fix / green 11/11 recorded.
- Import/bundle safety: Phaser-free chain, no back-edge; `pnpm verify` exit 0, shell 188.1 kB ≤ 200 kB, `parent-help` 27.20 kB.
- Style per `conductor/code_styleguides/typescript.md`; Biome clean (423 files).
- `product.md` FR-5 corrections verified (25-game suite, 6+6+6+6+1 paging, 7×4 / 10+10+5 grid); grep-clean for stale 24-game claims; behavior/storage/schema untouched (NFR-1).

## Review-fix round 1 (post-review, primary-initiated)

The PR screenshot (`Progress & adaptive difficulty` topic on the built artifact) revealed the new 3-line intro overlapping the first bullet point: points started at a fixed offset while the intro grows downward. Fixed in `bb57a1af` — points now start at `max(POINT_ROW_START, introBottom + 20px)` from the intro text object's measured height, with two unit tests (multi-line offset, single-line layout unchanged). Recaptured screenshot confirms no overlap. Doc-sync corrections landed in `28c9fbfc`. Full gate re-run green after the fix (3,835 tests). Verdict unchanged: PASS_WITH_NOTES; the two notes above remain recorded follow-ups (product.md §3.1 table row, narrator-count nit), plus TDD asset-table/SVG_STYLE totals noted during doc sync.
