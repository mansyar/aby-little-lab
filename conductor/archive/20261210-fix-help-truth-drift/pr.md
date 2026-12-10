## Summary

The parent Help "Progress & adaptive difficulty" topic claimed "22 of 24 games adapt" and omitted the mastery tiers, and `conductor/product.md` still described a 24-game suite. The Help copy now derives both numbers from the live sources — adaptive/total counts from `GAME_REGISTRY` minus the declared fixed-design set (23 of 25 today) and tier wording from the mastery constants — the pinning test computes its expectations independently (red before the fix, green after), and the stale suite facts in the living docs are corrected to the current 25-game truth.

## Track

- **ID:** `20261210-fix-help-truth-drift`
- **Type:** `bug`
- **Spec:** [`conductor/archive/20261210-fix-help-truth-drift/spec.md`](conductor/archive/20261210-fix-help-truth-drift/spec.md)
- **Plan:** [`conductor/archive/20261210-fix-help-truth-drift/plan.md`](conductor/archive/20261210-fix-help-truth-drift/plan.md)
- **Review:** [`conductor/archive/20261210-fix-help-truth-drift/review.md`](conductor/archive/20261210-fix-help-truth-drift/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Derive Help truth and correct product.md | Progress Help renders registry/constant-derived counts and tiers (red-to-green test); product.md drops the 24-game claims | verified | `95534cc8` | Post-review fix round: topic points now start below a multi-line intro (`bb57a1af`, found via the screenshot below); doc-sync standing-claim corrections (`28c9fbfc`) |

## Requirements

- [x] `FR-1` — Adaptive/total counts derived from `GAME_REGISTRY` minus the fixed-design set; no count literals (test: `src/__tests__/components/settings/helpContent.test.ts`)
- [x] `FR-2` — Tier wording derived from the mastery tier constants/phrases, asserted against the same constants independently
- [x] `FR-3` — Intro names the three-win mastery star and the 1/5/15 tiers with their phrases
- [x] `FR-4` — Rewritten test derives expectations without importing the derivation; red pre-fix (exit 1), green after (11/11)
- [x] `FR-5` — `conductor/product.md` suite/report facts corrected to 25 games; grep-clean for stale 24-game claims
- [x] `NFR-1` — Copy/docs only; no behaviour, storage, schema, dependency, or layout change beyond the corrected strings and the intro-offset fix
- [x] `AC-1` — Renders "23 of 25 games adapt to recent answers." today
- [x] `AC-2` — Tier counts/phrases track `MASTERY_TIER_THRESHOLDS`/`MASTERY_TIER_WORDS`
- [x] `AC-3` — Intro mentions the three-win star and the tiers
- [x] `AC-4` — Red/green recorded; a registry addition changes the rendered total with no Help edit
- [x] `AC-5` — No stale 24-game claims remain in product.md
- [x] `AC-6` — Full gates pass (see Verification)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit | `pnpm exec vitest run src/__tests__/components/settings/helpContent.test.ts src/__tests__/components/settings/HelpOverlay.test.ts` | pass (11/11 + 2 new layout tests) | `conductor/archive/20261210-fix-help-truth-drift/verification/phase-1.md` |
| full gate | `pnpm verify` | pass — 182 files / 3,835 tests, coverage 96.77/89.39/95.86/98 (gates 90/85/88/95), build + bundle/module/textures/PWA/docs validators pass, shell entry 188.1 kB ≤ 200 kB | `conductor/archive/20261210-fix-help-truth-drift/verification/integrated.md` |
| documents | `node scripts/validate-docs.js` | pass (5/0) | same |

## Media

![Progress & adaptive difficulty Help topic showing the derived 23 of 25 claim and 1/5/15 tiers](https://github.com/user-attachments/assets/6d326673-824f-407c-868e-15f4c7cd68ca)

Captured on the built artifact at `28c9fbfc` (after the intro-offset fix `bb57a1af`) via a temporary Playwright drive of the real Help UI; the capture also caught — and the fix resolved — an intro/bullet overlap in the first capture.

## Review

- **Verdict:** `PASS_WITH_NOTES`
- **Rounds:** 1 (+1 post-review fix round for the screenshot-found layout overlap)
- **Fixed:** 1 finding (intro/points overlap, `bb57a1af`)
- **Accepted/deferred:** 2 review notes + 2 doc-sync totals (see Deviations and Follow-ups)

## Deviations and risks

- `conductor/product.md` §3.1 heading now reads "Twenty-Five Mini-Games" while its table still lists 24 rows (no Repeat Machine row). Adding the row was out of scope for this track; recorded as a follow-up.
- The HelpOverlay layout fix and the doc-sync corrections touch files outside the phase `Touches` list (`HelpOverlay.ts`, its test, `PreloadScene.ts` comment, living docs). Each was required: the longer derived intro overlapped the first bullet, and the doc-sync pass found standing claims contradicting the shipped 25-game/23-adaptive truth. Single-line-intro layout is unchanged (unit-tested); the recaptured screenshot confirms the multi-line case.
- Living-doc suite-count figures were refreshed 3,833 → 3,835 tests where the docs validator derives truth from the suite (the two new layout tests).

## Follow-ups

- Add the missing Repeat Machine row to `conductor/product.md` §3.1's table.
- Correct the "twelve rule-narrators" arithmetic in `conductor/product.md` §3.2 (pre-existing contradiction).
- Reconcile the TDD asset-table total row (244 vs corrected row sum 321) and the `docs/SVG_STYLE.md` prose total (219 vs row sum 237).
- Add the missing Game 23–25 sections to `docs/device-testing-checklist.md`; reconcile the divergent e2e case counts across living docs (unverified here).

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations, feature flags, or data changes — copy and docs only, plus the additive HelpOverlay offset.
