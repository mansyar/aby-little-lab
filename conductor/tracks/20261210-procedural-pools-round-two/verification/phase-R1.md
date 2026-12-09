# Phase R1 — Review Fixes Evidence

Track: `20261210-procedural-pools-round-two`
Round: 1 (Trivial-Fix Fast Path, conductor-review §7.2 — findings F1, F2)
Base: `4cfc5409` (review record). No `plan.md` phase appended under the fast
path; this file is the round evidence.

## F1 (High, FR-2) — related-band fourth tool

- `src/game/fixItMachineLogic.ts`: related-band program now shuffles
  `[mate, right, filler, familyPartner(filler)]` (four distinct tools; the
  filler is drawn from the third family, so its mate is distinct from
  wrong/mate/right/filler). `bugIndex` (1..3 per `programLength` 4) is now
  always in bounds; the swap can no longer write `undefined`. Comment at the
  band description corrected to match.
- `src/__tests__/game/fixItMachineLogic.test.ts`: seed sweep and
  degenerate-rng (0, 0.999999) tests now assert
  `program.length === ROUND_SPECS[round.round].programLength` and that every
  `program`/`tape` element ∈ `ACTION_ICONS`.

## F2 (Low, FR-8) — TDD snapshot counts

Measured from the current build (`pnpm build`, `dist/assets` listing,
`node scripts/validate-textures.js`, `node scripts/validate-bundle.js`):

- `docs/TDD.md` §3.3/§3.4: 209 texture keys / 321 art files → **217 / 329**.
- `docs/TDD.md` §3.4: texture caps 322 MiB (real 321.00) / typical real
  76.42 MiB → **331 MiB (real 329.00) / 78.42 MiB**; ratio 0.238 unchanged.
- `docs/TDD.md` §3.6 table: "nine emit chunks … `cutouts`, `shadows`, `faces`
  inline" → **twelve emit chunks of 3.1–19.6 kB** (glyphs 3,098 B … items
  19,555 B, decimal kB; all twelve §3.5 groups emit: animals, cutouts, faces,
  food, glyphs, items, letters, music, numerals, shadows, shapes, toys).
- `docs/TDD.md` §3.6 prose: 54 chunks / 496 modules / 24 scenes / nine
  art-group chunks → **58 chunks / 517 modules / twelve art-group chunks**
  (58 = `dist/assets/*.js` count; 517 = Vite "modules transformed"). The
  scene count in that sentence was transcribed as 26 here and in the TDD;
  corrected to **25 game scenes** in round 2 (F3 — `src/scenes/sceneRegistry.ts`
  lists 25 loaders; the 27 `*-Scene-*` chunks include the `ChoiceRoundScene`
  and `GroupMathScene` shared bases counted separately in the same sentence).
  See `phase-R2.md`.

## Verification

| Command | Result |
| --- | --- |
| `pnpm vitest run src/__tests__/game/fixItMachineLogic.test.ts` | exit 0 — 16/16 passed |
| `pnpm build` (measurement runs) | exit 0 — 517 modules, 58 JS chunks, precache 70 entries |
| `node scripts/validate-textures.js` | exit 0 — 329 SVGs, typical 78.42 MiB ≤ 80, full 329.00 ≤ 331, ratio 0.238 |
| `pnpm verify` | exit 0 — biome, typecheck, 3,833 tests, coverage above thresholds, build + bundle/module-size/texture/PWA (16/16)/docs (5/5) validators |

No boot smoke: the fix changes game logic and documentation only; no boot,
preload, asset, or PWA surface changed (build output chunk hashes for the
Fix-It scene chunk only).

## Files

- `src/game/fixItMachineLogic.ts`
- `src/__tests__/game/fixItMachineLogic.test.ts`
- `docs/TDD.md`
- `conductor/tracks/20261210-procedural-pools-round-two/verification/phase-R1.md`
- `conductor/tracks/20261210-procedural-pools-round-two/review.md` (History)
