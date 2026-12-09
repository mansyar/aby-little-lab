# Phase 3 verification — Journey, docs, and full gate

- Track: 20261210-todays-picks — Add a 'Today's picks' session ritual to the Hub
- Phase: 3 — Journey, docs, and full gate
- Date: 2026-12-10
- Branch: feat/20261210-todays-picks
- Base commit: 8f98fadf (chore(conductor): add hubE2E bridge to phase 3 touches)
- Head commit: 66ff2c0d at verification time (evidence commit follows)
- Result: **verified**

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| Typecheck (targeted) | `pnpm typecheck` | 0 | `tsc --noEmit` (app + e2e programs) clean |
| Unit (targeted) | `pnpm exec vitest run src/__tests__/game/e2eBridge.test.ts src/__tests__/scenes/hubScene.test.ts src/__tests__/scenes/hubEngagement.test.ts src/__tests__/scenes/navigation.test.ts src/__tests__/scenes/feelingsFacesFlow.test.ts` | 0 | 5 files, 227 tests passed |
| Full gate + journey (exact brief command) | `pnpm verify && pnpm test:e2e:run e2e/journeys/hub-todays-picks.spec.ts` | 0 | biome clean (423 files); typecheck clean; coverage suite 182 files / 3821 tests passed; build OK; bundle PASS (shell entry 190.7 kB ≤ 200 kB); module-size PASS (HubScene 591 ≤ 600, 7 pre-existing warnings); textures PASS; PWA 16/16; docs 5/5; Chromium journey 1 passed (18.0s) |

Gate history (each failure fixed once, then re-run): biome import/format on the new journey → fixed. Four pre-existing Hub scene tests counted the Phase 2 ribbon objects (28 rectangles / 31 icon entrances vs 25) → tests now exclude ribbon objects by identity. Bundle validator failed (shell entry 202.9 kB > 200 kB) → e2e bridge lazy-loaded behind `?e2e=1` with a publisher registry, entry 190.7 kB. Module-size failed (HubScene 647 > 600) → ribbon construction extracted to `src/game/hub/ribbonRow.ts`, settings fallback shared via registry, HubScene 591 lines. Docs validator failed (suite counts 181 files / 3,798 tests stale vs derived 182 / 3,821) → counts refreshed in README.md, docs/TDD.md, docs/perf-baseline.md.

Coverage (unchanged thresholds lines 95 / functions 88 / branches 85 / statements 90, `vite.config.ts`): statements 96.73%, branches 89.34%, functions 95.83%, lines 97.98% — all above thresholds.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-3 | Chromium Hub journey: ribbon renders, tapping a pick launches the correct game, grid launches unaffected | `e2e/journeys/hub-todays-picks.spec.ts` passed in the exact gate run (18.0s): ribbon renders the 3 expected picks above the grid (unique ids, increasing x, shared y above first grid tile), stable across re-read and Hub reload, tapping the `shape-sorter` ribbon tile launches `ShapeSorter`, grid still lists all 25 games and a grid tap launches `AddItUp`, no page errors | verified |
| AC-4 | Edge profiles: brand-new profile → untried picks; all played today → still 3 unique picks; picks never duplicate | Phase 1 derivation unit tests (`todaysPicks`) cover untried-first fill and de-duplication; the journey seeds exactly one untried game and asserts 3 unique ribbon picks matching the derived expectation; `SCHEMA_VERSION` unchanged (below) | verified |
| NFR-1 | No schema change (`SCHEMA_VERSION` stays 1); no new dependencies or counters — derivation only | `src/utils/storageEngine.ts` line 16: `export const SCHEMA_VERSION = 1;` (grep/read proof). No dependency changes in any commit; picks derived from existing wins/`lastPlayedAt` signals only | verified |
| NFR-2 | No-fail stance preserved: silent ribbon, no streaks/goals/notifications | Journey asserts the textless ribbon renders with no error surface; no streak/goal/notification code added (diff review); derivation is read-only over existing signals | verified |
| NFR-3 | Ribbon fits the landscape Hub without crowding the grid; full `pnpm verify` green, thresholds unchanged | Exact gate command exit 0 (table above); journey runs at 1280×720 landscape and asserts the ribbon sits above the grid with all 25 grid tiles intact; coverage thresholds untouched (96.73 / 89.34 / 95.83 / 97.98 vs 90 / 85 / 88 / 95) | verified |

## Seeded profile and expected-picks derivation

The journey seeds all 25 games via `page.addInitScript` before navigation (stamps are local-clock day offsets computed identically in-page and in Node; no literal "today" dates):

- `shape-sorter`: wins 0, `lastPlayedAt: null` — the only untried game.
- `animal-trace`: wins 15 (tier 3), stamped 30 days ago — longest-not-played.
- `pop-freeze`: wins 14 (gap 1 to tier threshold 15), stamped 2 days ago — nearest threshold.
- All other 22 games: wins 2 (gap 3), stamped 3 days ago.

Applying the Phase 1 rule (`todaysPicks`: untried → longest-not-played → nearest tier threshold 1/5/15, skipping picked): untried bucket yields `shape-sorter` (sole member); longest-not-played yields `animal-trace` (unique oldest stamp); nearest-threshold bucket yields `pop-freeze` (gap 1, first unpicked — `shape-sorter` also has gap 1 but is already picked). Expected picks: `[shape-sorter, animal-trace, pop-freeze]` on any run date. The journey additionally computes the expectation by importing `todaysPicks` over the seeded signals and asserts both the computed and literal role ids.

Ribbon tiles are published by the bridge under the distinct key `hubRibbonTiles` (game id + tap centre); `hubTiles` and existing journey behaviour are unchanged. The journey taps via bridge targets (bounded retry while still on Hub, for entrance settling) — no hardcoded pixel coordinates.

## Docs check outcome (P3.T2)

Needed and done. No ribbon/"Today's picks" mention existed in `docs/`. Added brief behaviour notes (silent textless daily picks above the grid on the unfiltered Hub, derived from existing signals, no stored state/schema change, same launch path as a grid tile) where the docs already describe Hub behaviour: TDD §4.10 "Hub group chips and the filtered board" and PRD §1.5 Hub paragraph. No threshold/schema/process changes. Suite-count strings in TDD §13.2 area were also refreshed to the validator-derived truth (182 files / 3,821 tests) — that refresh is required for `validate-docs` to pass and touches README.md and docs/perf-baseline.md too (see deviations).

## Evidence paths

- `e2e/journeys/hub-todays-picks.spec.ts` (Chromium journey)
- `conductor/tracks/20261210-todays-picks/verification/phase-1.md`, `phase-2.md` (derivation rule, ribbon geometry)
- Gate output in session m0122 (biome, typecheck, 3821 tests, bundle 190.7 kB, module-size, textures, PWA 16/16, docs 5/5, journey 1 passed)

## Deviations

Files outside the brief's Touches, each the smallest change that kept a gate leg or an existing suite green:

- `src/scenes/HubScene.ts` — stores `ribbonGameIds` beside the ribbon tiles and adds the `e2eHubRibbonTiles()` delegate (the bridge state lives on the scene); ribbon construction now delegates to `ribbonRow.ts`
- `src/game/e2eBridge.ts`, `src/game/e2eBridgeTypes.ts` — `hubRibbonTiles` bridge method + probe hook; bridge chunk lazy-loaded and registers Hub publishers at module load
- `src/game/hub/hubE2ERegistry.ts` (new) — publisher registry + shared inert settings fallback, so the bridge runtime leaves the shell entry (bundle gate: 202.9 kB → 190.7 kB)
- `src/game/hub/ribbonRow.ts` (new) — ribbon row construction extracted from HubScene (module-size gate: 647 → 591 lines); gesture wiring stays in HubScene via callback
- `src/main.ts` — dynamic `import()` of the bridge gated on `?e2e=1`
- `e2e/tsconfig.json` — include `../src/vite-env.d.ts` (e2e program now reaches bridge → SettingsPanel ambient `__APP_VERSION__`)
- `src/__tests__/game/e2eBridge.test.ts` — frozen bridge key list gains `hubRibbonTiles`; minimal `hubRibbonTiles` cases mirroring `hubTiles`
- `src/__tests__/scenes/hubScene.test.ts` — registers real publishers (suite calls delegates directly)
- `src/__tests__/scenes/hubEngagement.test.ts`, `src/__tests__/scenes/navigation.test.ts`, `src/__tests__/scenes/feelingsFacesFlow.test.ts` — exclude ribbon objects from 25-tile counts/stagger assertions (Phase 2 ribbon objects belong to those scenes)
- `README.md`, `docs/perf-baseline.md` — suite-count refresh (182 files / 3,821 tests) demanded by `validate-docs.js`; TDD.md count lines refreshed likewise (TDD.md is in Touches)

## Notes

- `pnpm verify` does not itself run e2e (script is check + typecheck + coverage + build + validators); the brief's second leg ran the journey separately against the built dist. Existing journeys are unaffected: `hubTiles` semantics unchanged, bridge addition is additive, and the bridge now loads only under `?e2e=1` exactly as the fixtures open pages.
- After a ribbon launch the played pick's signals change, so the journey asserts within-day stability only before any launch (re-read + reload), then launch correctness and grid integrity.
- Commits: 65a59c04 feat(hub) bridge plumbing; dceb5f1a test(hub) journey + scene-count fixes; 66ff2c0d docs(hub) notes + counts; evidence commit follows this file.

## Primary verification

- phase_guard (base 8f98fadf, reported 65a59c04/dceb5f1a/66ff2c0d/481b5015): `ok: true`, clean tree; outside-Touches files exactly match the 14 reported deviations; `can_squash: true`.
- Primary re-ran the exact command `pnpm verify && pnpm test:e2e:run e2e/journeys/hub-todays-picks.spec.ts` → exit 0: biome clean (423 files), typecheck clean, 182 files / 3,821 tests passed, coverage 96.74 / 89.37 / 95.83 / 97.98 (thresholds 90 / 85 / 88 / 95), bundle PASS (shell entry 190.7 kB), module-size PASS (HubScene 591), textures/PWA/docs PASS, Chromium journey 1 passed (20.2s).
- Docs sync checked by primary: TDD §4.10 and PRD §1.5 behaviour notes accurately describe the silent textless ribbon (hidden under group filters, derived from stored signals, nothing extra saved, same launch path); suite counts 182 files / 3,821 tests match the re-run.
- Phase commits squashed into `2684865e` ("feat(hub): add silent Today's picks ribbon to the Hub"); tree hash before/after squash identical (`1652385c4424cc026a5f8b238c7ecf766a404806`).
