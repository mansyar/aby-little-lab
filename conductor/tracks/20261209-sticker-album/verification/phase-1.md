# Phase 1 Verification — Album model & cell presentation

- Track: 20261209-sticker-album — Add a parent-facing sticker collection album in Progress
- Phase: 1 — Album model & cell presentation
- Date: 2026-12-09
- Branch: feat/20261209-sticker-album
- Base commit: 4a5fa3e0a04fd25a1605531d7c705992cc68ace2
- Head commit: 4bb68b76d30621292d08ee58e0e5a6b42e1f004a (code; this evidence commit follows it)
- Result: verified

## Summary

`src/components/settings/stickerAlbum.ts` provides the registry-driven album
view model (`buildStickerAlbum`), the single-page grid geometry
(`stickerAlbumCellPosition` and the exported `ALBUM_*` constants), and the
read-only cell/grid rendering (`drawStickerAlbum`) — earned stickers at full
color via `displayScale`, unearned stickers as dashed empty slots using the
`EMPTY_SLOT_*` constants. No overlay wiring: that is Phase 2.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Test | `pnpm test -- --run src/__tests__/components/settings/stickerAlbum.test.ts` | 0 | 166 test files / 3572 tests passed (the `test` script runs the full Vitest suite; the new album suite is included) |
| Typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` (app and e2e projects) clean |
| Lint/format | `pnpm check` | 0 | Biome check clean, 395 files |

Exact verification command run: `pnpm test -- --run src/__tests__/components/settings/stickerAlbum.test.ts && pnpm typecheck && pnpm check` (exit 0).

An earlier run failed `pnpm check` on Biome formatting/import order in the two
new files only; fixed and re-ran to green (one fix attempt).

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-2 | Album enumerates every paid game, in Hub-tile order, from the registry | `stickerAlbum.test.ts`: cells match `GAME_REGISTRY` order, labels, and `stickerKeyForGame` keys; `buildStickerAlbum` maps `GAME_REGISTRY` directly | Pass |
| FR-3 | Header shows earned count out of registered total | Tests assert `headerLabel` ("3 of 25 stickers") and the fresh-profile "0 of 25 stickers" case | Pass |
| FR-4 | Earned cell: full-color sticker, label, earned timing | Tests assert an untinted image at `displayScale(key, ALBUM_STICKER_SIZE)`, the label text, and the relative date text ("Today" / "Yesterday" / "3d ago" via `relativeLastPlayed`) | Pass |
| FR-5 | Unearned cell: dimmed dashed slot, label, no timing, touch-inert | Tests assert the dashed ring (captured `lineStyle`/`arc` calls with the `EMPTY_SLOT_*` values), no date text, and no `setInteractive` or handlers on any drawn object | Pass |
| FR-8 | Album is read-only: no award, launch, or profile change | Builder only reads the sticker record; renderer sets no interactive handlers; tests assert no object in the bucket receives input registration | Pass |
| AC-2 | Album lists every paid game in Hub-tile order with its sticker state | Covered by the FR-2/FR-5 tests above | Pass |
| AC-3 | Earned stickers show at full color | Covered by the FR-4 test (no tint, `displayScale` scaling) | Pass |
| AC-4 | Unearned games show a dimmed dashed slot | Covered by the FR-5 test | Pass |
| AC-5 | Earned cells show a relative earned date | Covered by the FR-4 test (today/yesterday/N-d-ago from a fixed injected clock) | Pass |
| AC-10 | Earned sticker with missing/invalid `earnedAt`: sticker + label, no date line, no crash/dash | Tests assert earned=true with `earnedDateLabel` null for null/empty/invalid values, and no "—" text drawn | Pass |
| NFR-1 | No new profile/schema fields; album derives from existing `StickerData` | Builder reads only `earned`/`earnedAt`; no persistence changes in this phase | Pass |
| NFR-2 | Fits the existing 480×760 panel and page geometry on one page | Tests assert all 25 cell centres are distinct, row-major, inside the panel, and above the page-indicator offset (7 columns × 4 rows) | Pass |
| NFR-5 | Tests inject a fixed clock; no wall-clock or random ordering | All date assertions use an injected `new Date(2026, 11, 9, 12, 0, 0)`; registry order is deterministic | Pass |

## Evidence paths

- `src/components/settings/stickerAlbum.ts`
- `src/__tests__/components/settings/stickerAlbum.test.ts`
- `conductor/tracks/20261209-sticker-album/verification/phase-1.md` (this file)

## Deviations

- The unearned dashed ring uses the panel outline color (`OUTLINE_COLOR` from
  `./primitives`) at `EMPTY_SLOT_ALPHA` rather than the Hub shelf's white ink:
  a white dash would be invisible on the cream panel, whereas the shelf ring
  sits on saturated tiles. Geometry, dash count, line width, and alpha are
  reused from the `EMPTY_SLOT_*` constants. Recorded here per the brief's
  "smallest necessary change" rule; it stays within the touched file.

## Notes

- Phase 2 wires `buildStickerAlbum`/`drawStickerAlbum` into
  `ProgressOverlay` as the final album page; the exported geometry constants
  (`ALBUM_HEADER_OFFSET_Y`, `ALBUM_GRID_TOP_OFFSET_Y`, pitches) are the seam.
- The grid is 7 columns × 4 rows (25 games), sized so every label wraps to at
  most two lines and all cell centres stay above the page-indicator row.
- Relative timing reuses `progressLogic.relativeLastPlayed` semantics; the
  album converts its "—" fallback (null/invalid input) to an omitted date.
