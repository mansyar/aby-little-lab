# SVG Style Spec — Aby's Little Lab

**Purpose:** Single source of truth for the visual quality bar of every asset in `src/assets/svg/`. All 220 SVGs must conform to the rules below so the library reads as one consistent set. Style system: **Storybook Flat** (see `conductor/product-guidelines.md` §2).

**Canvas contract:** Every SVG is 512×512 viewBox, rasterized by the game at its per-use tier size - icon 160 px, card 256 px, hero 512 px (`src/utils/textureTiers.ts`) - sized for the asset's largest display context rather than at a uniform 512 px. Artwork and its outline stay inside a **512 grid with an 8px safe margin** (no path edge closer than x/y 8 or 504) so nothing clips when rasterized. **Never rename or delete files** — filenames are texture keys.

---

## 1. Core Style Rules

| Rule | Spec |
|---|---|
| **Fills** | Flat, solid colors only. **No gradients, no 3D, no shadows** (the `shadows/` set is the one exception — it IS the shadow). |
| **Outlines** | `#2D3748` at 512 base, three weights: **6px** for a hero silhouette (animal head, item body, tile icon), **4px** for secondary shapes (inner ears, muzzle patches, seams, eyes), **3px** for fine details (nostrils, whisker roots). Never below 3px — thinner lines vanish after rasterization. |
| **Palette** | Soft vibrant hues (below). Never neon, never pure RGB primaries, never muddy/dark desaturated fills. |
| **Background** | Transparent unless an asset is inherently a badge/tile (stickers, tiles), which use cream `#FFF8E7`. |
| **Silhouette-first** | Every asset must be **recognizable as a solid `#2D3748` silhouette**. If it fails this test, the composition is wrong. |
| **Color independence** | Color is never the sole differentiator (letter shapes, animal variants must differ by form too). |
| **Min element size** | No design element smaller than ~10% of canvas (≈50px @512). Tiny details disappear after rasterization. |
| **96px rule** | Every asset must be identifiable in a 96×96 render on both the white (`#FAF9F6`) and cream (`#FFF8E7`) card backgrounds. This is the acceptance test; tiles are additionally checked at 48px. |
| **Targeting** | Assets are seen by 3–5 year-olds at small sizes: tiles at ~48px, stickers as thumbnails, game pieces at ~128–200px. Composition must survive downscaling. |

## 2. Color Palette

Brand anchors (from product.md §7):
- Outline `#2D3748` · Cream bg `#FFF8E7` · Base bg `#FAF9F6` · Primary blue `#2B6CB0` · Success `#68D391` · Error `#FC8181`

Soft vibrant rotation (for letters, numerals, and variety fills):

| Name | Hex | Notes |
|---|---|---|
| Blue | `#2B6CB0` | primary; used for letters A/B/C by default |
| Coral | `#FC8181` | warm accent, toys/items |
| Orange | `#F6AD55` | sun, orange family |
| Yellow | `#D69E2E` | sunny, high contrast with outline |
| Green | `#68D391` | nature, success |
| Purple | `#9F7AEA` | playful accent |
| Teal | `#4FD1C5` | water, sky |
| Pink | `#F687B3` | sweet accent |

Pastel variants (for cutouts / secondary elements): `#FEEBC8` (cream-yellow), `#FED7D7` (blush), `#BEE3F8` (sky), `#C6F6D5` (mint), `#E9D8FD` (lavender), `#B2F5EA` (seafoam).

Asset-specific tokens (fixed, do not substitute):

| Token | Hex | Used by |
|---|---|---|
| Fur tan | `#D4A056` | `animals/cat`, `animals/dog` |
| Tabby stripe | `#A67C52` | `animals/cat` forehead stripes |
| Monkey fur | `#A0522D` | `animals/monkey` head + ears |
| Monkey muzzle | `#F0D5B4` | `animals/monkey` face patch + muzzle |
| Ball red | `#E53E3E` | beach-ball gore, `map` X mark |
| Ball blue | `#3182CE` | beach-ball gore, `tile_pop_freeze` snowflake |
| Frost | `#90CDF4` | `tile_pop_freeze` dashed rim |
| Bone tan | `#F6AD55` | `items/bone` |
| Parchment | `#FEEBC8` | `items/map` paper |

**Rule:** max 3 hues per asset (outline excluded). One dominant hue + one accent + one neutral.

## 3. Outline Technique

Primary elements: **two-pass stroke** — draw the shape with `stroke="#2D3748" stroke-width="W" stroke-linecap="round" stroke-linejoin="round" fill="none"`, then re-draw the identical path with `stroke="<fill>" stroke-width="0.68 × W"`. Result: chunky colored core with dark halo.

Filled shapes (circles, hearts, animal bodies): fill + outer stroke in one pass (`fill="<color>" stroke="#2D3748" stroke-width="5"` at 512 base; 4px only for dense compositions).

## 4. Letterforms & Numerals (letters/, numbers/)

**Bundled Baloo 2 `<text>` glyphs (2026-08-11, track baloo2-glyphs_20260811):** the system-font `<text>` glyphs now render with the **bundled Baloo 2 variable font** — bold uppercase `'Baloo 2', Arial, Helvetica, sans-serif`, 400px, `fill="#2B6CB0"`, `stroke="#2D3748" stroke-width="14"`, `paint-order="stroke fill"`, centered at 256/256. Baloo 2 (PWA-precached WOFF2, bundled since 2026-08-05) resolves the accepted known issue "glyph rendering varies slightly across devices" — Phaser rasterizes the same letterforms everywhere; **Arial stays as the fallback** so any font-load failure renders identically to the pre-fix look. Letters are distinguished by shape only (identical styling across all 26 + 10). Known tradeoff: outline reads thin vs the rest of the library — acceptable; custom paths are NOT to be reintroduced for letters/numbers without product sign-off.

**Rasterization gate (2026-08-11):** Phaser rasterizes SVG `<text>` once at Preload time, so `BootScene.create()` awaits `ensureGlyphFontLoaded()` (`src/utils/fonts.ts` — no-throw, 2.5s timeout race, guards missing `document.fonts`) before starting Preload. Regression guards: `src/__tests__/assets/letterNumeralFonts.test.ts` (all 38 SVGs), `src/__tests__/utils/fonts.test.ts`.

Retained guidance for any *other* stroked text (stickers/tiles accents):

| Metric | Value |
|---|---|
| Glyph canvas | 512×512, art centered |
| Cap height | ≈ 330px (letters), digits ≈ 320px |
| Baseline | y ≈ 400 |
| Outer stroke (outline) | 58–62px (implemented: 60), round caps/joins |
| Inner stroke (color) | 38–42px (implemented: 40, ≈0.68 outer) |
| Color rotation | Palette order (Blue, Coral, Orange, Yellow, Green, Purple, Teal, Pink) cycling by alphabetical/numeric index |

Construction: each glyph is 1–4 stroke paths (vertical, diagonal, arc segments). Optical sizing — `I`, `J`, `L`, `1` get chunky flags/bases; `4` open-top (pure diagonal + right vertical, NO left vertical — a left vertical makes it read as "N"); `7` curved; counters (A, B, D, O, P, Q, R, 0, 6, 8, 9) large enough to stay open at small sizes. Arc-heavy glyphs (B, P, R) require `large-arc=1` when the arc passes more than 180° around the bowl center.

## 5. Category Rules

| Category | Composition | Special rules |
|---|---|---|
| `shapes/` | shape fills ≈ 65–75% of canvas (r ≈ 175–200) | Every shape must have a clearly readable mass; crescent is a closed moon (outer + inner arc), ring is a thick annulus (stroke ≥ 70px) |
| `shapes/cutout_*` | identical geometry to `shape_*`, **same hue family** (pastel tint) | `stroke-dasharray="10 24"`, stroke width ≈ 12–14, transparent fill |
| `letters/`, `numbers/` | §4 above | Bundled Baloo 2 `<text>` glyphs (`'Baloo 2', Arial, ...` 400px bold, `paint-order="stroke fill"`) — `<text>` is allowed and required here (see §4) |
| `animals/` | character fills ≈ 80–85% of canvas | Head ≥ 40% of canvas; eyes ≥ 24px diameter each; species-identifying feature must be silhouette-visible (trunk, snout, ears, whiskers) |
| `toys/` | object fills ≈ 75–85% | Gravity: flame/rocket oriented **downward-launch** (rocket: nose up, flames at bottom) |
| `items/` | object fills ≈ 65–75% | Object must be identifiable at 64px; duplicates (ball, car) differ from toy versions in line work + concept |
| `shadows/` | solid `#2D3748` silhouette, ≈ 60–70% occupancy | Recognizable as the paired `items/` asset in solid black; handle/limbs ≥ 10% of width |
| `ui/` | per-asset (see below) | Mascots are the reference quality bar — do not regress them |
| `stickers/` | cream circle `#FFF8E7` (r≈240) + concept scene | One-glance game concept; balanced margins; dashed "placeholder" motif is **banned** |
| `ui/tiles/` | tile bg + icon zone ≈ central 70% (≈358px) | Must read at **48px**: 1 concept, max 3 elements, no tiny text |

### ui/ specifics
- `bubble.svg`: thick outline (style rule), 2 specular highlights (large + small ellipse, white `#FFFFFF`), reads as a soap bubble.
- `icon_speaker.svg`: consistent stroke width across body and arcs; arcs emanate from the cone; fits 96px display.
- `icon_hand.svg`: the watch-me demo's ghost hand — white `#FFFFFF` pointing hand with a `#BEE3F8` cuff, `#2D3748` 12px outline throughout; silhouette identifiable at 96px with no fill detail to read.
- `sleep_zzz.svg`: three "Z"s sized progressively (small→large, top-right), soft blue `#63B3ED`, dark outline, round caps.

## 6. Shape ↔ Cutout Pairing (reference)

Each `cutout_X` mirrors `shape_X` geometry in the same hue family:
- Solid pair hue → cutout pastel: Orange `#F6AD55` ↔ `#FEEBC8` · Blue `#2B6CB0` ↔ `#BEE3F8` · Green `#68D391` ↔ `#C6F6D5` · Purple `#9F7AEA` ↔ `#E9D8FD` · Coral `#FC8181` ↔ `#FED7D7` · Yellow `#D69E2E` ↔ `#FEFCBF` · Teal `#4FD1C5` ↔ `#B2F5EA` · Pink `#F687B3` ↔ `#FED7E2`

## 7. Verification

- Re-render contact sheets: `node scripts/render-svg-contact-sheets.mjs` → `docs/svg-contact-sheets/` (HTML for humans, PNG via headless Chrome when available). Everything written outside `docs/svg-contact-sheets/baseline/` is git-ignored and is not committed; `baseline/` is the tracked record. The historical per-phase folders — `final/`, `phase2`, `phase3`, `phase3-pilot`, `phase4` through `phase8` — are point-in-time snapshots of earlier corpora that only git history preserves, not scratch to be deleted: the current script renders today's corpus (`final/` holds 11 category sheets and no `stories`, where the script now writes 12 root sheets including `stories`) and would not recreate them.
- Silhouette test: mentally replace every fill with `#2D3748`; asset must stay identifiable.
- Small-size test: render at **96×96** on both `#FAF9F6` and `#FFF8E7`; the concept must be nameable without context. Tiles must also survive **48×48**.
- Blind-identification test: for a redraw, show the 96px render to someone (or a vision model) with no context and ask them to name it in one word. A wrong or hedged answer is a failed asset.
- No `<text>` in `letters/` or `numbers/`; no gradient/`<defs>` misuse; outlines present on hero elements.

## 8. Asset Inventory

220 SVGs, all texture keys — counts by folder:

| Folder | Count | Notes |
|---|---|---|
| `animals/` | 9 | cat, dog, rabbit, monkey, elephant, pig, frog (blue / green / red) |
| `feelings/` | 4 | `face_*` expressions (happy / sad / angry / scared) |
| `items/` | 27 | includes bone, beach ball, map, bell, kite, sock, boot |
| `letters/` | 26 | bundled Baloo 2 glyphs (§4) |
| `numbers/` | 10 | 0–9 |
| `shadows/` | 12 | solid silhouettes paired with `items/` |
| `shapes/` | 48 | 24 `shape_*` + 24 `cutout_*` (§6) |
| `stickers/` | 25 | cream circle scenes |
| `stories/` | 33 | Story Order panels (`story_*`) |
| `toys/` | 7 | |
| `ui/` | 13 | mascots, icons (incl. `icon_hand`, the watch-me demo ghost hand), `bubble`, `tile_feelings_faces` |
| `ui/tiles/` | 24 | game tile faces |

Contact-sheet categories are `ui`, `animals`, `toys`, `items`, `letters`, `numbers`, `shadows`, `shapes`, `cutouts`, `stickers`, `stories`, `tiles` — 12 sheets (with `shapes` split in two). `feelings/` has no sheet of its own, and `ui/tile_feelings_faces.svg` appears on the `ui` sheet rather than `tiles`.
