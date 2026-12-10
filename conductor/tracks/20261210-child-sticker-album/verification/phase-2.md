# Phase 2 Verification — Hub integration (album tile replaces ProfileChip)

- Track: 20261210-child-sticker-album — Give the child a sticker album on the Hub
- Phase: 2 — Hub integration (album tile replaces ProfileChip)
- Date: 2026-12-11
- Branch: feat/20261210-child-sticker-album
- Base commit: 5f448449feaac38f505dfe09272d29b666a59b64
- Head commit: 277ae794 (feat: open child sticker album from Hub tile)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| typecheck | `pnpm typecheck` | 1 → 0 | First run failed TS6133: `restartPrewarm` unused after the chip's `onSwitch` block was removed; removed the orphaned method, re-run passes (app + e2e tsconfigs). |
| tests (exact) | `pnpm vitest run src/__tests__/scenes/hubScene.test.ts src/__tests__/components/settings/stickerAlbum.test.ts src/__tests__/game/hub/stickerShelf.test.ts` | 1 → 0 | First run: 90 passed, 1 failed — shelf earned-sticker count test also counted the new album tile image (sticker texture at 68,68); test now excludes the tile. Re-run: 3 files, 91 tests passed. Parent album and shelf suites green, untouched. |
| tests (adjacent) | `pnpm vitest run src/__tests__/scenes/navigation.test.ts src/__tests__/scenes/hubSceneLoad.test.ts` | 0 | 55 tests passed. Navigation chip tests were rewritten as album tests (deviation below); hubSceneLoad untouched and still passes — its (68,68) image-tap cue test now exercises the album tile. |
| format | `pnpm exec biome check --write src/scenes/HubScene.ts src/__tests__/scenes/hubScene.test.ts src/__tests__/scenes/navigation.test.ts` | 0 | Fixed 1 file; final `pnpm typecheck` re-run exit 0. |

The brief's environment note (local vitest collection timeouts) did not occur: the exact
verification command ran to completion in the foreground on both attempts.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 | Top-left Hub spot opens the album instead of the profile chip | `hubScene.test.ts`: tile at (68,68) top-left with first-slot sticker texture, lone pointerup does not open (pressed-guard), tap opens album; `navigation.test.ts`: tile rendered top-left, opens on tap without a parental hold | Pass |
| FR-4 | Earned sticker tap launches its game via existing Hub navigation | `hubScene.test.ts`: earned tap under reduced motion → `recordGamePlay` called once with the gameId after load settles; Hub guards at-most-once per open (`albumLaunchSent`) on top of the launcher's single-flight flag | Pass |
| FR-5 | Silhouette tap does not launch | `hubScene.test.ts`: silhouette tap adds a wiggle tween, no `recordGamePlay`, album stays open | Pass |
| FR-6 | Back returns to the board; contents re-derive on every open | `hubScene.test.ts`: Back destroys album objects and leaves the board; sticker earned while closed appears earned on reopen (slots re-derived via `deriveAlbumSlots(getActiveProfile())` in `openAlbum`) | Pass |
| AC-2 | Album tile replaces the chip in the top-left spot | ProfileChip component and its test deleted (HubScene was the sole importer); Settings progress-reset callback now refreshes the tile texture (`navigation.test.ts` settings-refresh test) | Pass |
| AC-4 | Back from the album returns to the Hub board | Back control test in `hubScene.test.ts`; backdrop taps are swallowed by the album backdrop so board gestures cannot leak through (`navigation.test.ts`) | Pass |

## Evidence paths

- `src/scenes/HubScene.ts` — album tile, open/close, back control, earned-tap launch wiring
- `src/__tests__/scenes/hubScene.test.ts` — album tile/open/back/launch/silhouette tests
- `src/__tests__/scenes/navigation.test.ts` — album tile/back/backdrop/settings-refresh tests (see deviations)
- Deleted: `src/components/ProfileChip.ts`, `src/__tests__/components/ProfileChip.test.ts`

## Deviations

- `src/__tests__/scenes/navigation.test.ts` (outside Touches): its "Hub profile switcher"
  describe and settings chip-refresh test asserted the retired chip; replaced with minimal
  album equivalents (tile render/open, back close, backdrop swallow, tile texture refresh on
  settings change). Without this the suite fails on the deleted component.
- Stale ProfileChip comments remain in untouched files (`src/components/ArtLoadingCue.ts`,
  `src/components/GameLoadCue.ts`, `src/scenes/PreloadScene.ts`,
  `src/components/ChildStickerAlbum.ts`, `src/__tests__/game/art/shellOwnership.test.ts`,
  `src/__tests__/game/hub/groupLayout.test.ts`, `src/__tests__/scenes/preloadScene.test.ts`).
  Per the brief these are out of Touches and were not edited.
- `restartPrewarm()` removed from HubScene: its only caller was the removed chip `onSwitch`
  block; leaving it failed typecheck (TS6133).
- Album back control is Hub-owned ("← Back" text at top-left, depth above album stars):
  `ChildStickerAlbum` ships no back button, and the games' shared back button carries a
  ParentLock hold-to-exit that must not gate a child's way back to the board.

## Notes

- Earned tap: Hub closes the album before launching so a failed-load retry cue is visible on
  the board, sets `grid.navLocked = true` like the ribbon gesture, and launches via the
  existing `launcher.activateTile` (time-up re-checked by the launcher after load).
- Album tile texture: first earned slot's sticker, else first slot's sticker — sticker
  textures are already preloaded for the Hub shelf. Tile uses the ProfileChip's pressed-guard
  (a lone pointerup, e.g. a release begun in the previous scene, never opens the album).
- `gestureBlocked` now reads the album's `isOpen()`; swipes are blocked while it is open.
- Evidence file left uncommitted for the primary's state commit, per the brief.

## Primary verification

- Date: 2026-12-11. Verifier: primary agent.
- `phase_guard.py --track 20261210-child-sticker-album --phase 2 --phase-base 5f448449... --reported-commits 277ae794`: `ok: true`, `can_squash: true` (single phase commit, no squash needed), no state/secret violations. Guard's outside-Touches list = the two deleted ProfileChip files (glob parenthetical parsing artifact; both are in Touches) plus `navigation.test.ts`, the declared deviation above, accepted as necessary because its chip assertions cannot survive the component's deletion.
- Primary reran the exact verification command twice: 89/91 passed; the two "idle art prewarm" tests (`resolves every art key...`, `queues zero art keys...`) hit Vitest test/hook timeouts (30s/10s) under local host load. Each passes in ~2s when run isolated (`pnpm vitest run src/__tests__/scenes/hubScene.test.ts -t "<name>"`), and the subagent's earlier full run was 91/91 — recorded as local machine-load flakiness (tower-noted stray node processes), not a Phase 2 regression. CI Quality Gates remain the authoritative gate. Primary also ran `navigation.test.ts` in the same batch: 38/39 passed, the 60s all-scenes boot test timing out under the same load.
- Primary static checks: `pnpm typecheck` exit 0; `pnpm check` clean (432 files).
- Diff vs base `5f448449`: only `HubScene.ts`, `hubScene.test.ts`, `navigation.test.ts` modified; `ProfileChip.ts` + its test deleted. Parent album and shelf sources untouched.
- Verdict: Phase 2 accepted as verified, with the local-timeout caveat recorded above.
