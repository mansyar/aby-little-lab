# Phase 1 Verification — Fix hub first-run card tap-through, album contrast, and blank Go button

- Track: 20261212-hub-card-tap-through-fixes
- Phase: 1 — Fix the three Hub-critique defects
- Date: 2026-12-12
- Branch: t3/hub-card-tap-through-fixes
- Base commit: 3f835e4982efcdba4c7404f7d7b82dd3d569ecd6
- Head commit (code): e4fc73dc2a6c1d8d28e16369a9aa495f0f09e8da (this evidence file commits on top)
- Result: verified

## What changed

- `src/components/ParentGuideCard.ts` (P1.T1.2): the panel rectangle is now an
  interactive tap sink (no-op `pointerdown`/`pointerup` handlers), created before
  the guide/dismiss controls so they stay topmost. The stale "Never blocks play"
  class comment now states the containment contract.
- `src/game/hub/groupChips.ts` (deviation, see below): chip zones gained the same
  press guard as hub tiles — selection requires a press that started on the chip
  (`pointerdown` sets it, `pointerout` clears it, `pointerup` requires it).
- `src/game/hub/hubAlbum.ts` (P1.T2.2): `createAlbumBack` passes
  `color: "#2d3748"` (the dark ink token used for text on light backdrops) in its
  `textStyle`. Hit area and press guard untouched.
- `src/scenes/RepeatMachineScene.ts` (P1.T3.2): a centred "Go" label is created in
  `buildAuthoring()` right after the hit rect, mirroring the action/count labels
  (30px, `#2d3748`, origin 0.5, non-interactive). Authoring builds once per visit,
  so round rebuilds neither clear nor duplicate it; the rect keeps its 112px hit.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Red-first (pre-fix regression tests) | `pnpm exec vitest run` on ParentGuideCard, Hub.parentGuide, childStickerAlbum, repeatMachineScene, groupChips test files | 1 | 8 failed / 47 passed. Each new test failed for its designed reason: panel never interactive; panel-body tap selected the Play chip beneath (fill became `0xfff8e7`); dismiss release selected Play (`0x2b6cb0`); Back colour `undefined`; zero Go texts at (912,628); chip selected on lone/cancelled release. |
| Step-B proof (panel sink only) | `pnpm exec vitest run src/__tests__/components/ParentGuideCard.test.ts src/__tests__/components/Hub.parentGuide.test.ts` | 1 | 21 passed / 1 failed: sink tests and AC-1 green, AC-2 still red — component containment alone cannot stop the dismiss release falling through to the chip, justifying the Hub-side guard (brief P1.T1.2). |
| Targeted (all fixes) | `pnpm exec vitest run` on ParentGuideCard, Hub.parentGuide, Settings.parentGuide, childStickerAlbum, repeatMachineScene, groupChips test files | 0 | 65/65 passed. |
| Full gate, run 1 | `pnpm verify` | 1 | Biome passed; typecheck failed: `childStickerAlbum.test.ts` used `ConstructorParameters` on a factory function (TS2344). Fixed to `Parameters`. |
| Full gate, run 2 | `pnpm verify` | 1 | Biome + typecheck passed; coverage run: 6 failed / 3963 passed — five `hubScene.test.ts` chip tests fired lone releases the new guard correctly ignores; one `feelingsFacesFlow.test.ts` tile count (26 vs 25) counted the now-interactive panel. Fixed both test harnesses (see deviations). |
| Targeted (downstream fixes) | `pnpm exec vitest run src/__tests__/scenes/hubScene.test.ts src/__tests__/scenes/feelingsFacesFlow.test.ts` | 0 | 73/73 passed. |
| Full gate, run 3 | `pnpm verify` | 1 | Biome passed; typecheck failed on the new tile-count line: mock `args[2]` typed as a function, compared to a number (TS2367). Read as `unknown` with justification. |
| Full gate, run 4 | `pnpm verify` | 1 | All code layers passed (3969/3969 tests, coverage above gates, build + bundle/module/texture/PWA validators green); docs validator failed: living docs said "3,961 tests", derived truth 187 files / 3969 tests (8 new tests). Refreshed the 8 count strings exactly as the validator instructs. |
| Full gate, run 5 | `pnpm verify` | 0 | Biome (434 files), typecheck, 3969/3969 tests in 187 files, coverage statements 96.53% / branches 88.87% / functions 95.76% / lines 97.91% (gates 90/85/88/95), production build, and bundle, module-size, texture, PWA and docs validators all pass. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | Panel-body tap over a tile/chip point activates nothing beneath | `Hub.parentGuide.test.ts` tap at Play chip centre (671,66) through topOnly dispatch: chip selection and registry unchanged; `ParentGuideCard.test.ts` panel sink tests (interactive, down+up handlers, created before controls) | Pass |
| AC-2 | Dismiss down+up dismisses and activates nothing beneath | `Hub.parentGuide.test.ts` dismiss-tap test (marks seen once, card destroyed, Play chip not selected); `groupChips.test.ts` lone-release and press-then-pointerout guard tests | Pass |
| AC-3 | Guide activates once; card pointer/keyboard behaviour and existing tests unchanged | Existing ParentGuideCard/Hub.parentGuide/Settings.parentGuide suites pass unmodified in semantics (guide/dismiss still activate on `pointerdown`); full suite green | Pass |
| AC-4 | Album Back text colour equals the dark ink token, not the default | `childStickerAlbum.test.ts` "Hub album back label" test via `createHubAlbum`: style colour `"#2d3748"`, 96×96 hit area unchanged | Pass |
| AC-5 | Non-empty Go label centred at (GO_X, GO_Y) after build and after a round rebuild | `repeatMachineScene.test.ts` Go test: exactly one "Go" text at (912,628), colour `#2d3748`, origin 0.5, non-interactive — asserted after create and after winning a round (roundIndex 1) | Pass |
| AC-6 | `pnpm verify` passes; phase evidence recorded | Full gate run 5 exit 0 (table above); this file | Pass |

FR-5 (red-first per defect) is evidenced by the red-first and step-B rows; FR-6 by run 5.

## Evidence paths

- `conductor/tracks/20261212-hub-card-tap-through-fixes/verification/phase-1.md` (this file)
- Task commits: `7ef089ad` (P1.T1), `082efb00` (test type fix), `95d4af87` (P1.T2), `5a9c08af` (P1.T3), `d404f4eb` + `930338d0` (downstream test harnesses), `e4fc73dc` (docs counts)

## Deviations

- `src/game/hub/groupChips.ts` — outside Touches. Chip press guard added: step-B proved panel containment insufficient for AC-2 (dismiss destroys the card on `pointerdown`, so the same tap's release re-hit-tests onto the chip zone, which had no press guard while tiles already did). Brief P1.T1.2 explicitly permits a Hub-side guard when tests prove component containment insufficient.
- `src/__tests__/game/hub/groupChips.test.ts` — outside Touches. Existing chip tests updated from lone `pointerup` to full presses (same matching-press repair precedent as hub suites); guard regression tests added.
- `src/__tests__/scenes/hubScene.test.ts` — outside Touches. Seven chip dispatches updated to a `tapChip` full-press helper so chip tests exercise the guarded path.
- `src/__tests__/scenes/feelingsFacesFlow.test.ts` — outside Touches. Tile-count predicate excludes the 560-wide guide panel rectangle (it matches the rectangle+pointerup heuristic now that the panel is a sink) at both call sites.
- `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` — outside Touches (living docs). Documented suite count refreshed 3,961 → 3,969 tests at the 8 sites the docs validator flagged; no prose changed. Required for the `pnpm verify` gate to pass.

## Notes

- `Settings.parentGuide.test.ts` (in Touches) needed no changes: the solo card in Settings gains the same sink and its suite passed as-is in the targeted run.
- Full-gate history is recorded honestly above: runs 1–4 each failed at a different layer (two type errors in my own new test code, downstream test harnesses for the chip guard/panel sink, and the docs suite-count). Each was corrected with a small, targeted change; run 5 is fully green. The primary may wish to note that the two-attempt guideline was stretched by downstream consequences of the sanctioned deviation rather than by the three fixes themselves, all of which were green from their targeted runs.
- No product/design decisions were required; no spec or plan files were edited.
