# Phase 1 Verification — Constrain filtered-board placement below the chip band

- Track: 20261211-thinking-hub-overlap-fix — Fix the Thinking hub board overlapping the theme chips
- Phase: 1 — Constrain filtered-board placement below the chip band
- Date: 2026-12-11
- Branch: fix/20261211-thinking-hub-overlap-fix
- Base commit: d34eef8643061e9e2eff28c1452340a8d5ccd5c2
- Head commit: 9143c5d8260ed0456ba6036dc1a162763455d6dc (this evidence file is committed separately on top)
- Result: verified — the phase verification (inner test loop) passes; the full `pnpm verify` gate fails only on stale documented test-suite counters in primary-owned product docs (outside Touches; see Notes)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| unit (red, pre-fix) | `pnpm test -- --run src/__tests__/game/hub/groupLayout.test.ts` | 1 | New case `keeps every real group size wholly below the chip band and inside the canvas` failed on the pre-fix code: `AssertionError: expected 70 to be greater than or equal to 108` (9-tile top edge centred at y=70, inside the chip band whose bottom is 108) — 1 failed / 3,960 passed across 187 files; confirms the regression guard bites before P1.T2 |
| unit (green, post-fix) | `pnpm test -- --run src/__tests__/game/hub/groupLayout.test.ts` | 0 | 187 files / 3,961 tests passed, including the new real-group-size sweep and all pre-existing exact-centre (counts 1–6) and ≤620 mascot-band expectations |
| full gate | `pnpm verify` | 1 | Biome (434 files), typecheck (app + e2e), coverage (187 files / 3,961 tests), production build, bundle, module-size (10 pre-existing warnings, incl. `gridBuilder.ts` at 401 lines), texture, and PWA (16/16) validators all pass; `validate-docs` fails only on stale suite counters (`3,960 tests` documented vs `3,961` derived) in primary-owned docs — see Notes |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Thinking (9 tiles): topmost tile top edge ≥ y=108 after the fix; the regression test demonstrates y=70 (failure) on pre-fix code | Pre-fix red run above (`expected 70 to be greater than or equal to 108`); post-fix `startY = max(108, (768 − 628) / 2) = 108`, so the 9-tile board spans y=108–736, wholly below the chip band and inside the canvas | verified |
| AC-2 | For all real group sizes (2, 4, 5, 9) and the 1..6 sweep: every tile top ≥108 and bottom ≤768 (canvas height) | New sweep in `groupLayout.test.ts` derives real counts from `HUB_SELECTIONS` / `visibleTileIndexes` (filtering `ALL_GROUP_ID`; pins `expect(realCounts).toContain(9)`) unioned with 1..6, asserting tile top ≥ `CHIP_ROW_CENTER_Y + CHIP_HEIGHT / 2` and tile bottom ≤ canvas height for every tile; green in the post-fix run | verified |
| AC-3 | Exact tile centres for counts 1–6 match the pre-change expected values in `groupLayout.test.ts` (unchanged) | Existing exact-centre expectations and the ≤620 mascot-band bound are untouched and pass; counts 1–6 are unaffected because their centred `startY` (≥178) already exceeds the chip-band bottom (108), so the clamp never engages for them | verified |
| AC-4 | Sticker-shelf positions for a filtered selection equal board positions (shared geometry), with existing hub/shelf tests passing | The clamp lives in the shared `groupTilePosition`, which the sticker shelf also uses; `gridShelf.ts` needed no change, and the full suite (including hub/shelf tests) passes | verified |
| AC-5 | `pnpm verify` passes (static, unit, coverage, build-artifact, documents, smoke layers as required) and phase evidence is recorded | All `pnpm verify` layers pass except the `validate-docs` living-counts check, which is stale only because this phase added one test (+1) and the counters live in primary-owned product docs outside Touches; this evidence file records the phase | verified (documents counters pending primary sync — see Notes) |

## Evidence paths

- `conductor/tracks/20261211-thinking-hub-overlap-fix/verification/phase-1.md` (this file)
- `src/__tests__/game/hub/groupLayout.test.ts` — real-group-size chip-band sweep (commit `ea57f553f27cc28b605bea7d11d7b0546522ee2b`)
- `src/game/hub/groupLayout.ts` — `startY` clamped to the chip-band bottom in `groupTilePosition`; doc comment updated (commit `9143c5d8260ed0456ba6036dc1a162763455d6dc`)
- `src/game/hub/gridBuilder.ts` — stale "at most six tiles" comment replaced with the real constraint (placed below the chip band; no paging at current group sizes) in the same fix commit

## Deviations

None. Only the three `Touches` files were modified; no `gridShelf.ts` change was needed because the sticker shelf inherits the fix through the shared `groupTilePosition`.

## Notes

- Root cause: the 9-tile Thinking board (3 rows × 196px + 2 × 20px spacing = 628px) was centred on the 768px canvas at `startY = 70`, overlapping the chip band (bottom y=108) by 38px. The fix derives the band bottom from `CHIP_ROW_CENTER_Y + CHIP_HEIGHT / 2` (no magic 108) and takes `max(bandBottom, centredStartY)`, so only boards tall enough to intrude into the band move — counts 1–6 keep byte-identical layouts.
- `pnpm verify` failure is documentation-only: `validate-docs` reports found `3,960 tests` vs derived `3,961 tests` at `README.md:55`, `docs/TDD.md:1406`, `docs/TDD.md:1412`, and `docs/perf-baseline.md:3,643,982,1015,1076` (8 claims). This phase added exactly one test. Product docs are primary-owned and outside this phase's Touches, so the counters were not edited here; the primary should sync `3,960 tests` → `3,961 tests` in those files and re-run `pnpm verify`.
- Pre-existing build warning (Phaser chunk > 500 kB) and module-size warnings are unchanged by this phase.

## Primary verification

Independent primary-agent checks on head `792186d8` (pre-squash), 2026-12-11:

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| guard | `python scripts/phase_guard.py --track 20261211-thinking-hub-overlap-fix --phase 1 --reported-commits ea57f553,9143c5d8,792186d8` | 0 | `ok: true`, working tree clean, no state/secret/outside-Touches violations, `can_squash: true` |
| unit | `pnpm test -- --run src/__tests__/game/hub/groupLayout.test.ts` | 0 | 187 files / 3,961 tests passed (primary re-run) |
| static | `pnpm check` | 0 | Biome checked 434 files, no fixes |
| types | `pnpm typecheck` | 0 | app + e2e `tsc --noEmit` clean |
| full gate | `pnpm verify` (subagent run) | 1 | All layers pass except `validate-docs` living test counters (3,960 documented vs 3,961 derived) — primary-owned docs; synced by primary in doc-sync and re-verified green under integrated verification |

Result: phase accepted; the sole `pnpm verify` failure is the mechanical living-counter sync owned by the primary (Section 6), not a code defect.
