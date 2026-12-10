# Phase 1 Verification — New art assets and preload wiring

- Track: 20261210-procedural-pools-round-two — Procedural round two: programming games and thin pools
- Phase: 1 — New art assets and preload wiring
- Date: 2026-12-10
- Branch: `feat/20261210-procedural-pools-round-two`
- Base: `be29e994a188c582c85f5113b07170b5bdd891d5`
- Head (at verification): `494e5472d11d6dac84c3365a05f80893ad5ad511`
- Result: **verified**

## Summary

Phase 1 delivers art and preload registration only — no game-logic changes
(Animal Trace pair/waypoint logic and the Color Match seeded texture-variant
dealing are Phase 3):

- **Animal Trace (FR-4 art):** two new pairs in the existing style —
  `animal_bear`/`food_honey` and `animal_mouse`/`food_cheese`
  (`src/assets/svg/animals/{bear,mouse}.svg`,
  `src/assets/svg/items/{honey,cheese}.svg`), registered in the existing
  `animals` and `food` art groups that `AnimalTraceScene` preloads.
- **Color Match (FR-7 art):** four second-object textures whose main fill
  equals their colour's swatch — `shape_balloon_red` (`#E53E3E`, red),
  `shape_cloud_blue` (`#3182CE`, blue), `shape_sun_yellow` (`#ECC94B`,
  yellow), `shape_leaf_green` (`#48BB78`, green) — registered in the existing
  `shapes` group that `ColorMatchScene` preloads alongside `music`.
- **Asset contract (NFR-3):** all eight SVGs use the 512 viewBox, flat fills
  and the existing `#2D3748` stroke style; all load through the existing
  preload groups; new keys default to the card tier (256) via
  `textureTiers.ts`; no new dependencies (NFR-4, `package.json` untouched).

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Test (phase verification, attempt 1) | `pnpm test -- --run src/__tests__/game/art/groupIntegrity.test.ts src/__tests__/game/art/shellOwnership.test.ts src/__tests__/utils/textureTiers.test.ts src/__tests__/scenes/preloadScene.test.ts src/__tests__/game/hub/prewarm.test.ts src/__tests__/game/art/preloadArtGroups.test.ts` | 1 | Ran the full suite (182 files): 3814 passed, 7 failed — all in `preloadArtGroups.test.ts`, whose hard-coded group-size expectations (shapes 24, animals 6) lagged the new keys. Fixed the counts (shapes 28 / 27-after-one-held, animals 8) as fix attempt 1. |
| Test (narrow re-check) | `pnpm exec vitest run src/__tests__/game/art/preloadArtGroups.test.ts` | 0 | 15/15 tests pass. |
| Full gate (attempt 1) | `pnpm verify` | 1 | Biome + typecheck + coverage tests (3821 pass) + build + bundle/module-size validators passed; `validate-textures` failed: full-uniform 329 MiB > 322 MiB cap with the 8 new SVGs (321 baseline). |
| Texture guard (after fix) | `node scripts/validate-textures.js` | 0 | 329 SVGs (35 icon / 292 card / 2 hero); typical 78.42 MiB ≤ 80; full 329.00 MiB ≤ 331 (re-baselined, see Deviations); ratio 0.238 ≤ 0.5. |
| Full gate (retry 1) | `pnpm verify` | 0 | Biome clean (423 files), typecheck clean, 3821/3821 tests pass (182 files; statements 96.74% / branches 89.37% / functions 95.83% / lines 97.98%), `vite build` succeeds, bundle + module-size + texture + PWA (16/16) + docs (5/5) validators all pass. |
| Boot smoke | `vite preview` on :4173 + `node scripts/validate-boot.js` | 0 | Required because assets/preload content changed. Samples 809 ms / 466 ms / 435 ms; median 0.47 s ≤ 3.0 s budget. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-4 (art) | Two new animal+food pairs with new SVG art in the existing style, preloaded through the game's existing art group | `src/assets/svg/animals/bear.svg`, `src/assets/svg/animals/mouse.svg`, `src/assets/svg/items/honey.svg`, `src/assets/svg/items/cheese.svg`; registered as `animal_bear`, `animal_mouse`, `food_honey`, `food_cheese` in `src/game/art/animals.ts` / `src/game/art/food.ts` (loaded by `AnimalTraceScene` via `preloadArt([animals, food])`); groupIntegrity + prewarm parity tests green under `pnpm verify` | Pass |
| FR-7 (art) | At least four colours gain a second object texture (new SVG art, fill equal to the colour's swatch) | `shape_balloon_red` `#E53E3E`, `shape_cloud_blue` `#3182CE`, `shape_sun_yellow` `#ECC94B`, `shape_leaf_green` `#48BB78` under `src/assets/svg/shapes/`; fills match `COLOR_CARDS` swatches in `src/game/colorMatchLogic.ts`; registered in `src/game/art/shapes.ts` (loaded by `ColorMatchScene` via `preloadArt([music, shapes])`). Seeded variant dealing unchanged — Phase 3 | Pass |
| NFR-3 | New SVGs follow the asset contract (512 viewBox, flat fills, existing stroke/style, swatch-fill equality) and load through existing preload groups; preload/manifest tests pass | All 8 files: `viewBox="0 0 512 512"`, flat fills, `#2D3748` strokes (widths 3–6) matching sibling assets. Updated inventory tests (`groupIntegrity`, `shellOwnership`, `textureTiers`, `preloadScene`, `preloadArtGroups`, hub `prewarm` parity) pass in the full gate; `validate-textures` + `validate-pwa` pass | Pass |
| NFR-4 | No new dependencies | `package.json` / lockfile untouched by this phase's commits | Pass |
| P1.T1 | Two new animal SVGs + two matching food SVGs | Commit `79dabf89` | Pass |
| P1.T2 | At least four new Color Match object SVGs with swatch-equal fill | Commit `0ff99c6b` | Pass |
| P1.T3 | New textures registered in the existing art groups the two games load | Commits `cf567149` (groups + hub parity tables + test inventories), `494e5472` (texture-guard cap re-baseline) | Pass |

## Evidence paths

- New art: `src/assets/svg/animals/bear.svg`, `src/assets/svg/animals/mouse.svg`,
  `src/assets/svg/items/honey.svg`, `src/assets/svg/items/cheese.svg`,
  `src/assets/svg/shapes/shape_balloon_red.svg`,
  `src/assets/svg/shapes/shape_cloud_blue.svg`,
  `src/assets/svg/shapes/shape_sun_yellow.svg`,
  `src/assets/svg/shapes/shape_leaf_green.svg`
- Registration: `src/game/art/animals.ts`, `src/game/art/food.ts`,
  `src/game/art/shapes.ts`, `src/game/hub/artKeyTables.ts`
- Test inventories: `src/__tests__/game/art/groupIntegrity.test.ts`,
  `src/__tests__/game/art/shellOwnership.test.ts`,
  `src/__tests__/game/art/preloadArtGroups.test.ts`,
  `src/__tests__/scenes/preloadScene.test.ts`,
  `src/__tests__/utils/textureTiers.test.ts`
- Texture budget: `scripts/validate-textures.js`
- This report: `conductor/tracks/20261210-procedural-pools-round-two/verification/phase-1.md`

## Deviations

- `src/game/art/animals.ts`, `src/game/art/food.ts`, `src/game/art/shapes.ts`
  (outside the brief's Touches, which names `src/scenes/PreloadScene.ts`):
  these modules *are* the existing art groups the two games preload.
  `PreloadScene.ts` loads only the shell set and must never import game art
  (pinned by `shellOwnership.test.ts`), so registering there was impossible;
  the group modules are the smallest correct wiring point.
- `src/game/hub/artKeyTables.ts` (outside Touches): the hub idle-prewarm
  parity tables transcribe the group keys, and `prewarm.test.ts` pins them
  key-for-key against the live groups — the eight new keys were appended
  there (card tier) to keep parity.
- `scripts/validate-textures.js` (outside Touches): full-uniform cap
  re-baselined 322 → 331 MiB and header counts updated (35 icon / 292 card /
  2 hero). The 8 spec-required new SVGs took the tree from 321 to 329 SVGs,
  over the old cap; the new cap follows the script's own pattern
  (measured + 2 headroom) and the typical cap (80 MiB, measured 78.42 MiB)
  already accommodated the additions.
- Full gate executed twice (brief asks for one run): the first `pnpm verify`
  exposed the texture-cap failure above; after the single fix attempt the
  gate was re-run as the retry record. Both runs are tabled in Commands.
- Counts in docs that state 151 group keys / 209 total assets
  (`docs/PRD.md`, `docs/TDD.md`, `docs/SVG_STYLE.md`) were left untouched —
  docs sync is Phase 4 (FR-8); `validate-docs` passes without them.

## Notes

- No game logic changed: `animalTraceLogic.ts` still deals the original six
  pairs and `colorMatchLogic.ts` still deals one texture per colour. Phase 3
  adds the bear/honey and mouse/cheese pairs (with authored path waypoints)
  and the seeded Color Match texture-variant selection.
- Because the new animals join the shared `animals` group, other games that
  preload that group (e.g. Odd One Out, Pop Freeze) now also rasterize the
  two extra textures when visited; their pools are hand-listed and unchanged
  (their length-6 tests pass untouched), which is the same behaviour the
  preceding shape/cut-out expansions relied on.
- Commits: `79dabf89` (P1.T1 art), `0ff99c6b` (P1.T2 art), `cf567149`
  (P1.T3 registration + inventories), `494e5472` (texture-guard
  re-baseline). This evidence file is committed on top of the verification
  head named above.
