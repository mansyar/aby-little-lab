# Phase 3 — Integrated verification (child sticker album)

- Track: `20261210-child-sticker-album` — Give the child a sticker album on the Hub
- Phase: 3 — Journeys and docs sync (covers AC-3, AC-5)
- Date: 2026-12-11
- Branch: `feat/20261210-child-sticker-album`
- Base: `f344e79e0f09cb0e08e521470af3497803f89186`
- Head: `f229fde0` (docs) on `4a9a726a` (feat: journey + Hub album fixes; phase commits squashed by the primary)
- Result: **verified**

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-3 | E2E journey with earned-sticker fixture: open album from top-left tile, assert colour/stars vs silhouettes at mixed tiers, earned tap launches its game, Back returns | `e2e/journeys/hub-child-sticker-album.spec.ts` passing in Chromium (command table below) | Verified |
| AC-5 | Living docs describe the child album and the chip's removal; full gates green | `docs/PRD.md`, `docs/TDD.md`, `conductor/product.md`, `README.md` synced; `pnpm verify` + `validate-docs.js` green (below) | Verified |

## What was verified

AC-3 (end-to-end journey): new `e2e/journeys/hub-child-sticker-album.spec.ts` seeds a
profile with three earned stickers at mixed tiers (`shape-sorter` 1 win / tier 1,
`animal-trace` 5 wins / tier 2, `pop-freeze` 15 wins / tier 3; all other games
unearned), then drives the real Hub in Chromium:

1. Taps the top-left album tile and asserts all 25 slots: earned slots show
   saturated colour pixels and gold tier stars (counts rising tier 1 < 2 < 3),
   every unearned slot is a muted silhouette with no stars (pixel assertions over
   one screenshot per check — the album has no e2e-bridge surface, so the
   screenshot is the observable contract, per the `mastery-tiers` precedent).
2. Taps a silhouette: stays in the album (no launch).
3. Taps the earned `pop-freeze` sticker: album closes and the PopFreeze scene
   loads through the existing Hub navigation.
4. Returns to the Hub, reopens the album, taps Back: Hub board restored with all
   25 tiles.

AC-5 (doc sync): living docs updated to the album behaviour and the retired
ProfileChip — `docs/PRD.md` (Hub paragraph + group-chip sentence), `docs/TDD.md`
(TOC anchor, structure tree, §5.6 rewritten as ChildStickerAlbum, group-layout
tile clearance), `conductor/product.md` (Sticker Collection bullet), `README.md`
(components line, Hub paragraph, §5.6 anchor link). Suite-count lines in the
living docs refreshed to the derived truth (187 files / 3,960 tests).
Historical documents (changelog, device/release checklists) intentionally
untouched.

## Commands and results (all run synchronously in the foreground)

| Layer | Command | Exit | Summary |
|---|---|---|---|
| E2E journey | `pnpm playwright test e2e/journeys/hub-child-sticker-album.spec.ts` | 0 | 1 passed (52.7s; re-run after extraction: 47.9s test, 52.7s total) |
| Lint | `pnpm check` (in verify) | 0 | Biome: 434 files clean |
| Typecheck | `pnpm typecheck` (in verify) | 0 | `tsc --noEmit` app + e2e projects clean |
| Tests/coverage | `pnpm test:coverage` (in verify) | 0 | 187 files / 3,960 tests passed; statements 96.53 %, branches 88.86 %, functions 95.75 %, lines 97.9 % (gates 90/85/88/95) |
| Build | `pnpm build` (in verify) | 0 | 523 modules; PWA precache 72 entries |
| Bundle budget | `validate-bundle.js` (in verify) | 0 | Shell entry 191.7 kB ≤ 200 kB |
| Module size | `validate-module-size.js` (in verify) | 0 | HubScene 563 lines (warn >400 only); 9 warnings, 0 failures |
| Textures | `validate-textures.js` (in verify) | 0 | Tiered 78.67 MiB ≤ 80 MiB; ratio 0.238 |
| PWA | `validate-pwa.js` (in verify) | 0 | 16 passed, 0 failed |
| Docs | `node scripts/validate-docs.js` | 0 | 5 passed, 0 failed (also inside `pnpm verify`) |
| Full gate | `pnpm verify` | 0 | All sub-gates above green in one foreground run |

Note: the long-standing local full-suite timeouts (idle-prewarm / all-scenes
boot tests) did **not** occur in the final `pnpm verify` run — all 3,960 tests
passed in one pass. No gates were weakened at any point.

## Bugs found by the journey and fixed in this phase

1. **Album Back released-to-close** — the album-opening tap's release fired
   `pointerup` on the just-created Back control and closed the album instantly.
   Back now has the same press-started-on-it guard as the tile and stickers.
2. **Album could never reopen after a game visit** — shutdown called
   `album.destroy()` on an album owned by the long-lived Hub scene instance;
   `show()` early-returns once destroyed. Shutdown now hides the album.
3. **Album tile dead centre after art load** — its 96×96 hit area was written in
   texture-frame space, so at the 256 px sticker tier the live target was a
   27×27 px corner box and the tile centre missed. The hit area is now computed
   from the key's raster tier (`albumTileHitArea`), keeping a true 96 px target.
4. **Companion unit tests broken by the Phase 2 tile** (surfaced by `pnpm verify`):
   shelf-image counts now exclude the album tile in
   `sceneFlowHarness.getStickerImages` and `firstWordsIntegration`; the
   play-time unlock test switches profile via Settings storage + the panel
   change callback (the chip it tapped no longer exists); album tests drive
   pointerdown before pointerup on Back.
5. **Module-size guard** — Phase 2 pushed `HubScene.ts` to 695 lines (> 600
   fail). The album wiring was extracted verbatim to a `createHubAlbum`
   controller (`src/game/hub/hubAlbum.ts`) and the ribbon gesture to
   `wireRibbonTileGesture` (`src/game/hub/ribbonRow.ts`), following the
   existing controller pattern; HubScene now measures 563 lines. Behaviour is
   unchanged (journey re-run green after extraction).

## Evidence paths

- Journey spec: `e2e/journeys/hub-child-sticker-album.spec.ts`
- This report: `conductor/tracks/20261210-child-sticker-album/verification/integrated.md`
- Album controller: `src/game/hub/hubAlbum.ts`; ribbon gesture: `src/game/hub/ribbonRow.ts`

## Notes

- The journey took several evidence-driven iterations (toast/parent-guide
  interference in the harness, a slow screenshot transfer, then the three
  production bugs above); each failure was diagnosed from screenshots/bridge
  state before the next fix, and the final runs are green as tabled.
- No gates were weakened, no timeouts raised, and no docs edited to hide a
  failure; the final `pnpm verify` passed in a single foreground run.

## Deviations from the brief's Touches

- `src/scenes/HubScene.ts`, `src/game/hub/hubAlbum.ts` (new),
  `src/game/hub/ribbonRow.ts` — fixes 1–3 and the extraction (fix 5) above;
  required for the journey and the verify gate, behaviour-preserving.
- `src/__tests__/helpers/sceneFlowHarness.ts`,
  `src/__tests__/scenes/firstWordsIntegration.test.ts`,
  `src/__tests__/scenes/hubPlayTime.test.ts`,
  `src/__tests__/scenes/hubScene.test.ts`,
  `src/__tests__/scenes/navigation.test.ts` — companion test updates for
  fixes 1, 4 and the extraction (field rename).
- `docs/perf-baseline.md` — suite-count strings refreshed to the derived
  truth (187 / 3,960) so `validate-docs.js` passes; mechanical numbers only.

## Primary verification

- Date: 2026-12-11. Verifier: primary agent.
- `phase_guard.py --track 20261210-child-sticker-album --phase 3 --phase-base f344e79e... --reported-commits a423f757,08764ae1,8f1c99a0,2ef4a815,06f7482f`: `ok: false` with two blockers, both artifacts of the brief (evidence is `integrated.md` by design, not `phase-3.md`; `conductor/product.md` is a declared Phase 3 Touches doc-sync file, and this evidence file is the brief's instructed path). `can_squash: true`, no secret violations. Outside-Touches src/test changes are the declared deviations above (three journey-proven production bugs + module-size extraction + companion test updates), accepted as necessary: without them the journey fails and `pnpm verify` fails the 600-line module guard Phase 2 breached.
- Primary independently reran: `pnpm playwright test e2e/journeys/hub-child-sticker-album.spec.ts` — 1 passed (38.7s). `node scripts/validate-docs.js` — 5 passed, 0 failed. `pnpm verify` — exit 0: biome 434 files clean, typecheck clean, 187 files / 3,960 tests passed, coverage statements 96.52 / branches 88.83 / functions 95.75 / lines 97.9 (gates 90/85/88/95), build 523 modules, shell bundle 191.7 kB ≤ 200 kB, module-size pass (HubScene 563 warn-only), textures/PWA/docs all pass. No local timeouts occurred in the primary's verify run.
- Squash: guard allowed; the five phase commits became `4a9a726a` (feat: journey + Hub fixes) and `f229fde0` (docs sync) on base `f344e79e`; this evidence file is committed by the primary's state commit.
- Verdict: Phase 3 accepted as verified. All phases verified; proceeding to review.
