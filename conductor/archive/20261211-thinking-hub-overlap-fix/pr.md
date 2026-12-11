## Summary

Fix the Thinking hub board overlapping the theme chips: the filtered 9-tile board was centred in the full canvas (top y=70), underneath the chip band (bottom y=108). `groupTilePosition` now clamps `startY` to at least the chip-band bottom — derived from the chip constants, not a magic number — so every filtered board sits wholly below the chips while counts 1–6 keep their exact centred positions.

## Track

- **ID:** `20261211-thinking-hub-overlap-fix`
- **Type:** `bug`
- **Spec:** [`conductor/archive/20261211-thinking-hub-overlap-fix/spec.md`](conductor/archive/20261211-thinking-hub-overlap-fix/spec.md)
- **Plan:** [`conductor/archive/20261211-thinking-hub-overlap-fix/plan.md`](conductor/archive/20261211-thinking-hub-overlap-fix/plan.md)
- **Review:** [`conductor/archive/20261211-thinking-hub-overlap-fix/review.md`](conductor/archive/20261211-thinking-hub-overlap-fix/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Constrain filtered-board placement below the chip band | No filtered board overlaps the chip band; counts 1–6 unchanged | verified | `1731a7a5` | Registry-derived regression sweep added first (red at top y=70); living test counters synced 3,960 → 3,961 after the new test |

## Requirements

- [x] `FR-1` — Every filtered board (counts 2, 4, 5, 9 today) sits wholly below the chip band (test: `src/__tests__/game/hub/groupLayout.test.ts`)
- [x] `FR-2` — Placement fixed in shared `groupTilePosition`; sticker shelf inherits it (`src/game/hub/gridShelf.ts` untouched)
- [x] `FR-3` — Counts 1–6 positions unchanged exactly (centred `startY` ≥ 178 already clears the band)
- [x] `FR-4` — Regression coverage derives real group sizes from the registry and sweeps 1..6; failed pre-fix at top y=70
- [x] `FR-5` — `pnpm verify` passes
- [x] `AC-1` — Thinking board (9 tiles) top ≥ 108 and bottom ≤ canvas height
- [x] `AC-2` — All real filtered sizes covered by the bounds sweep, not just 9
- [x] `AC-3` — Counts 1–6 pixel-identical (existing exact-centre assertions retained)
- [x] `AC-4` — Sticker shelf uses the same corrected placement via the shared helper
- [x] `AC-5` — Full gate green

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit | `pnpm test -- --run src/__tests__/game/hub/groupLayout.test.ts` | pass | `conductor/archive/20261211-thinking-hub-overlap-fix/verification/phase-1.md` |
| lint | `pnpm check` | pass | same |
| types | `pnpm typecheck` | pass | same |
| full gate | `pnpm verify` | pass | `conductor/archive/20261211-thinking-hub-overlap-fix/verification/integrated.md` (187 files / 3,961 tests, coverage 96.53%) |

## Media

Captured locally (not committed): `.conductor/media/20261211-thinking-hub-overlap-fix/thinking-board-below-chips.png` — the Thinking filter selected on the Hub, all nine tiles fully below the theme chip band.

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 0 findings
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- No deviations. The only out-of-phase change is the mechanical living-docs counter sync (3,960 → 3,961 tests) after `pnpm verify` flagged it.
- Known limit, explicitly out of scope per spec: a future group of more than 9 tiles (4 rows, 844px) cannot fit the 660px below the chip band at the current tile size; the registry-derived test will flag it when a group grows.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration, feature-flag, or data rollback notes — a pure layout-geometry correction.
