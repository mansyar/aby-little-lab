# Review — 20261209-tiered-mastery-goals: Tiered mastery goals

Track: `20261209-tiered-mastery-goals` — Add tiered mastery goals beyond the first-completion sticker
Branch: `t3/conductor-track-20261209-tiered-mastery-goals` | Diff range: `718ff2c4..ab1ed17a`
Reviewer: independent re-review (prior session's verdict treated as void; this file is my own review
written after reading spec.md, plan.md, all four verification files, the code diff, and the style guides).

## Verdict

**PASS_WITH_NITS** — every FR/NFR/AC is implemented with unit + Chromium-journey evidence and a
green `pnpm verify` at the integrated head. No blocking (Critical/Major) findings. Nits below are
non-blocking and optional.

## Requirements-coverage table

| Spec ID | Requirement (short) | Code evidence | Test / evidence | Status |
|---|---|---|---|---|
| FR-1 | Single shared wins→tier derivation (0:<1, 1:≥1, 2:≥5, 3:≥15) consumed by shelf, award flow, insights | `src/game/masteryTiers.ts` — `MASTERY_TIER_THRESHOLDS=[1,5,15]`, pure `tierOf`, `crossedTier`; consumed by `stickerShelf.ts` (`shelfMasteryTier`), `gameSceneView.ts` (`completeGame`), `insightsSummary.ts` (`masteryWordsForWins`) | `src/__tests__/game/masteryTiers.test.ts` (thresholds + boundaries + multi-jump + decrease) | Met |
| FR-2 | Shelf renders per-tier textless treatment for all games, existing textures only | `src/game/hub/stickerShelf.ts` — `MASTERY_TIER_TINTS`, `MASTERY_TIER_FRAME_COLOR`, `drawTierFrameOnGraphics`/`drawTierFrame` (gold tint + ring at tier 2, +4 dots at tier 3; tier 0 dashed slot / tier 1 plain sticker unchanged); frames ride `grid.emptySlotGraphics` lifecycle | `hubGrid.test.ts` four-tier test (tints, ring radius 13, 4-vs-0 dots, 22 dashed slots, no `/tier\|wins/i` shelf text); `hubEngagement.test.ts` four-state test incl. no child-facing tier words | Met |
| FR-3 | Crossing win replays shared award overlay with new-tier treatment + existing sound; tier-1 moment and non-crossing wins unchanged | `src/scenes/gameSceneView.ts` `completeGame` — wins before/after `recordGameResult` via `getProgress`, `crossedTier`; `earnedNow` path unchanged (tier passthrough is visually inert for tier 1); `else if (crossed>=2)` replays `playSticker` + `createStickerAnimation(...,crossed)` with no `justEarned` | `gameSceneBase.test.ts` — tier-2 replay (tint, ring 142, no dots), tier-3 replay (ring + 4 dots), non-crossing silent, abandoned-session silent; e2e test 1 (4→5: wins=5, celebration gold >0.5, stickerCount stays 1, shelf gold >0.35) | Met |
| FR-4 | Parent Progress insights label each game's tier in words from the same derivation | `src/game/insightsSummary.ts` — `MASTERY_TIER_WORDS`, `masteryWordsForWins`, `InsightsSummary.masteryWords` (tier ≥1 only); `ProgressOverlay.ts` appends ` · words` to the per-game stats line | `insightsGuidance.test.ts` word boundaries + threshold-interpolation test; `ProgressOverlay.test.ts` three-tier integration; `SettingsPanel.progress.test.ts` stats-line expectation | Met |
| FR-5 | Existing profiles derive silently at launch; no migration/replay; reset clears tiers with wins | Derivation-only (`tierOf` over `getProgress().wins`); crossing only on the session-end path; `rerenderStickerShelf` redraws frames with slots | `progressLogic.test.ts` restore-jump (20 wins → tier 3, next win reports null) + reset (tier 0, decrease null); e2e test 2 (seed 20 → tier-3 shelf, centre gold <0.25, wins stay 20) | Met |
| NFR-1 | No schema change: SCHEMA_VERSION 1, StickerData/backup untouched | Diff file list confirms: no change to `src/utils/storage*.ts`, `src/types/index.ts`, or backup files | Unmodified storage/backup test suites pass inside the green full gate | Met |
| NFR-2 | No new deps/textures; validators pass | Tint + `Graphics` primitives only (comment cites the NFR constraint) | `pnpm verify`: bundle, module-size (warnings only), texture guard, PWA 16/16 all pass | Met |
| NFR-3 | No-fail stance: no pressure mechanics, nothing child-facing gains text | Child surfaces change only by tint/ring/dots; words live only in parent overlay/summary | Two suites assert no `/tier\|wins/i` text on Hub/shelf; tier words tested parent-side only | Met |
| NFR-4 | Full gate green + seeded-wins Chromium journey | `e2e/journeys/mastery-tiers.spec.ts`, `e2e/fixtures/game.ts` (`seedWinsProfile` via real v2 payload in `addInitScript`, `storedWins`, `goldSampleFraction`) | `pnpm build && playwright test e2e/journeys/mastery-tiers.spec.ts`: 2 passed; `pnpm verify` exit 0 at integrated head | Met |
| AC-1 | Boundaries 0→0, 1&4→1, 5&14→2, 15+→3 | `tierOf` | `it.each` over 0/1/4/5/14/15 plus 16/100/20/NaN/negative | Met |
| AC-2 | Four shelf states, textless, every game | `createShelfSticker` + `drawTierFrame` | `hubGrid.test.ts` + `hubEngagement.test.ts` four-state tests | Met |
| AC-3 | 4→5 triggers tier-2 celebration + sound; non-crossing silent; tier-1 unchanged | `completeGame` | `gameSceneBase.test.ts` replay/non-crossing/abandon tests + e2e test 1 | Met |
| AC-4 | Insights tier words per seeded tier | `masteryWordsForWins` | `insightsGuidance.test.ts` + `ProgressOverlay.test.ts` | Met |
| AC-5 | 20 lifetime wins → silent tier-3 shelf on first Hub load; reset → tier 0 | `shelfMasteryTier` via `tierOf` | e2e test 2 + reset/restore tests | Met |
| AC-6 | Schema/shape/backup byte-identical; validators pass | No storage/schema/backup file in the diff | Unmodified storage/backup tests pass; all `pnpm verify` validators pass | Met |
| AC-7 | Seeded-wins journey green + `pnpm verify` green | Journey spec + fixtures | 2 Chromium tests pass; `pnpm verify` exit 0 | Met |

## Findings

### Critical — none.

No secret/auth exposure, data loss, destructive migration, or PII issue. No schema change, no
new network/storage path, no child-facing text.

### Major — none.

Every acceptance criterion has direct unit evidence plus a browser round-trip; the production
crossing path (`crossedTier` around `recordGameResult` in `completeGame`) matches the
pure-logic helper's semantics (`win ? crossedTier(before, after) : null`), and the parity test
pins the helper side. Tier-1 first-completion behavior is provably unchanged
(`createStickerAnimation` ignores tiers < 2; `earnedNow` branch keeps `justEarned`).

### Minor — none.

### Nits (non-blocking, optional)

**N1 — `drawTierFrameOnGraphics` has no tier guard; correctness rests on both call sites.**
File: `src/game/hub/stickerShelf.ts` (≈ lines 302–325). The helper strokes the gold ring
unconditionally (dots only for tier 3); both callers guard with `tier >= 2` (shelf path in
`createShelfSticker`, celebration path in `createStickerAnimation`). A future caller passing
tier 0/1 would draw a ring it did not ask for. Unreachable today, and the shared geometry is
deliberate so shelf and celebration match.
Fix (optional): early-return for `tier < 2`, or document the `tier >= 2` precondition in the JSDoc.
Requirement: FR-2. Test gap: none required; optionally assert a tier-1 call strokes nothing.
Note (post-review working tree): an uncommitted change in this worktree adds the `if (tier < 2)
return;` guard plus a comment — N1 is resolved there once committed; it sits outside the
`718ff2c4..ab1ed17a` diff range and does not alter this verdict.

**N2 — Two crossing computations must stay in sync: `recordResultWithTierCrossing` (pure-logic)
vs `crossedTier`-around-`recordGameResult` (production scene path).**
Files: `src/game/progressLogic.ts` (≈ lines 113–124); `src/scenes/gameSceneView.ts`
(`completeGame`, ≈ line 277). Production never calls the wrapper (it must go through the
storage writer), so drift is possible if one path's semantics change. Identical today, and the
parity test (`records exactly what recordResult records`) covers the logic side.
Fix (optional): note in `progressLogic.ts` why the scene path stays separate (storage vs
pure-map recording).
Requirement: FR-1/FR-3. Test gap: none required.
Note (post-review working tree): an uncommitted comment-only change in this worktree documents
exactly why the scene path stays separate — N2 is resolved there once committed; it sits outside
the `718ff2c4..ab1ed17a` diff range and does not alter this verdict.

## Test adequacy

- Boundaries (AC-1) exceed the criterion: `it.each` over all six spec points plus 16/100 (stay
  tier 3), 20 (retroactive), and NaN/negative (tier 0).
- Crossing matrix covers each threshold, within-tier nulls, multi-jump highest-only
  (`crossedTier(0,15)=3`, matching the spec's impossible-in-play edge), decrease-null,
  abandon-null, and restore-silent — every spec edge case.
- Shelf: four states asserted on tints/geometry rather than snapshots, plus a
  rerender-destroys-frames lifecycle test and a wins-without-sticker derivation test that proves
  FR-5's restored-backup case at the shelf layer.
- Celebration: tier-2 vs tier-3 treatments distinguished (ring-only vs ring+4 dots), `justEarned`
  burst excluded on replay, non-crossing and abandoned sessions proven silent. Load/restore paths
  never call `crossedTier`, so no celebration-on-load regression is possible through these paths.
- Parent words: boundaries plus threshold-interpolation (words embed `MASTERY_TIER_THRESHOLDS`
  values, so threshold drift fails the test) plus overlay integration for all three tiers.
- Browser: two Chromium journeys through the real v2 payload (no bridge shortcut) — tier-up
  moment (wins 4→5, celebration gold >0.5, no duplicate sticker, shelf evolves) and silent tier-3
  derivation (frame + dots present, centre silent <0.25, wins unchanged). Pixel-fraction polling
  (not single pixels) is the right call for antialiased canvas; day keys are computed from the
  page clock, satisfying the no-literal-today style rule.
- Child-facing text leak explicitly asserted absent (`/tier|wins/i`) on Hub/shelf text in two
  suites. No leak found.
- Style guides: named exports, `const`, `===`, semicolons, double quotes observed in the diff;
  the one `as` cast (graphics intersection in `stickerShelf.ts`) follows the file's existing
  pattern for mock/graphics typing. No new dependencies, no new textures, no `_`-prefixed
  identifiers in new code. Docs sync (TDD/PRD mastery paragraphs, suite-count refresh) is
  behavior-accurate and required for the docs validator.

## Confirmation

- `Test-Path conductor/tracks/20261209-tiered-mastery-goals/review.md` → `True` (this file).
- `git status --porcelain` shows this file as untracked (`??`), the only worktree change by this
  review; no source file was modified.
- Full gate per `verification/integrated.md`: `pnpm verify` exit 0 at head `221176a6` (biome,
  typecheck app+e2e, 181 files / 3,772 tests, coverage thresholds, build, bundle, module-size
  warnings-only, textures, PWA 16/16, validate-docs 5/5). Mid-track validate-docs failures were
  suite-count-refresh fallout, resolved in Phase 3 — not a code issue.

## Summary

**PASS_WITH_NITS**: every FR/NFR/AC is implemented and evidenced. Two optional nits (unguarded
tier-frame helper; dual crossing paths). No blocking findings.

## Review Fix

- Round: 1 of 2
- N1 (Low): \drawTierFrameOnGraphics\ now early-returns for tier < 2 in src/game/hub/stickerShelf.ts.
- N2 (Low): documented in src/game/progressLogic.ts why the production scene path stays separate from the pure-map wrapper (storage recording vs pure-map), cross-referencing the parity tests.
- Verification: full unit suite re-run exit 0 (181 files / 3,772 tests).


## Review fixes (round 1)

- N1 fixed: \drawTierFrameOnGraphics\ early-returns for tier < 2 (\src/game/hub/stickerShelf.ts\).
- N2 fixed: \ecordResultWithTierCrossing\ JSDoc now documents why the production scene path stays separate and where parity is pinned (\src/game/progressLogic.ts\).
- Affected suites re-run by primary: hubGrid, hubEngagement, gameSceneBase, progressLogic — exit 0 (181 files / 3,772 tests full-suite run).

