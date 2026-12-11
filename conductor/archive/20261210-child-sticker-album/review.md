# Review: Give the child a sticker album on the Hub

- **Track:** `20261210-child-sticker-album`
- **Type:** `feature`
- **Branch:** `feat/20261210-child-sticker-album`
- **Range:** `a5c36ae4977bcb9df0119b0ba3411224be596274..94b771257e2613ce4bfe92933200bc840d1cda5f` (review fixes in `17d99cee`)
- **Date:** `2026-12-11T11:17:07+11:00`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

All FR/NFR/AC requirements are covered with derivation, Hub, and e2e
evidence, and the full `pnpm verify` gate is green. The review found three
Low-severity nits in lines this track introduces (a redundant tile sizing
call and two stale comments); all three were fixed in `17d99cee` under the
trivial-fix fast path and re-verified (130 affected tests, typecheck, lint).
No Critical/High/Medium findings. The declared deviations (navigation test
replacement, `restartPrewarm` removal, Hub-owned Back control, the Phase 3
`hubAlbum`/`ribbonRow` extraction and journey-proven fixes, companion test
and doc updates) were judged justified consequences of in-scope work, not
scope creep. The stale ProfileChip comments left in untouched files were
correctly left alone per the surgical-change rule.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify` (187 files / 3,960 tests) | pass | `conductor/tracks/20261210-child-sticker-album/verification/integrated.md` |
| coverage | `pnpm verify` (96.52/88.83/95.75/97.9 vs gates 90/85/88/95) | pass | `verification/integrated.md` |
| lint | `pnpm check` (biome 434 files) | pass | `verification/integrated.md`; re-run after fixes |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md`; re-run after fixes |
| build | `pnpm verify` (shell bundle 191.7 kB ≤ 200 kB, module-size pass) | pass | `verification/integrated.md` |
| e2e | `pnpm playwright test e2e/journeys/hub-child-sticker-album.spec.ts` | pass | `verification/integrated.md` |
| docs | `node scripts/validate-docs.js` (5/5) | pass | `verification/integrated.md` |

Freshness: integrated results reused; the only code change after integrated
verification is the trivial review-fix commit `17d99cee`, re-verified with
the four affected suites (130 tests), `pnpm typecheck`, and `pnpm check`.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1.1 | `src/__tests__/scenes/hubScene.test.ts`, `src/__tests__/scenes/navigation.test.ts`, journey | covered |
| FR-2 | P1.T1.1, P1.T2.1 | `src/__tests__/game/childStickerAlbum.test.ts`, `src/__tests__/components/childStickerAlbum.test.ts`, journey | covered |
| FR-3 | P1.T1.1, P1.T2.1 | `src/__tests__/game/childStickerAlbum.test.ts` (boundaries 0/1/4/5/14/15), component tests, journey | covered |
| FR-4 | P2.T2.2 | `hubScene.test.ts`, component pop/wiggle tests, journey | covered |
| FR-5 | P2.T2.1 | `hubScene.test.ts`, `navigation.test.ts`, journey | covered |
| FR-6 | P2.T2.2 | `src/__tests__/components/settings/stickerAlbum.test.ts`, `src/__tests__/game/hub/stickerShelf.test.ts` | covered |
| NFR-1 | P1.T1.1 | derivation purity test | covered |
| NFR-2 | P1.T2.1 | component tint/alpha tests; `pnpm verify` bundle budget | covered |
| NFR-3 | P1.T2.1 | reduced-motion component tests; `playPop` delegation mock | covered |
| NFR-4 | P1.T2.1, P2.T2.1 | teardown/hide tests | covered |
| AC-1 | P1.T1–T2 | phase-1 gate 24/24 | covered |
| AC-2 | P2.T1–T2 | phase-2 gate (hubScene + navigation suites) | covered |
| AC-3 | P3.T1.1 | `e2e/journeys/hub-child-sticker-album.spec.ts` 1 passed | covered |
| AC-4 | P2.T2.2 | stickerAlbum + stickerShelf suites green | covered |
| AC-5 | P3.T2.1, P3.T3.1 | `pnpm verify` exit 0; `validate-docs.js` 5/5 | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- <none>

### Low

- **F1 — Redundant tile sizing call** (fixed in `17d99cee`)
  - **File:** `src/game/hub/hubAlbum.ts:84-87`
  - **What:** `createTile` chained `.setDisplaySize(72,72)` then immediately `.setScale(displayScale(...))`, the second overwriting the first.
  - **Why:** Dead work on every tile create/refresh; invites future edits to the wrong call.
  - **Fix:** Removed the `setDisplaySize` link; kept the tier-derived `setScale`.
  - **Requirement:** none (hygiene)
  - **Test gap:** none

- **F2 — Stale ProfileChip reference in a new comment** (fixed in `17d99cee`)
  - **File:** `src/components/ChildStickerAlbum.ts:186`
  - **What:** The pressed-guard comment cited "(the ProfileChip guard)" although this track deletes ProfileChip.
  - **Why:** Stale reference sends future readers to a deleted component.
  - **Fix:** Reworded to "(the album-tile guard)".
  - **Requirement:** none
  - **Test gap:** none

- **F3 — Inaccurate emblem comment** (fixed in `17d99cee`)
  - **File:** `src/game/hub/hubAlbum.ts:61`
  - **What:** Comment promised "the newest earned sticker" but `albumTileTextureKey` returns the first earned slot in registry order (matching TDD §5.6 "first earned sticker"); no recency ordering exists.
  - **Why:** Comment contradicts code and TDD; the emblem rule is otherwise unspecified in the spec.
  - **Fix:** Comment now reads "the first earned slot's sticker, else the first slot's".
  - **Requirement:** FR-1 (emblem unspecified; behaviour accepted)
  - **Test gap:** none

## Overrides

- <none>

## Plan compliance

Every planned phase and task (P1.T1.1–T2.1, P2.T1.1–T2.2, P3.T1.1–T3.1) is
implemented and verified; no task is marked complete without evidence. The
diff stays within the union of the phases' `Touches` except the declared
deviations recorded in `verification/phase-2.md` and
`verification/integrated.md`, each judged justified: the navigation-test
replacement and `restartPrewarm` removal are forced by the in-scope
ProfileChip deletion; the Hub-owned Back control matches the spec (the
games' shared back carries a ParentLock hold-to-exit); the Phase 3
`hubAlbum.ts`/`ribbonRow.ts` extraction and the three journey-proven fixes
(Back press-guard, shutdown hide-instead-of-destroy, frame-space tile hit
area) were required by the journey and the 600-line module-size guard;
companion helper/test updates and `perf-baseline.md` counts are mechanical
consequences of the tile's sticker texture and the deleted chip.

## Out of scope

- Stale ProfileChip mentions in comments of untouched files
  (`ArtLoadingCue.ts`, `GameLoadCue.ts`, `PreloadScene.ts`,
  `shellOwnership.test.ts`, `groupLayout.test.ts`, `preloadScene.test.ts`):
  pre-existing comments outside this diff; correctly left alone.
- Settings-path profile-switch staleness: pre-existing, unchanged by this
  track.

## Debt

- <none>

## Doc sync

`updated` — living docs were synced in P3.T2 (`docs/PRD.md`, `docs/TDD.md`,
`conductor/product.md`, `README.md`, `docs/perf-baseline.md` counts). The
review fixes (`17d99cee`) are comment/dead-call only; no living-doc change
was needed.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 3 | 3 |
