# Phase 4 Verification — Docs sync and integrated verification

- **Track:** `20261210-watch-me-demonstration` (RM-24)
- **Phase:** 4 — Docs sync and integrated verification
- **Date:** 2026-12-10
- **Branch:** `feature/20261210-watch-me-demonstration`
- **Base commit:** `245cc7b5989bdc103721a029fa50d64d2381f634` (Phase 3 verified record)
- **Head commit:** the `docs(watch-me): ...` commit containing this file (evidence is committed with the docs work; the primary records the squash sha)
- **Result:** `verified`

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| docs | `node scripts/validate-docs.js` | 0 | 5 passed, 0 failed (attempt 2; attempt 1 failed on stale suite counts, fixed — see retry record below) |
| typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` (app + e2e) clean; re-run after the formatting fixes, still clean |
| lint | `pnpm check` | 0 | Biome clean over 426 files (attempt 2; attempt 1 found 4 formatting errors in Phase 1–3 files, fixed mechanically — see deviations) |

`pnpm verify` was **not** run in this sandbox: it is primary-owned. Recorded as `pnpm verify: primary-run` — the primary runs the full `pnpm verify` (including the bundle budget) after these commits and appends the result before squash (AC-6).

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Demo performs one press on the target then hands over; a tap mid-demo destroys the hand and fires no answer; teardown on shutdown/round change leaves no live tweens or listeners (FR-1, FR-4) | `verification/phase-1.md`; `src/__tests__/components/watchMeDemo.test.ts`; behaviour now documented in PRD §4.2 and TDD §5.10 | pass |
| AC-2 | Silent (sound off or settled-unavailable) autoplays on first round; voiced and `pending` do not; a settle-to-unavailable flip before the first answer starts it (FR-2) | `verification/phase-2.md`; trigger tests in `watchMeDemo.test.ts`; rule documented in PRD §4.2, TDD §5.10 | pass |
| AC-3 | Every in-scope scene exposes the glyph and tapping it replays the demo for the current round's target (FR-3) | `verification/phase-2.md` (glyph contract) + `verification/phase-3.md` (per-scene glyph at (960, 64)); `watchMeDemoScenes.test.ts`; documented in PRD §4.2, TDD §4.3/§5.10 | pass |
| AC-4 | The twelve in-scope ids are exactly the demo-wired scenes (guard against the registry); the thirteen out-of-scope scenes have no demo wiring (FR-5) | `verification/phase-3.md` coverage guard (`WATCH_ME_DEMO_GAME_IDS` vs `GAME_REGISTRY`, out-of-scope negatives); twelve-game list documented in PRD §4.2, TDD §4.3, `conductor/product.md` §3.2 | pass |
| AC-5 | Reduced motion: hand appears at target without a position tween (FR-6) | `verification/phase-1.md`; reduced-motion test in `watchMeDemo.test.ts`; documented in PRD §4.2, TDD §5.10 | pass |
| AC-6 | `pnpm verify` green on the integrated branch (NFR-1–NFR-4) | `pnpm verify: primary-run` (primary-owned, outside this sandbox). Local gates run here: `node scripts/validate-docs.js` exit 0, `pnpm typecheck` exit 0, `pnpm check` exit 0. Bundle-budget evidence is part of the primary's `pnpm verify` | pass (primary-owned leg pending primary run) |

## Doc-sync inventory

Living docs now describe the shipped behaviour (ghost-hand glide→press→fade, silent first-round autoplay rule, persistent watch-again glyph, twelve-scene coverage, reduced-motion variant, `icon_hand` registration). No production behaviour was changed in this phase (formatting-only fixes excepted — see deviations).

- **`docs/PRD.md`**
  - §4.2 (extended, no new numbered subsection): watch-me paragraph — one correct tap demonstrated per demo, silent first-round-only autoplay (`!sfxEnabled` or settled voice `unavailable`, never voiced/`pending`/later rounds, flip before first answer may start it), persistent textless ≥44 px watch-again glyph replaying the current round voiced or silent and never an answer, any tap during a demo consumed and never scored, exactly twelve games named (the other thirteen unchanged), reduced-motion appear-at-target pulse, silent settle on round end, no sound or persisted state, destroyed on shutdown/round change.
  - §7.1 boot set 64→65 keys including the ghost hand; §7.2 "64 boot textures"→65 and 329→330 art files; §7.3 "pins the 64 shell keys"→65.
- **`docs/TDD.md`**
  - Contents: added `5.10 WatchMeDemo` (appended after §5.9; no renumbering, no existing anchor changed).
  - §2.2 source tree: components header 17→18 files; `WatchMeDemo.ts` added to the listing.
  - §2.3 asset corpus: 321→322 `.svg` files; 64→65 shell keys; `ui/` 41→42 files; 16→17 shared glyphs with `icon_hand` named.
  - §3.3: `SHELL_ASSETS` 64→65 entries with `icon_hand` in the shell-set enumeration; non-game rows fourteen→fifteen, UI keys nine→ten; 217→218 texture keys, 64→65 shell, 329→330 art files.
  - §3.4: 329→330 art files, 217→218 texture keys; `card` tier row notes `icon_hand` matches no icon-tier rule and falls back to 256 px (verified in `src/utils/textureTiers.ts`).
  - §3.5: shell-ownership pin described as the literal 65-key list.
  - §3.6: boot-textures row 59→65 (25 tiles, 25 stickers, 2 mascot poses, `icon_speaker`, `icon_hand`, 6 avatars, 5 `group_*` glyphs); prose "64 shell textures"→65.
  - §4.3: new "Watch-me demo hook" paragraph — `watchMeDemoEnabled()` opt-in (default `false`), `WATCH_ME_DEMO_GAME_IDS`, glyph inset 64, `tryConsumeTap()` guards and `notifyFirstAnswerGiven()` in the answer handlers, lifecycle/shutdown semantics, guard test pointer.
  - §5 intro: 24→25 component modules (eleven→twelve top-level).
  - §5.10 (new): `WatchMeDemo` contract — exports (`WATCH_ME_HAND_TEXTURE_KEY`, target/provider types, `WatchMeDemoOutcome`, options, `isSpeechSilent()`), `play()` timings (600 ms glide from +140/+160, 160 ms press at 0.85×, 220 ms fade; reduced-motion 1.12× pulse 260 ms + 180 ms fade, no travel), tap consumption, silent-autoplay gate semantics, watch-again glyph (`attachWatchAgainGlyph`/`tryReplayWatchAgain`, 96 px), `stop()`/`destroy()` idempotent and silent.
  - §10.2: mention of `watchMeDemo.test.ts` and `watchMeDemoScenes.test.ts`; suite counts refreshed to the validator-derived truth (184 files / 3,912 tests) at §10.2 and §10.3.
- **`docs/SVG_STYLE.md`**
  - Purpose line and §8 inventory heading: 219→220 SVGs (the Phase 1 flagged follow-up).
  - §8 folder row: `ui/` 12→13 with `icon_hand` named.
  - §5 ui specifics: new bullet for `icon_hand.svg` (white `#FFFFFF` pointing hand, `#BEE3F8` cuff, `#2D3748` 12 px outline, fingertip bottom-center, identifiable at its 96 px display size) — verified against `src/assets/svg/ui/icon_hand.svg`.
- **`conductor/product.md`**
  - §3.2 Cross-Game Systems: new "Watch-Me Demonstration" bullet after Spoken Rules — twelve games named, silent first-round trigger, persistent textless top-right glyph, taps during a demo never answers, reduced-motion variant, thirteen games unchanged, nothing persisted.
- **`README.md`**
  - Component tree line: 24→25 files, `WatchMeDemo` named; assets line gains `icon_hand`.
  - Motion & Feedback: one sentence describing the shared ghost-hand demonstration with a PRD §4.2 link.
  - Suite counts refreshed to 184 files / 3,912 tests (§"verify" snapshot line).
- **`docs/perf-baseline.md`** (outside Touches — deviation 1): suite-count living values only, refreshed 182/3,835→184/3,912 in the header and the four rows explicitly labeled "current living value". No dated measurement figures were changed.
- **Formatting-only fixes** (outside Touches — deviation 2): `src/__tests__/scenes/watchMeDemoScenes.test.ts` (Biome import-order + one lambda format), `src/scenes/BigSmallScene.ts` and `src/scenes/ShadowMatchScene.ts` (Biome import format). Exactly Biome's suggested safe fixes; no semantic change.

Delta-preserving note: folder-sum totals that were already internally inconsistent before this feature (e.g. TDD §2.3 total row, SVG_STYLE folder rows vs corpus total) were adjusted by the feature's +1 only where the feature changed them; unrelated pre-existing inconsistencies were deliberately not recomputed in this docs phase.

## Evidence

- Phase evidence: `verification/phase-1.md`, `verification/phase-2.md`, `verification/phase-3.md` (implementation behaviour, timings, coverage guard).
- Tests: `src/__tests__/components/watchMeDemo.test.ts`, `src/__tests__/scenes/watchMeDemoScenes.test.ts`, `src/__tests__/scenes/preloadScene.test.ts` (65 shell keys), `src/__tests__/utils/textureTiers.test.ts` (`APP_ASSET_COUNT = 218`), `src/__tests__/game/art/shellOwnership.test.ts` (65-key pin).
- Full command outputs below.

### Retry record

- `node scripts/validate-docs.js` attempt 1 (exit 1): the tool's 120 s foreground timeout moved the run to the background, where it completed with the stale-count failures below (derived truth 184 files / 3,912 tests — the two new watch-me suites add 2 files / 77 tests over the previously documented 182 / 3,835). Counts were refreshed in README, TDD and perf-baseline (deviations 1); attempt 2 with a longer tool timeout stayed foreground and passed. No validator was weakened.
- `pnpm check` attempt 1 (exit 1): 4 Biome errors in Phase 1–3 files (full output below). Fixed with Biome's own suggested formatting (deviation 2); attempt 2 passed. `pnpm typecheck` was re-run after those edits and still passed.

### `node scripts/validate-docs.js` — attempt 1 (exit 1)

```
Document Validation for Aby's Little Lab

==================================================
✓ The release-note index is complete
✓ Every relative link resolves, and every anchor matches a heading
✓ The README, the PRD and the TDD agree with GAME_REGISTRY
✓ No document points at a Conductor path that does not exist
✗ The living docs state the current test-suite truth
  ✗ README.md:55 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ README.md:55 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 files"
  ✗ docs/TDD.md:1390 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ docs/TDD.md:1390 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 test files"
  ✗ docs/TDD.md:1396 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ docs/TDD.md:1396 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 files"
  ✗ docs/perf-baseline.md:3 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ docs/perf-baseline.md:3 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 test files"
  ✗ docs/perf-baseline.md:643 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ docs/perf-baseline.md:643 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 files"
  ✗ docs/perf-baseline.md:982 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ docs/perf-baseline.md:982 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 files"
  ✗ docs/perf-baseline.md:1015 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ docs/perf-baseline.md:1015 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 files"
  ✗ docs/perf-baseline.md:1076 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "3,835 tests"
  ✗ docs/perf-baseline.md:1076 — expected the documented suite counts to match the derived truth (184 files / 3912 tests) - refresh the document to the current suite truth; do not change the code; found "182 files"
==================================================

Results: 4 passed, 1 failed
Failures: 16

The documents and the code have parted company. Review the failures above.
```

Exit code: 1.

### `node scripts/validate-docs.js` — attempt 2 (exit 0)

```
Document Validation for Aby's Little Lab

==================================================
✓ The release-note index is complete
✓ Every relative link resolves, and every anchor matches a heading
✓ The README, the PRD and the TDD agree with GAME_REGISTRY
✓ No document points at a Conductor path that does not exist
✓ The living docs state the current test-suite truth
==================================================

Results: 5 passed, 0 failed


All document validation checks passed!
```

Exit code: 0.

### `pnpm typecheck` (exit 0, run twice — before and after the formatting fixes)

```
$ tsc --noEmit && tsc --noEmit -p e2e/tsconfig.json
```

Exit code: 0 (no diagnostics).

### `pnpm check` — attempt 1 (exit 1)

```
$ biome check
src\__tests__\scenes\watchMeDemoScenes.test.ts:95:1 assist/source/organizeImports  FIXABLE  ━━━━━━━━━━

  × Sort these imports.

     93 │ });
     94 │
   > 95 │ import { AddItUpScene } from "../../scenes/AddItUpScene";
        │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
   > 96 │ import { AlphabetScene } from "../../scenes/AlphabetScene";
         ...
  > 110 │ import { WordMatchScene } from "../../scenes/WordMatchScene";
  > 111 │ import { WATCH_ME_DEMO_GAME_IDS } from "../../scenes/ChoiceRoundScene";
        │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
    112 │
    113 │   /** The twelve scope ids from the Phase 3 brief. */

  i Safe fix: Organize imports and exports (Biome)

     96  96 │   import { AlphabetScene } from "../../scenes/AlphabetScene";
     97  97 │   import { BigSmallScene } from "../../scenes/BigSmallScene";
     98     │ - import·{·ColorMatchScene·}·from·"../../scenes/ColorMatchScene";
     99     │ - import·{·DecodeItScene·}·from·"../../scenes/DecodeItScene";
    100     │ - import·{·FeelingsFacesScene·}·from·"../../scenes/FeelingsFacesScene";
    101     │ - import·{·FirstSoundsScene·}·from·"../../scenes/FirstSoundsScene";
    102     │ - import·{·HowManyScene·}·from·"../../scenes/HowManyScene";
    103     │ - import·{·MemoryMatchScene·}·from·"../../scenes/MemoryMatchScene";
    104     │ - import·{·MoreLessScene·}·from·"../../scenes/MoreLessScene";
    105     │ - import·{·NumberOrderScene·}·from·"../../scenes/NumberOrderScene";
    106     │ - import·{·OddOneOutScene·}·from·"../../scenes/OddOneOutScene";
    107     │ - import·{·ShadowMatchScene·}·from·"../../scenes/ShadowMatchScene";
    108     │ - import·{·ShapeSorterScene·}·from·"../../scenes/ShapeSorterScene";
    109     │ - import·{·TakeAwayScene·}·from·"../../scenes/TakeAwayScene";
    110     │ - import·{·WordMatchScene·}·from·"../../scenes/WordMatchScene";
    111     │ - import·{·WATCH_ME_DEMO_GAME_IDS·}·from·"../../scenes/ChoiceRoundScene";
         98 │ + import·{·WATCH_ME_DEMO_GAME_IDS·}·from·"../../scenes/ChoiceRoundScene";
         99 │ + import·{·ColorMatchScene·}·from·"../../scenes/ColorMatchScene";
        100 │ + import·{·DecodeItScene·}·from·"../../scenes/DecodeItScene";
        101 │ + import·{·FeelingsFacesScene·}·from·"../../scenes/FeelingsFacesScene";
        102 │ + import·{·FirstSoundsScene·}·from·"../../scenes/FirstSoundsScene";
        103 │ + import·{·HowManyScene·}·from·"../../scenes/HowManyScene";
        104 │ + import·{·MemoryMatchScene·}·from·"../../scenes/MemoryMatchScene";
        105 │ + import·{·MoreLessScene·}·from·"../../scenes/MoreLessScene";
        106 │ + import·{·NumberOrderScene·}·from·"../../scenes/NumberOrderScene";
        107 │ + import·{·OddOneOutScene·}·from·"../../scenes/OddOneOutScene";
        108 │ + import·{·ShadowMatchScene·}·from·"../../scenes/ShadowMatchScene";
        109 │ + import·{·ShapeSorterScene·}·from·"../../scenes/ShapeSorterScene";
        110 │ + import·{·TakeAwayScene·}·from·"../../scenes/TakeAwayScene";
        111 │ + import·{·WordMatchScene·}·from·"../../scenes/WordMatchScene";
    112 112 │
    113 113 │   /** The twelve scope ids from the Phase 3 brief. */

src\__tests__\scenes\watchMeDemoScenes.test.ts format ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  × Formatter would have printed the following content:

    157 157 │       .map((call) => call[0])
    158 158 │       .filter(
    159     │ - ······(cfg)·=>
    160     │ - ········cfg.targets·===·demo.hand·&&·typeof·cfg.x·===·"number"·&&·typeof·cfg.y·===·"number",
        159 │ + ······(cfg)·=>·cfg.targets·===·demo.hand·&&·typeof·cfg.x·===·"number"·&&·typeof·cfg.y·===·"number",
    161 160 │       )
    162 161 │       .map((cfg) => ({ x: cfg.x as number, y: cfg.y as number }));

src\scenes\BigSmallScene.ts format ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  × Formatter would have printed the following content:

      1   1 │   import type Phaser from "phaser";
      2     │ - import·{
      3     │ - ··WatchMeDemo,
      4     │ - ··type·WatchMeDemoPoint,
      5     │ - }·from·"../components/WatchMeDemo";
          2 │ + import·{·WatchMeDemo,·type·WatchMeDemoPoint·}·from·"../components/WatchMeDemo";
      6   3 │   import { items } from "../game/art/items";
      7   4 │   import { toys } from "../game/art/toys";

src\scenes\ShadowMatchScene.ts format ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  × Formatter would have printed the following content:

      1   1 │   import type Phaser from "phaser";
      2     │ - import·{
      3     │ - ··WatchMeDemo,
      4     │ - ··type·WatchMeDemoPoint,
      5     │ - }·from·"../components/WatchMeDemo";
          2 │ + import·{·WatchMeDemo,·type·WatchMeDemoPoint·}·from·"../components/WatchMeDemo";
      6   3 │   import type { BandShift } from "../game/adaptiveLogic";
      7   4 │   import { items } from "../game/art/items";
      8   5 │   import { shadows } from "../game/art/shadows";

Checked 426 files in 630ms. No fixes applied.
Found 4 errors.
check ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  × Some errors were emitted while running checks.


[ELIFECYCLE] Command failed with exit code 1.
```

Exit code: 1.

### `pnpm check` — attempt 2 (exit 0)

```
$ biome check
Checked 426 files in 374ms. No fixes applied.
```

Exit code: 0.

## Deviations

1. **`docs/perf-baseline.md` touched** (outside the brief's Touches): `node scripts/validate-docs.js` checks this file's living suite-count values against the live-derived truth and cannot reach exit 0 while they are stale. Smallest necessary change: the header count and the four rows explicitly labeled "current living value" refreshed 182 files / 3,835 tests → 184 files / 3,912 tests (the header itself states these labeled rows are refreshed for docs truth, not taken from dated sessions). No dated build/coverage/browser/first-tap figures were altered.
2. **Formatting-only fixes in three source files** (outside Touches): `src/__tests__/scenes/watchMeDemoScenes.test.ts`, `src/scenes/BigSmallScene.ts`, `src/scenes/ShadowMatchScene.ts` — Biome's own suggested safe fixes (import order in the test file, import/lambda formatting in the scenes), required for the mandated `pnpm check` exit 0. No semantic change; `pnpm typecheck` re-passed after the edits.
3. **Delta-preserving count edits**: pre-existing internal inconsistencies in folder-sum totals (docs were already inconsistent before `icon_hand`) were not recomputed; only the feature's +1 deltas were applied where the feature changed a count. The validator's checked claims (shell 65, app 218 keys, 330 art files, 220 SVGs, suite truth 184/3,912) all pass.
4. **`pnpm verify` not run** (primary-owned per brief): recorded as `pnpm verify: primary-run` above and in AC-6; the primary appends the full result (including bundle budget) before squash.

## Notes

- Phase 4 changed no production behaviour: only living docs, the labeled living-value counts in `docs/perf-baseline.md`, and mechanical Biome formatting in three Phase 1–3 files.
- `validate-docs.js` attempt 1 was moved to the background by the tool's 120 s timeout and completed there with the stale-count failure; attempt 2 ran foreground with a longer tool timeout and passed. The brief's foreground/no-background rule was honoured for every run this phase controlled.
- AC-6's remaining leg (`pnpm verify`, incl. bundle budget) is left for the primary, as instructed.

## Primary verification

Primary ran `pnpm verify` on the phase-4 head (2026-12-10): exit 0 end-to-end —
`pnpm check` clean (426 files), `pnpm typecheck` clean,
`pnpm test:coverage` 184 files / 3,912 tests passed (WatchMeDemo.ts coverage
98.73% statements / 100% branches), `pnpm build` succeeded (519 modules),
`validate-bundle.js` PASS (shell entry 188.8 kB ≤ 200 kB budget),
`validate-module-size.js` PASS (512-line WatchMeDemo.ts is a warning only, under
the 600-line fail threshold), `validate-textures.js` PASS,
`validate-pwa.js` PASS (16/16), `validate-docs.js` PASS (5/5). AC-6 satisfied.
Guard deviations accepted: `docs/perf-baseline.md` labeled living counts and
Biome safe fixes were required for the mandated gates to pass.
