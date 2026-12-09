# Technology Stack

## 1. Core Technologies

| Category | Technology | Version | Rationale |
|---|---|---|---|
| **Language** | TypeScript | 7.0.2 | Type safety for complex game state; catches errors at compile time |
| **Game Engine** | Phaser | 4.2.1 | Latest stable HTML5 framework; built-in physics, scene management, SVG rasterization, audio, input handling |
| **Build Tool** | Vite | 8.3.8 | Fast HMR, modern ESM bundling, plugin ecosystem |
| **PWA** | vite-plugin-pwa | 2.0.0 | Auto-generates service worker + manifest; precache for offline play |
| **Testing** | Vitest | 5.1.1 | Vite-native, fast, Jest-compatible API, ESM support |
| **Browser Testing** | @playwright/test | 1.65.1 | Drives the built artifact in Chromium, WebKit, Firefox and mobile Chromium; the only layer that sees real hit areas, storage and service-worker behaviour (CI and local browser suites, outside `verify_phase`) |
| **Linting/Formatting** | Biome | 2.6.8 | Fast all-in-one linter and formatter; zero config needed for sensible defaults |
| **Package Manager** | pnpm | 12.16.1 | Fast, disk-efficient, strict dependency resolution; pinned exactly by `packageManager` in `package.json`, which `pnpm/action-setup` and the `Dockerfile` both follow |

## 2. Dependencies

### Runtime Dependencies

```json
{
  "phaser": "^4.2.1"
}
```

### Dev Dependencies

> **2026-11-24 (track `20261124-dependency-majors`):** Refreshed to the versions
> actually installed after this month's dependency pass (Biome 2.6.8, Vite
> 8.3.8, Vitest and coverage 5.1.1, Playwright pair 1.65.1). The reusable
> procedure is recorded in [Monthly dependency maintenance](#monthly-dependency-maintenance).

```json
{
  "typescript": "^7.0.2",
  "vite": "^8.3.8",
  "vite-plugin-pwa": "^2.0.0",
  "vitest": "^5.1.1",
  "@vitest/coverage-v8": "^5.1.1",
  "@biomejs/biome": "^2.6.8",
  "happy-dom": "^21.0.4",
  "@playwright/test": "1.65.1",
  "playwright-core": "1.65.1"
}
```

## 3. Key Configuration Details

### Vite + PWA (`vite.config.ts`)

- **registerType:** `'prompt'` — service worker updates are deferred to user choice via the Hub update toast
- **Manifest:** Embedded in config (name: "Aby's Little Lab", short_name: "Aby Lab", display: standalone, orientation: landscape, background_color: #FAF9F6, theme_color: #2B6CB0)
- **Precache:** All build assets (HTML, JS, CSS, SVGs, and the BGM MP3) precached for full offline play

> **2026-08-05 — Design Update (UI/UX Hardening):** Bundled **Baloo 2** variable font (WOFF2, wght 100–800) at `public/fonts/baloo2-latin.woff2`, declared via `@font-face` in `src/styles/style.css` and added to `vite.config.ts` `includeAssets` so it is PWA-precached. All Text objects share the family through `src/utils/typography.ts` (`FONT_FAMILY`, size presets, and a `textStyle()` helper). Typography-related UI assets added under `src/assets/svg/ui/`: 11 storybook-style `tile_*` icons (Hub tile differentiators), `icon_speaker` (replay/speaker control shared by the speech-driven games), and `sleep_zzz` (Pop & Freeze sleep glyph). Preload SVG count 105 → 118.

> **2026-08-11 — Design Update (Glyph Font Consistency — Baloo 2):** The 38 glyph SVGs (26 letters, 10 numerals, 2 First Sounds accents) now declare `font-family="'Baloo 2', Arial, Helvetica, sans-serif"` (was Arial-only) so Phaser rasterizes learning-content glyphs with the bundled Baloo 2 font on every device — resolving the accepted known issue "Letter and numeral artwork uses the system font (per product decision), so glyph rendering varies slightly across devices". `src/utils/fonts.ts` adds `ensureGlyphFontLoaded()` (no-throw, 2.5s timeout race, guards missing `document.fonts`) and `BootScene.create()` (now async) awaits it before `this.scene.start("Preload")` — the font must be ready before Preload rasterizes the SVGs; on any failure the Arial fallback renders identically to the pre-fix look. Styling contract unchanged (bold 400px, `#2B6CB0` fill, `#2D3748` 14px stroke, `paint-order="stroke fill"`, centered 256/256). Regression guards: `src/__tests__/assets/letterNumeralFonts.test.ts` (114 assertions across all 38 SVGs), `src/__tests__/utils/fonts.test.ts` (6 tests), BootScene async-boot coverage in `navigation.test.ts` / `firstWordsIntegration.test.ts`. Full suite 62 files / 1467 tests green; Biome clean; zero new assets/dependencies (Baloo 2 already bundled since 2026-08-05).

### Phaser Config (`main.ts`)

> **Note:** Phaser 4 is a major version upgrade from Phaser 3. Verify API compatibility during implementation — some class names, method signatures, or behaviors may have changed. Refer to [Phaser 4 docs](https://docs.phaser.io/) for the latest API.

- **Resolution:** 1024×768 landscape base
- **Scale Mode:** `Phaser.Scale.FIT` + `Phaser.Scale.CENTER_BOTH` — dynamic centered letterboxing
- **Physics:** Arcade Physics, gravity y:0 (top-down/2D, no platformer physics)
- **Scenes:** 26 scenes (Boot, Preload, Hub, 23 game scenes)

> **2026-08-02 — Design Update (Bundle Code Splitting):** Game scenes are lazy-loaded via runtime registration. `src/scenes/sceneRegistry.ts` maps each game scene key to a dynamic-import loader and exposes `ensureSceneLoaded(scene, key)` (no-op if already registered, else `import()` + `scene.add(key, SceneClass)`); HubScene awaits it before transitioning into a game. Phaser 4.2.1 does **not** support dynamic-import lazy loaders in the `scene` array — functions there are invoked with `new` (constructor form only, no promise handling in `SceneManager`). Shell scenes (Boot/Preload/Hub) remain statically registered in `main.ts`. Rollup hoists shared modules into shared chunks automatically; no `manualChunks` config.

> **2026-08-08 — Design Update (Game Scene Scaffold Extraction):** All 13 game scenes now extend the shared abstract base `src/scenes/GameSceneBase.ts` (`GameSceneBase extends Phaser.Scene`, constructor takes the scene key). The base owns the duplicated per-scene skeleton: `createBackButton()` (text "← Back" + 96×96 hit area + `ParentLock` hold-to-exit transitioning to Hub + press feedback), `createCornerMascot()` (Professor Hoot bottom-right), `createProgressDots(count)` / `fillProgressDot(index)` (top-of-screen dots, pop tween, reduced-motion aware; `count` parameterized — 6 default games, 5 Musical Memory, 3 Shape Sorter/Animal Trace, 0 for Shadow Match/Big Small/Pop Freeze), `completeGame(gameId)` (win SFX, mascot big cheer, `createWinCelebration`, first-completion sticker award + reveal animation with the key derived from `gameId` via `stickerKeyFor` (`-` → `_`), 3s `AUTO_RETURN_DELAY` auto-return to Hub carrying `{justEarned}` when earned), `registerShutdownCleanup()` (destroys parentLock/mascot/speaker on scene `shutdown`), and shared protected constants (`NEXT_ROUND_DELAY` 700, `AUTO_RETURN_DELAY` 3000, `WIGGLE_*`, `OUTLINE_WIDTH`, `PROGRESS_DOT_*`, `DOT_POP_*`, `STICKER_*`, `WIN_TWEEN_DURATION`, `SUCCESS_COLOR`, `CARD_BG_COLOR`, `OUTLINE_COLOR`, `SPEAKER_OFFSET`). Subclasses keep their per-game mechanics (rounds, cards, drag, scoring, Arcade physics) and may redeclare protected constants to override defaults (e.g. `ShapeSorterScene`: `PROGRESS_DOT_Y` 100 / `RADIUS` 18 / `SPACING` 64, `DOT_POP_REDUCED_SCALE` 1.15, `DOT_POP_DURATION` 220 / `REDUCED` 140, `NEXT_ROUND_DELAY` 1200). `progressDots` is intentionally reassignable so scenes can reset the array on `create()` relaunch (Shape Sorter, Pattern Builder). `sceneRegistry.ts` unchanged — all 13 loaders still map to the same scene classes. Test coverage: `src/__tests__/scenes/gameSceneBase.test.ts` (11 tests); full suite 46 files / 1112 tests green; Biome clean. Zero user-visible behavior change.
- **Input:** Touch-first, single-finger interactions

> **2026-10-27 - Design Update (Hub Idle Chunk Prewarm):** The Hub now warms the 22 lazy game-scene JS chunks while a child idles, so a tap can find its chunk already imported. `src/game/hub/prewarm.ts` is a self-contained engine: exactly one chunk import in flight at a time, one per idle slot (`requestIdleCallback`, with a 16 ms `setTimeout` fallback), imported keys skipped without consuming a slot, rejected imports swallowed and left unmarked so the next pass retries them, and `cancel()` discarding an in-flight result. It imports nothing — no storage, no Phaser, no scene registry — and it imports chunks only; registration stays tap-driven, so `ensureSceneLoaded` and `loadSceneWithRetry` are unchanged. `recencyFirstOrder` sorts the active profile's games by `lastPlayedAt` descending (never-played games last, in grid order). The Hub wiring (`HubScene`) arms the pass 1200 ms after the entrance settles, alongside `scheduleIdleAttract()`, and reconciles it through one `syncPrewarm()` point gated on three conditions — the play-time lock (`timeUp`), a launch in flight, and `document.hidden` — called from create, the visibility handler, the play-time refresh, a profile switch, and a failed launch; a tap calls `cancelPrewarm()` **before** awaiting the scene load, so the tap always wins. `prewarmImported` is shared across visits while `create()` cancels, so a reused scene instance never inherits the previous visit's pass. Measured (dated verdict in `docs/perf-baseline.md`): a tap whose chunk is already imported costs **27.2-64.9 ms** against a 400 ms budget, while a cold tap is unchanged (no regression on the tap path) and still over budget in the worst case; at a 2 s settle 8 of 15 taps were warm, at 6 s all 15. Headless Chromium starves `requestIdleCallback` once Phaser's loop runs, so any re-measurement must run headed.

> **2026-10-27 - Design Update (Hub Idle Art-Queue Prewarm):** The Hub now rasterizes the 22 games' SVG art groups into the shared game-wide `TextureManager` while a child idles, beside the idle chunk imports — so a tap can find both its chunk already imported and its art already rasterized. `src/game/hub/prewarm.ts` gains the art half of the engine: `ART_KEYS_BY_GAME` (key-plus-texture-tier pairs transcribed from each scene's declared art groups, shell-owned `tile_*`/`sticker_*` excluded; key-only strings, so no SVG markup enters the shell entry), `artKeysInRecencyOrder` (recency-first flattening with cross-game dedupe, grid-order fallback), and `startArtPrewarm` (one raster per idle slot, order recomputed from `getProgress()` every tick, present keys skipped without consuming a raster, per-key failures swallowed into a pass-local set for next-pass retry, `cancel()` discarding the in-flight outcome — the tap path's placeholder covers a missed key exactly as without prewarm). `HubScene` resolves groups through `ART_GROUP_LOADERS` (one dynamic `import()` per art group, so the markup ships in lazy chunks — pinned by a source-guard test) and `ART_GROUPS_BY_GAME`, queues `load.svg(key, toDataUri(svg), tierSize)` plus `load.start()` settling on the loader's `complete`/`loaderror`, and discards post-cancel/shutdown/tap resolutions through a per-pass generation id. Both passes share the single 1200 ms post-entrance timer, the three gates (play-time lock, launch in flight, hidden tab), and the cancel/restart lifecycle; the art cue module is never imported during idle, and a fully warmed game queues zero art keys in `preload()`, so the unchanged `GameSceneBase` show-then-clear cue wiring takes the cue down on `create` before it can paint. TDD §4.8 walks through the technique. No new runtime dependencies (still `phaser` only); shell entry stays under the 200 kB `validate-bundle` gate (green in this phase's gate run). Dated verdict in `docs/perf-baseline.md`.

> **2026-10-27 - Design Update (Dependency Majors):** Five dev-dependency majors/minors landed — `@biomejs/biome` 2.5.5 → 2.6.3, `vite` 8.1.5 → 8.3.5, `vitest` + `@vitest/coverage-v8` 4.1.10 → 5.0.5 (exact pair), `happy-dom` 18.0.1 → 21.0.4, and `vite-plugin-pwa` 1.3.0 → 2.0.0 (`workbox-window` stays ^7.4.1) — with the full 8-command verification gate green throughout and zero production-code change. Vitest 5's `clearMocks: true` default (call history cleared before every test, implementations kept) is embraced with no escape hatch in `vite.config.ts`; the full suite passed its first vitest 5 run with zero test-file changes. The count-drift guard is kept honest via `--no-staticParse`: vitest 5's `list` AST-parses files by default and silently drops the 305 dynamically registered tests. happy-dom 21's CSS/IFrame-loading default-off (SSRF prevention) was audited: zero suites needed a re-enable, and the suite runs markedly faster (~13–16 s vs ~32–37 s). vite-plugin-pwa 2.0 needed zero config adaptation — precache byte-equivalent at 54 entries / 1,720.45 KiB (validate-pwa 16/0, 42/42 chunks precached). Node 24.16 local + CI Node 22 satisfy vitest 5's ≥ 22.12 engine requirement.

> **2026-10-26 - Design Update (Docs Truth Pass + Count-Drift Guard):** The living documentation now states the current suite truth - README, the TDD and the perf baseline all read **125 files / 2,729 tests** (coverage snapshot 97.82/91.96/96.77/98.74, verified 2026-10-26), the README's structure tree reflects 17 components (`GameLoadCue` added) and 34 game modules (`random.ts`), and `docs/roadmap.md`'s check line reads 2026-10-26. The drift can no longer recur silently: `scripts/validate-docs.js` gained `checkTestCounts`, which derives the true numbers from one collect-only `vitest list` run and fails any suite-count claim in the three living docs that disagrees with it - proven by a recorded mutation. Coverage percentages stay dated snapshots by agreement (deriving them live would cost a full coverage run inside a docs validator). Historical records (`docs/release-checklist.md`) are deliberately untouched.

> **2026-10-26 - Design Update (Scene RNG Seam):** All 22 game scenesnow hold `protected readonly rng` from a trailing constructor parameter (`GameSceneBase(key, rng = Math.random)`; Phaser instantiates scenes with zero arguments — `SceneManager.js:663` — so production keeps `Math.random`). `GroupMathConfig.buildPlaythrough` widened to `(shift, rng?)` with the call site passing `this.rng`; every builder call site forwards `this.rng` in the builder's real parameter position — including `storyOrderLogic.buildPlaythrough(rng, shift)`, which stays rng-FIRST for `StoryOrderScene` call compatibility (the one deliberate exception to the trailing-rng convention). All 52 `vi.spyOn(Math, "random")` sites in `src/__tests__/scenes` migrated to seeded construction with `mulberry32`; 27 `(AC-1)` two-construction cases cover all 22 scenes; the FR-6 scene carve-out is retired from the shared-random-helpers spec. Zero kid-visible change. Suite 125 files / 2,729 tests.

> **2026-10-25 — Design Update (Shared Random Helpers):** All game-logic randomness now routes through one module, `src/game/random.ts`, which exports the `Rng` type (`() => number`) and a single `shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[]` — a copy-not-mutate Fisher-Yates whose generator defaults to the platform source and whose contract is `[0, 1)`. The five byte-identical private copies (in `animalTraceLogic`, `bigSmallLogic`, `popFreezeLogic`, `shadowMatchLogic`, `shapeSorterLogic`) are deleted; `shapeSorterLogic` stops being an accidental randomness hub, so the 13 modules and `ShapeSorterScene` that imported `shuffle` from it now import from `./random` (the scene keeps `generatePlaythrough`/`isMatch`/`ShapeType`; `patternBuilderLogic` keeps `ALL_SHAPES`/`ShapeType`). Every random-dependent export across the 21 per-game logic modules takes a trailing optional `rng: Rng = Math.random` and threads it into every internal draw, including the nested builders a scene calls (e.g. `selectToys(rng)` → `createBoxes(factors, rng)`); `feelingsFacesLogic` and `storyOrderLogic` keep their exact same-seed sequences by delegating their private `shuffleWith` bodies to the shared helper with the ladder draw order preserved. The seam deliberately stops at the logic boundary — scenes still pass `Math.random` explicitly (`StoryOrderScene`) or leave the default, and cosmetic `completionEffect` confetti is untouched. Tests now draw determinism from one shared `mulberry32(seed)` helper in `src/__tests__/helpers/randomHelper.ts` instead of two hand-rolled PRNGs and global `Math.random` spies; the only remaining spies are scoped default-wiring assertions (in `random.test.ts`) plus the scene-level flow-suite stubs, which are annotated as the documented exception. `shapeSorterLogic.generatePlaythrough` carries the seam too, as a trailing `rng: Rng = Math.random` (the review round added it, since inheriting the shuffle default left the platform source reachable); `storyOrderLogic.buildPlaythrough` is the one rng-**first** signature, kept that way for `StoryOrderScene`'s existing call. Shell entry 138.7 kB ≤ 200 kB gate; suite 123 files / 2,691 tests, coverage 97.82/91.84/96.77/98.74. Zero kid-visible behavior change.

> **2026-10-25 — Design Update (Storage Schema Version):** The persisted v2 payload now carries a top-level `schemaVersion` field, stamped by the single write path (`saveV2` spreads it in from a `SCHEMA_VERSION = 1` constant). The read path classifies every stored payload before normalising: field missing → implicit version 1 (served, stamped on the next write); `1` → known; any other number → unknown, which is **write-protected** — the raw `localStorage` bytes are never modified or removed, fresh defaults are served from memory, session mutations stay in memory and are discarded on reload (a deliberate trade: a future version's data must survive a read by this build, and losing one session's in-memory mutations is the cheaper failure; the `v2Cache` memo is keyed by the raw string so it can never overwrite protected bytes); a non-number value (`"1"`, `null`) takes the existing corrupt path. Migrations are minimal: a per-version migrate step from the stored version to the current one with no speculative registry — version 1's step, `migrateFromVersion1()`, is the identity and stands as the template. The legacy compatibility pair `load()`/`save()` is retired: `hasSticker`/`getSettings` read through the granular path, six test files that imported `load` moved to the granular API with assertions unchanged, and `AppStorage` survives only as the one-time v1→v2 migration input type that `migrateV1()` consumes (the v1 key and `readV1()` are untouched — migration still works and the key is never deleted). TDD §6.5 documents the classification table; roadmap's schema-version Known Issue and Future-Work item are resolved. Shell entry 142.0 kB ≤ 200 kB gate. Suite 121 files / 2,673 tests, coverage 97.83/91.62/96.78/98.75; `storage.ts` 99.12/90.62/100/98.88. Zero kid-visible behavior change; existing installs keep every byte of data.

> **2026-10-25 — Design Update (Drag-Board Consolidation):** All five drag games now route their piece lift, slot registration, drop resolution and wrong-answer movement through the shared `src/game/dragBoard.ts` shell. The shell was generalized first: a piece's `container` field accepts any draggable satisfying the `DragTarget` capability set (`src/utils/dragJuice.ts` — transform + drag lifecycle + owning scene), so both a plain `Phaser.GameObjects.Image` and a `Container` qualify, and `addSlot(x, y, capacity)` takes `"single"` (the default — the exact one-piece occupancy Number Order and Story Order rely on) or `"multi"` (drop-ordered occupants; Big & Small's two toy boxes are the first multi consumers). `ShapeSorterScene`, `ShadowMatchScene` and `BigSmallScene` were rebuilt on the board at strict kid-visible parity: wrong drops bounce home at the shell's 300 ms (180 ms reduced-motion) defaults — each scene's local `BOUNCE_*` copies are deleted — correct answers keep their scene-owned reactions (splash/ray, shadow-stamp pulse, shrink/lid-wiggle/bump) behind board callbacks, the `dragJuice` helpers stay scene-called as before, and placed-correct pieces lock; each adopting scene resets `inputLocked = false` at board construction (the hand-rolled wiring never consulted the lock, so this keeps a relaunched session playable under the board's `isLocked` contract). Wrong-answer behavior and validation-timing policies are unchanged per game (all three adopters are `bounce-home` + `per-drop`). Shell entry 138.4 kB ≤ 200 kB gate; `dragBoard` lazy chunk 5.87 kB. Suite 121 files / 2,661 tests, coverage 97.83/91.41/96.79/98.76. Zero kid-visible behavior change (behaviour parity was the track's acceptance bar).

> **2026-10-21 — Design Update (Drag-Board Shell Unification):** The two drag games now share a parameterized ordered-drag-board shell: `src/game/dragBoard.ts` owns slot/drop-zone registration, hover detection, `snapToSlot` wiring over `src/utils/dragJuice.ts` (slot↔slot swap, tray↔slot displacement), a tap-vs-drag distance threshold with an optional tap-withdraw policy, and per-game policies — wrong-answer behavior (`bounce-home` for Number Order vs `retry-in-place` for Story Order) and validation timing (per-drop vs round-full with a signature guard that auto-clears when the board stops being full). `NumberOrderScene` (441 → 304 L) and `StoryOrderScene` (385 L) delegate all of that scaffolding to the shell and keep their own art, narrator and round content; Number Order keeps `dragDistanceThreshold: 0` so its (previously unreachable) tap-to-return branch stays exactly as it was. Wrong-answer reactions are also shared now: `GameSceneBase` gains `protected reactWrong(targets?)` (gentle `sfx_incorrect` tone + `recordWrong` + mascot nod + optional reduced-motion-aware wiggle over the existing `WIGGLE_*` constants); Shape Sorter, Shadow Match, Big vs Small, Musical Memory, Build the Word and Memory Match route their wrong taps through it (Animal Trace and Pop & Freeze have no wrong-answer path by design; Big vs Small's box-lid wiggle stays local — different constants, correct-drop feedback). Feelings Faces / Number Order / Story Order keep their `onWrong()` overrides. The `artDeclarations` test guard gained a `NON_ART_GAME_MODULES` exclusion for `dragBoard` (interaction shell, no texture keys). Shell entry 130.1 kB against the 200 kB gate; `dragBoard` ships as a 4.03 kB lazy chunk. Suite 112 files / 2,377 tests, coverage 97.78/90.88/96.52/98.63. Zero user-visible behavior change.
> **2026-10-21 — Design Update (Hub Grid Decomposition):** `src/game/hubGrid.ts` (773 → 200 L) is now a thin orchestrator — it owns `HubGridDeps`, the object lists, input wiring (`wireSwipeGestures`), viewport classification and the build/destroy lifecycle, and delegates everything else to a new `src/game/hub/` module family: `hubGridConstants.ts` (shared layout/entrance/paging constants), `gridLayout.ts` (wide-grid geometry + entrance pop/breathe, no runtime Phaser import), `pageBoard.ts` (paged board: `SwipeGesture` state machine, swipe region, page-dot math, slide tweens, viewport classification), `stickerShelf.ts` (shelf placement, dashed empty-slot ring, sparkle/burst/just-earned animations, slot + thumbnail creation), `timeUpDim.ts` (time-up lock/restore over a structural tile surface) and `gridBuilder.ts` (wide/paged construction, teardown, page-dot creation, shelf rerender, page-flip slide). `hubPaging.ts` and `hubTiles.ts` are reused unchanged; `HubScene` still imports only `hubGrid.ts` and its public surface is unchanged. Approved cleanups: 2 named constants (`BOB_SETTLE_DELAY`, `PAGE_DOT_COLOR`), 2 test-confirmed dead-code removals, ~10 comment-accuracy edits; renames confined to moved code. Suite 116 files / 2,429 tests (18 new module tests), coverage 97.88/91.52/96.42/98.67. Zero user-visible behavior change.
> **2026-10-21 — Design Update (Audio Variety & Feedback Depth):** Each game now has its own sonic identity for the feedback trio (correct / incorrect / win). New pure module `src/game/audioIdentity.ts` holds a central `AudioIdentity` table for all 22 `GAME_REGISTRY` gameIds — pitch offset (±5 semitones), timbre (waveform), tempo (0.75–1.5 spacing/duration multiplier) and per-cue melodic contour (±12 st from each cue's anchor) — plus a documented `DEFAULT_IDENTITY` that reproduces today's trio voice exactly (pinned by a fixed-point test). The `AudioManager` gains a game-context API (`setGameContext(gameId)` / `clearGameContext()`): the trio synth voices notes through the resolved identity (anchor × 2^((n+pitch)/12), tempo scaling spacing + durations, optional waveform via a new defaulted `playTone` param), while `pop`/`wake`/`sticker`, BGM, ducking and the visibility policy are untouched. `GameSceneBase` registers the context from its constructor scene key and clears it on scene shutdown (`events.once('shutdown')`), making all 22 games identity-aware with zero per-scene edits. No-fail guard: `descendingContour` keeps the incorrect cue a gentle descending tone for every identity; budget guard: `winTempoForBudget` clamps every win cue to the 300–800 ms celebration window. Identities are formula-derived and user-audited via a dev-server listen pass — accepted as-is, defaults final. Suite 117 files / 2,463 tests (+34), coverage 97.88/91.51/96.47/98.68; shell 134.3 kB ≤ 200 kB gate.
> **2026-10-20 - Design Update (Shared Choice-Round Shell + Audio Focus):** The 22 game scenes now sit on two shared abstract bases below `GameSceneBase`: `src/scenes/ChoiceRoundScene.ts` (round prompt + card grid + correct/wrong/advance loop, including the 700 ms advance, progress-dot fill, success flash and reduced-motion wiggle) and `src/scenes/GroupMathScene.ts` (two dot-group prompt cards + an equation row with a plus/minus cue, itself below `ChoiceRoundScene`). Fourteen choice games use them: Alphabet, Word Match, How Many?, First Sounds, More or Less, Odd One Out, Color Match, Decode It, Number Order, Pattern Builder and Feelings Faces directly, plus Add It Up and Take Away through `GroupMathScene` (each is now a ~25-line config subclass; their scene keys, `gameId`s, sticker keys and spoken rules are unchanged). Story Order joined later: it extends `ChoiceRoundScene` for the shared round loop but keeps its own drag board and reports a whole-strip answer through `resolveWholeRound`. `src/components/RoundNarrator.ts` is the single prompt narrator: it owns the replay glyph and, for the rule-line games, the centred caption line - created by `GameSceneBase.createRoundNarrator` / `createSpokenInstruction`, spoken once per round, replayable on tap, dimmed when SFX is off or speech is unavailable. `GameSceneBase`'s `speaker` accessor delegates to the narrator, and no scene constructs a `SpeakerButton` any more. Feelings Faces' caption fallback (unknown-until-`voiceschanged`, settled-empty decision, displayed-round re-evaluation, no re-speak on flip) moved into the narrator unchanged. **Audio focus** is owned by the `AudioManager` singleton and wired once in `init()`, never per scene: it subscribes to `onSpeechLifecycle` and ducks the BGM to `BGM_VOLUME x 0.08` over a 120 ms ramp on `speech:start`, restoring on `speech:end`/`speech:error`, on a 15 s watchdog (re-armed while `speechSynthesis.speaking` is still true), on `destroy()`, and on either settings toggle - a ducked level is never persisted and the settings schema is unchanged. `document.visibilitychange` pauses the BGM (remembering whether it was really playing), cancels in-flight speech and releases the duck; on return it resumes only if it had been playing and BGM is still enabled. Play-time accrual follows the same rule: `src/game/playTimeLogic.ts` banks visible milliseconds, adds `pausePlaySession()` / `resumePlaySession()`, and attaches the visibility watcher in `startPlaySession()` / detaches it in `endPlaySession()`, so hidden minutes never count toward a profile's daily budget on any scene, not just the Hub, and repeated hide/show cycles bank each visible slice once. Both behaviours stay inert where `document.visibilityState` does not exist (older WebViews, non-DOM hosts).

> **2026-10-20 - Design Update (Story Order and in-chunk game art):** Game 22, Story Order, adds narrative sequencing: 6 rounds of three shuffled panels dragged into three slots marked only by 1/2/3 pips, drawn from an 8-story pool split into four obvious and four subtle transformations (easy-first, fixed ladder, no adaptive shift). Pure logic in `src/game/storyOrderLogic.ts` (`STORY_POOL`, `buildRound`, `buildPlaythrough`, `isCorrect`, injectable RNG, reshuffle guard plus a one-step rotation for a degenerate RNG). `src/scenes/StoryOrderScene.ts` extends `ChoiceRoundScene` for the shared round loop and reports a whole-strip answer through `resolveWholeRound`; unlike Number Order, a wrong strip keeps every panel in place and unlocks the board so one panel can move and retry, and a `key|key|key` signature stops a re-validation loop. **Art placement changed with this game.** The 24 panel illustrations live in `src/assets/svg/stories/` but are imported only by `src/game/storyOrderArt.ts`, which the scene rasterizes inside its own `preload()`; boot preload therefore rises 176 -> 178 (tile + sticker only) instead of carrying ~20 kB of panels. `src/utils/svgDataUri.ts` now owns the SVG-to-data-URI helper for both boot art and in-game art, and `scripts/render-svg-contact-sheets.mjs` gained a `stories` category. Shell measured 193.4 -> 195.4 kB against the 200 kB `validate-bundle` gate; the game chunk is 33.4 kB and contains all 24 panel keys.
- **Audio:** Web Audio API for synthesized tones and SFX, HTML5 Audio for the MP3 BGM only
- **Motion:** All juice animations respect `prefers-reduced-motion` via `utils/motion.ts` (reduced amplitudes/durations; loops like breathing/drift disabled)

### TypeScript (`tsconfig.json`)

- **target:** ES2023+
- **strict:** true
- **moduleResolution:** bundler (Vite-compatible)
- **types:** includes vitest/globals for test type support

### Biome (`biome.json`)

- **Formatter:** 2-space indent, double quotes, semicolons
- **Linter:** Recommended ruleset
- **Assists:** organizeImports enabled

### Playwright (`playwright.config.ts`)

- **Scope:** `e2e/` only — the browser layer, run as its own CI jobs and deliberately outside `verify_phase` so the phase gate stays fast; Chromium runs the full 26-test/19-file roster, while WebKit, Firefox and mobile Chromium run the same 8-test/6-file core smoke
- **Runner:** `@playwright/test` 1.65.1 with bundled Chromium 159.0.8154.6, Firefox 159.0 and WebKit 27.2; `playwright-core` also drives the pre-existing `scripts/validate-boot.js` smoke check
- **Projects:** `chromium` (desktop 1280×720, ignores `e2e/smoke/**`), `webkit` and `firefox` (desktop 1280×720 engine proxies), and `mobile-chromium` (844×390, `isMobile: true`, `hasTouch: true`); emulated touch and bundled engines are not physical iOS/Android/Fire-tablet validation
- **Server:** a per-run managed `vite preview` on `http://127.0.0.1:<port>` — the port is probed free at config load (or taken from a valid `E2E_PORT`) and served with `--strictPort` and `reuseExistingServer: false`, so concurrent runs in different worktrees never share or collide on a server; pinned to `--host 127.0.0.1` because `localhost` resolves to `::1` first on Windows; `E2E_BASE_URL` selects external mode (no managed server)
- **Workers:** 3 locally and 2 in CI, `fullyParallel: false` so the file is the parallelism unit; every test gets a fresh browser context, so the preview is the only shared state
- **Retries and evidence:** 0 locally; CI is configured for 2 with a trace on the first retry, but `scripts/playwright-matrix-evidence.js` rejects every retried, flaky, skipped, unexpected or wrong-project result and records exact engine version/profile, attempt count and duration
- **CI gate:** the existing required `Browser Journeys` rollup depends on Quality Gates, the two Chromium shards and the three-engine `e2e-matrix` (the e2e jobs themselves start immediately, without needing Quality Gates); any failed engine fails the rollup. Track-PR CI is the authoritative first-attempt proof
- **Budget:** full Chromium measured 26/26 in 3.8 min locally on 2026-11-25; each matrix smoke measured 8/8 in 1.8–2.3 min. CI keeps the 15-minute job bounds
- **Observation seam:** a read-only bridge installed only under `?e2e=1` (`src/game/e2eBridge.ts`) — no `node:fs`, no test-only build, so the artifact CI tests is the artifact that ships

> **2026-11-25 — Design Update (Browser Compatibility Matrix):** The full journey roster remains Chromium-only, while WebKit, Firefox and mobile Chromium run six shared smoke files covering boot, all 24 launches/returns, three speech rounds, three drag rounds, earned-sticker reload persistence and offline relaunch. The smoke exposed and fixed three real portability defects: WebKit boot crashed when `AudioContext` was absent, Firefox high-refresh holds exhausted a frame-only deadline before Phaser's smoothed three-second timer, and Hub prewarm could race a game preload into duplicate texture ownership. The fixes degrade audio silently, wait for actual hold state with canvas-liveness/90-second backstops, and share texture reservation/release between game preload and idle prewarm. No dependency, save-schema, asset or game-rule change. First-attempt local proof: Chromium 26/26, WebKit 8/8, Firefox 8/8, mobile Chromium 8/8, zero retries. Real-device HTTPS/PWA/audio/first-tap checks remain the manual release gate.

> **2026-11-07 — Design Update (Browser Journey Layer):** The project's first browser-level tests. Playwright drives the built `dist` through `vite preview` and plays the game with real pointer input: boot, all 22 launches, three rounds on each of six mechanic families, the sticker award, the parental gate (3 s hold vs 1 s press), settings persistence across reload, the daily cap, and an offline relaunch from the service worker. A query-gated read-only bridge (`window.__abyE2E`) publishes scene key, profile/sticker counts, round index, round geometry, hub tiles, hub toast, hub readiness, settings rows and play-time state; without `e2e=1` it does not exist. Running it found five defects invisible to every other gate — `roundIndex()` counting dot alpha, the offline toast swallowing the first tap, the hub ignoring input during its entrance, readiness sampled mid-rebuild, and a held back button delivering the child's first tap to the profile chip (a shipping bug, fixed). Proof of teeth: shrinking one tile's hit area to 1x1 turned three journeys red while check, typecheck, 2,881 unit tests and the build stayed green. Ten consecutive runs at 3.07-3.10 min, retries 0.

## 4. Screen Orientation

- Phones: `screen.orientation.lock('landscape')` called on BootScene with catch fallback
- PWA manifest declares `orientation: "landscape"`
- Tablets: landscape assumed as natural orientation

## 5. localStorage Schema

**Key:** `abby-little-lab:v1`

```typescript
interface AppStorage {
  stickers: {
    [gameId: string]: {
      earned: boolean;
      earnedAt: string | null; // ISO timestamp
    };
  };
  settings: {
    bgmEnabled: boolean;
    sfxEnabled: boolean;
  };
}
```

**Game IDs:** `shape-sorter`, `animal-trace`, `pop-freeze`, `shadow-match`, `musical-memory`, `big-small`, `pattern-builder`, `alphabet-match`, `word-match`, `word-builder`

> **2026-08-04 — Design Update (Multi-Kid Profiles):** Storage moves to schema **v2** (key `abby-little-lab:v2`) to support up to 4 kid profiles, each with its own sticker collection. The **public facade API is unchanged** — `load()`/`save()`/`earnSticker()`/`hasSticker()`/`getSettings()`/`updateSettings()`/`resetProgress()` now transparently operate on the **active profile** (stickers) and the **global settings** (BGM/SFX stay device-level, unchanged). `resetProgress()` clears the active profile's stickers only. Migration: on first v2 load, an existing v1 save becomes profile `p1` (default avatar `cat`) with settings preserved; the v1 key is read but never destroyed (additive migration, safe rollback). Fresh installs auto-create `p1` so gameplay is immediately available. New functions: `getProfiles()`, `getActiveProfile()`, `addProfile(avatarId)` (new profile becomes active), `deleteProfile(profileId)` (active falls back to first remaining; last deletion recreates a fresh default), `switchProfile(profileId)`, `getAvailableAvatars()`. Avatars are textless animal picks reusing existing textures — `cat`→`animal_cat`, `dog`→`animal_dog`, `pig`→`animal_pig`, `frog`→`frog_red`, `duck`→`sm_duck`, `bear`→`toy_teddy_bear` (zero new SVG assets); each avatar is usable by one profile only. Pure logic (migration, CRUD, per-profile sticker backfill) lives in `src/game/profileLogic.ts`; `src/utils/storage.ts` stays a thin persistence facade. Old v2 saves migrate automatically via the same per-key merge pattern (each profile's stickers backfilled per game id).
>
> **Status: IMPLEMENTED (2026-08-04).** UI: `HubScene` renders a 96×96 touch-target avatar chip (top-left) that opens a textless profile picker (≥96px avatars, active scaled 1.15×, tap switches and re-renders the sticker shelf, overlay tap closes without switching); `SettingsPanel` (panel height 500→560) gains a parental-gated **Profiles** row opening a manager overlay — one row per profile (96px avatar + two-step-confirmed Delete), an Add Profile row of unused avatars (100px hit targets), a "Profile limit reached" state at 4 profiles, and overlay refresh after add/delete. Both Hub shelf and settings stay in sync through the existing `onProgressReset` callback.

> **2026-08-05 — Design Update (Play-Time Limits):** Each profile gains a daily play-time budget — `playTime: { limitMinutes: number | null, usedMinutes: number, lastUsedDate: string }` (additive v2 field; `null` = unlimited, off by default). `lastUsedDate` is a local "YYYY-MM-DD" key; usage resets to zero when the day changes. Pure logic in `src/game/playTimeLogic.ts` (`todayKey`, `createDefaultPlayTime`, `normalizePlayTime`, `getRemainingMinutes`, `isLimitReached`, `isNearLimit` (default 5-min threshold), `addPlayTime`, `setLimit`); `normalizeV2`/`migrateV1` backfill the field per profile (same per-key merge pattern as stickers — no storage key change, old saves migrate cleanly). New facade functions in `src/utils/storage.ts`: `getPlayTime(profileId?)` (normalizes, day-rollover aware), `setPlayTimeLimit(profileId, minutes|null)`, `recordPlayTime(profileId, minutes)`.
>
> **Status: IMPLEMENTED (2026-08-05).** Settings → Profiles Play Time chip (Off/15/30/45/60 cycle), Hub session accounting (startPlaySession on tile tap → endPlaySession/recordPlayTime on return), Time's Up state (dimmed + locked tiles, moon badge, mascot wave), hint arc (cool/warm at ≤5 min, hidden when no limit), pre-game nudge (2s hourglass overlay), live refresh on profile switch / settings change.

> **2026-08-08 — Design Update (TTS Voice Selection):** Device-level TTS voice preference addressing known issue "TTS voice availability varies by device/OS". `Settings` gains `preferredVoiceURI: string | null` (additive; `null` = browser default, off by default; v1/v2 saves migrate via the existing additive merge). Pure logic in `src/game/voiceLogic.ts` (`availableVoiceOptions(voices)` — "Default (device)" first, then all installed voices sorted by lang/name, no en-US gate; `resolveVoice(voices, uri)` — `null` fallback when URI missing or voices unavailable). `src/utils/speech.ts` gains `setPreferredVoiceURI(uri)`; `speakText` assigns `utterance.voice` via `resolveVoice(speechSynthesis.getVoices?.(), preferredVoiceURI)` — best-effort, never throws, silent fallback. `BootScene.create()` syncs the stored preference at startup so all 7 speech-driven scenes inherit it before any prompt. UI: `SettingsPanel` (panel height 560→640, rows re-spaced 185/245/305) gains a Voice chip row ("Voice: <label>", cycles Default → installed voices with 24-char truncation, persists via `updateSettings`, ≥64px hit areas) + Preview button speaking "Hi! I can talk." honoring the SFX toggle; a `voiceschanged` listener refreshes the chip when voices load late (removed on destroy). Tests: voiceLogic 100%, BootScene 100%, SettingsPanel 98.7% lines; full suite 1176.
>
> **Status: IMPLEMENTED (2026-08-08).** Feature complete; device-testing-checklist.md gained 10 TTS voice selection rows for the v1.12.0 release pass.

> **2026-08-27 — Design Update (Adaptive Difficulty — Numeracy Four):** The four early-numeracy games (How Many?, More or Less, Add It Up, Take Away) gain per-profile adaptive difficulty: at each playthrough start the easy-first ladder `[1,1,2,2,3,3]` may shift one band up or down from the kid's recent per-game accuracy — never mid-session, invisible to the child. New pure module `src/game/adaptiveLogic.ts` (`WINDOW_SIZE` 10, `MIN_SAMPLE` 6, `UP_THRESHOLD` 0.9, `DOWN_THRESHOLD` 0.6, `updateRecentWindow` — folds a session's {correct, wrong} aggregate trues-then-falses and trims to the last 10; `bandShiftFor` — 0 below sample floor, +1 at ≥90%, −1 below 60%, else 0; `shiftLadder` — clamps each band to 1..3, −1 → `[1,1,1,1,2,2]`, +1 → `[2,2,3,3,3,3]`). `GameProgress` gains additive `recent: boolean[]` (window folded by `recordResult` at the session flush point; cumulative counters untouched; `normalizeProgress` backfills/sanitizes missing or invalid windows as `[]` — old saves migrate on read, no storage-key change). New storage facade `getAdaptiveBandShift(gameId)` returns the shift for the active profile, 0 when the new device-level `Settings.adaptiveDifficulty` flag (default ON, normalized backfill) is off or the sample is too small. All four generators gained an optional `shift` param (default 0 = byte-identical classic ladder; per-band invariants hold — How Many? resets its per-band target pool on exhaustion so band 1 can serve 4 rounds at −1; Add It Up/Take Away pair pools suffice at every ladder). Scenes pass the shift at `create()`. `SettingsPanel` gains a third switch-toggle row ("Adaptive", persists via `updateSettings`, rows re-pitched) and the Learning Progress overlay a static muted note ("Difficulty adapts to your kid's recent answers · disable in Settings") — child UIs stay textless. Product §3.2 amended (Replay Variety "difficulty stays fixed" retired for these four games only). Tests: adaptiveLogic 15, progressLogic/window +12, profileLogic/storage settings +7, storage facade +8, four generator suites +200-samples-per-shift invariants, four scene wiring suites, SettingsPanel 74. Full suite 65 files / 1627 tests green; Biome clean; zero new dependencies/assets, preload unchanged.

> **2026-08-27 — Design Update (Adaptive Literacy & Memory — Six-Game Extension):** The adaptive ±1 band system extends from the four numeracy games to six literacy & memory games — Find the Word, Build the Word, First Sounds, Find the Letter, Memory Match, Musical Memory — reusing the existing plumbing (`adaptiveLogic`, `getAdaptiveBandShift`, the `Settings.adaptiveDifficulty` toggle) with NO new UI, storage, or toggle changes; the toggle gates the whole feature and shift 0 stays byte-identical to classic (fixture-proven). Per-game semantics: Find the Word / Build the Word — tier-split shift via `earlyCount = roundCount − 1 − shift` (−1 → all tier-3; 0 → classic `[3,3,3,3,3,4]`; +1 → two tier-4 rounds; unique targets preserved). First Sounds — uniform effective band `shiftLadder([2,2,2,2,2,2], shift)[0]`: easy drops B/P targets (7 letters), classic byte-identical, hard allows sound-confusable distractors (B/P, D/T) while visual-family exclusion always holds. Find the Letter — easy targets A–J, classic uniform A–Z, hard allows same-family distractors (C next to G/O/Q); target/choice structure unchanged. Memory Match — `buildPlaythrough(shift)` derives round bands from `shiftLadder(BASE_LADDER, shift)` mapped BandId→MemoryBand (−1 → `[easy ×4, medium ×2]`; +1 → `[medium ×2, hard ×4]`); grid/pair/pool invariants untouched. Musical Memory — start-length shift: `startLengthFor(shift)` → 1/2/3, `winLengthFor(start)` → 5/6/7; playthrough stays 5 rounds so `PROGRESS_DOT_COUNT = 5` remains exact; `MAX_RUN = 2`, no-fail replay, and `isWin`'s classic default signature untouched; the scene derives and stores the win length at `create()`. Record-path audit re-confirmed: all six scenes fire `recordCorrect()`/`recordWrong()` per tap, so windows fill from real play. Tests: per-game shift suites (word/phonics/letter/memory/frog logic) + scene wiring describes + facade contract for the six ids; full suite 1679+ green.
>
> **Status: IMPLEMENTED (2026-08-27).**

> **2026-11-07 - Design Update (Guarded Save Layer):** `src/utils/storage.ts` is now total. Every access to the store goes through `getStorage()` (returns `null` when the global is absent or refuses access) and `readStorage(key)` (reports `{ raw, failed }`, so a refusal is a distinct signal rather than an empty store), and a blocked or partitioned store never throws. `saveV2` attempts the write inside a guard: on refusal the change still applies to the session and the memo is keyed with the raw the store still holds (not the rejected JSON), so reads serve what the child just earned rather than re-reading stale bytes; the next accepted write persists the whole in-memory state and clears the flag. `isPersistenceDegraded()` exports that session flag. A refused read is **not** an empty store: `readStorage` reports `{ raw, failed }`, and while a read is failing the session is memory-only - `ensureV2` serves the memo or defaults and `saveV2` skips the write entirely, because the store may hold a save this build cannot see. Healing needs evidence: a later read that returns the raw this session last knew, or an empty store, resumes writing. The two deliberate memory-only paths — the unknown-`schemaVersion` write protection and a declined mutator — never raise it. `SettingsPanel` states the fact in one non-interactive line at `centerY - 150` while the flag is set, read once at open time, with the title, footer and eight rows unmoved. No `SCHEMA_VERSION`, key-name or shape change. Suite 133 files / 2,912 tests, coverage 97.21/91.14/96.18/98.21; `storage.ts` 99.35/92.7/100/99.21. Shell entry 153.6 kB <= 200 kB gate, 16 browser journeys in 3.6 min, boot smoke 0.98 s. Red run before the fix: 14 tests failed, every one an unguarded `DOMException` escaping into a scene.

> **2026-08-09 — Design Update (Parent Progress Insights):** Each profile gains additive v2 fields `progress: Record<GameId, GameProgress>` (`{plays, wins, correct, wrong, lastPlayedAt}`) and `activity: DayActivity[]` (`{day, plays}`, pruned to 7 days) — backfilled per profile by `normalizeV2`/`createDefaultProfile` (same per-key merge pattern as stickers/playTime, no storage-key change). Pure logic in `src/game/progressLogic.ts` (`MASTERY_WINS` 3, `ACTIVITY_DAYS` 7, `createDefaultProgress(Map)`, `normalizeProgress(Map)`, `recordPlay`, `recordResult`, `getAccuracy`, `formatAccuracyPercent`, `isMastered`, `addActivity`, `pruneActivity`, `relativeLastPlayed`); `GAME_IDS` is now exported from `profileLogic.ts`. New storage facade functions: `recordGamePlay(gameId)` (Hub tile-tap choke point, nav-locked), `recordGameResult(gameId, correct, wrong)` (wins + counters), `getProgress(profileId?)`. Scene instrumentation: `GameSceneBase` gains `recordCorrect()`/`recordWrong()` counters flushed by `completeGame()`; all 15 scenes call them at their single `playCorrect()`/`playIncorrect()` site (Pop & Freeze and Animal Trace have no right/wrong taps by design). UI: `SettingsPanel` (panel height 640→760, rows re-spaced 185/245/305/355) gains a **Progress** row opening a per-profile Learning Progress overlay (avatar-chip switcher that never changes the active profile, paged 8+7 game rows with tile icons, accuracy bar, ★ mastery star, relative last-played, 7-day bar strip, X/backdrop close, ≥64px targets). Tests: full suite 1260 (54 files); coverage 96.74/88.58/92.14/98.

## 6. Asset Pipeline

### SVG Assets
- All SVGs at 512×512px viewBox
- Loaded via Phaser's SVG loader with explicit width/height for high-res rasterization
- Shadow assets derived by duplicating paths, unioning fills, setting color to `#2D3748`

> **2026-08-01 — Design Update (Replay Variety Expansion):** Item pools expanded for replay variety — Shape Sorter 4→6 shapes (heart, crescent), Animal Trace 4→6 pairs (elephant→peanut, pig→apple), Shadow Match 6→8 objects (airplane, mushroom; rounds select a shared 6-item set for objects and shadows), Big vs. Small 4→6 toys (rocket, drum). Pop & Freeze decoy pool reuses all 6 Game 2 animals. Round sizes unchanged (3-of-6, 3-of-6, 6-of-8, 3-of-6).

> **2026-08-02 — Design Update (Pattern Builder):** Game 7 (Pattern Builder) added — a tap-to-complete pattern game reusing the six Game 1 shape SVGs (only new asset: `sticker_pattern_builder.svg`). Hub grid is now 4×2 (7 tiles); `GameId` includes `pattern-builder`. Pure logic in `src/game/patternBuilderLogic.ts` (ABAB/AABB/ABB rows, gap at end or middle, 3 unique choices, 5-round playthroughs).

> **2026-08-02 — Design Update (Find the Letter):** Game 8 (Find the Letter) added — a tap-to-match uppercase letter recognition game. New assets: 26 letter SVGs (`src/assets/svg/letters/letter_a.svg`…`letter_z.svg`, identical `#2B6CB0` fill / `#2D3748` stroke styling so recognition is shape-only) + `sticker_alphabet_match.svg` (keyed `sticker_alphabet_match` to match the shelf's `gameId.replace(/-/g, "_")` convention). New dependency: browser SpeechSynthesis (`src/utils/speech.ts` — en-US, rate 0.9, respects the SFX toggle, silent no-throw fallback). Hub grid is 4×2 (8 tiles); `GameId` includes `alphabet-match`; scene registry has 8 lazy loaders. Pure logic in `src/game/alphabetLogic.ts` (6 unique targets per playthrough drawn uniformly from A–Z, 4 unique choices per round, evaluation + win detection). Old saves migrate automatically via the per-key storage merge.

> **2026-08-04 — Design Update (First Words pool expansion):** The shared word pool grew from 9 to 18 words — 3-letter tier: CAT/DOG/PIG/CAR/OWL/SUN/HAT/BUG; 4-letter tier: FROG/BALL/FISH/BOAT/TREE/BONE/STAR/DRUM/BEAR/DUCK. 13 of 18 prompts reuse existing textures (`animal_cat/dog/pig`, `sm_car`, `frog_red`, `sm_ball`, `food_fish`, `sm_boat`, `sm_tree`, `mascot_idle`→OWL, `food_bone`→BONE, `shape_star`→STAR, `toy_drum`→DRUM, `toy_teddy_bear`→BEAR); 4 new SVGs (`items/sun.svg`, `hat.svg`, `bug.svg`, `duck.svg`) registered as `sm_sun`/`sm_hat`/`sm_bug`/`sm_duck` (preload SVG count 90 → 94). Gameplay rules unchanged (6 unique rounds with the no-shared-first-letter guard; easy-first builder with 3 words; 6 tiles with distractors). Verification also fixed a latent replay bug: `inputLocked` was not reset when WordMatch/WordBuilder/Alphabet/PatternBuilder scenes relaunch on the same Phaser instance (regression tests re-run `create()` after completion); MusicalMemory proven self-recovering because `playSequence()` re-locks and unlocks every `create()`.
>
> **2026-08-03 — Design Update (First Words):** Games 9 & 10 added — Find the Word (`WordMatchScene`, id `word-match`) and Build the Word (`WordBuilderScene`, id `word-builder`), both early-literacy games on a 9-word pool that reuses **existing** textures only (`animal_cat/dog/pig`, `sm_car`, `frog_red`, `sm_ball`, `food_fish`, `sm_boat`, `sm_tree`; 3-letter tier: CAT/DOG/PIG/CAR, 4-letter tier: FROG/BALL/FISH/BOAT/TREE). Words render by composing the already-loaded `letter_a`…`letter_z` textures (~80px/letter, card min height 160px). Pure logic in `src/game/wordLogic.ts` (6-round playthroughs with no two choices sharing a first letter — pre-reader guard; easy-first builder playthroughs — 2× 3-letter + 1× 4-letter for the default 3 words, no repeats; 6-tile letter sets with the word's unique letters + 2–3 distractors not in the word). TTS: `speakWord` (en-US, rate 0.8) added alongside `speakLetter` on a shared internal `speakText` in `src/utils/speech.ts`, still SFX-gated with a silent no-throw fallback. New stickers `sticker_word_match.svg` (CAT) and `sticker_word_builder.svg` (DOG) registered in PreloadScene (preload SVG count 88 → 90). Hub grid is 5×2 (10 tiles, `TILE_WIDTH` 160, `TILE_SPACING` 40 — 5×160+4×40 = 960 ≤ 1024, tile labels 18px); `GameId` includes `word-match`/`word-builder`; scene registry has 10 lazy loaders. Old saves migrate automatically via the existing per-key storage merge (`load()` backfills both new sticker keys).

> **2026-08-05 — Design Update (Game 11 — How Many?):** Game 11 (How Many?) added — early numeracy counting game: a large target numeral pops in top-center and is spoken aloud (SpeechSynthesis), and the child taps the object group whose count matches. New assets: 10 numeral SVGs (`src/assets/svg/numbers/numeral_0.svg`…`numeral_9.svg`, identical `#2B6CB0` fill / `#2D3748` stroke styling to the letter set so recognition is digit-shape only) + `sticker_how_many.svg` (keyed `sticker_how_many`). Preload SVG count 94 → 105. Group items reuse existing textures only (`shape_star`, `sm_ball`, `food_apple`, `food_fish`, `food_carrot`, `sm_sun`, `sm_house`, `sm_duck` — zero new object assets). Pure logic in `src/game/countLogic.ts` (6-round playthroughs, 2 rounds per progressive band 1–3 / 1–5 / 1–10 with 3/4/4 group cards; distinct-counts guard per round, exactly one group matches the target, positions and item types shuffled). TTS: `speakNumber` (en-US, rate 0.9, 0–10 word mapping) added on the shared `speakText` in `src/utils/speech.ts`, still SFX-gated with a silent no-throw fallback. Hub grid is now 5×3 (11 tiles, `TILE_WIDTH` 160, `TILE_SPACING` 40; startY = (768 − 3×150 − 2×40)/2 = 119 — sticker shelf and play-time arc verified to fit); `GameId` includes `how-many`; scene registry has 11 lazy loaders. Old saves migrate automatically via the existing per-key storage merge (`GAME_IDS` backfill covers the new sticker key).

> **2026-08-06 — Design Update (TTS & Speaker Button Fix):** Fixed two audio bugs. (1) The speaker replay button (and Hub avatar chip, profile-picker avatars, Settings Add-Profile avatars) used custom hit areas in texture-local coordinates that missed the visible icon on 512px rasterized textures — `setInteractive()` now uses the frame-based default hit area; regression coverage via `src/__tests__/helpers/hitTest.ts` (engine-accurate tap simulation). (2) iOS/WebKit silently drops `speechSynthesis.speak()` until an utterance is dispatched inside a user gesture — `speech.ts` gained `unlockSpeechForUserGesture()`, called from the Hub's first tap/pointerdown alongside `AudioManager.resume()`. `speakText` also cancels only when the engine is speaking/pending and defers the replacement utterance 100ms, avoiding the cancel/speak race where WebKit/Chromium's async cancel wipes a synchronously queued utterance.

> **2026-08-08 — Design Update (Game 13 — More or Less):** Game 13 (More or Less) added — early numeracy quantity comparison: each round shows two dot-group cards and a large arrow cue (up = MORE, down = LESS) with the comparison word spoken aloud (`speakWord("more"/"less")` at rate 0.8, SFX-gated, silent fallback, speaker replay). The child taps the group with more/fewer items. New assets: `arrow_up.svg` + `arrow_down.svg` (cue, chunky storybook arrows `#2B6CB0` fill / `#2D3748` stroke 26), `tile_more_less.svg` (two dot-cards + up arrow), `sticker_more_less.svg` (cream badge, two mini-cards + arrow). Preload SVG count 144 → 148. Item dots reuse existing textures only (`COUNT_ITEMS` from `countLogic.ts` — 8 textures, zero new object assets). Pure logic in `src/game/moreLessLogic.ts` (6-round playthroughs, 2 per band 1–3 / 1–5 / 1–10 easy-first, exactly 3 "more" + 3 "less" shuffled, distinct counts per round via `createRound(band, mode)`, `evaluateRound(round, side)` comparison evaluation). `GameId` includes `more-less`; `GAME_IDS` in `profileLogic.ts` covers the new sticker key for old saves; scene registry has 13 lazy loaders; Hub grid stays 5×3 with row 3 now holding 3 tiles (How Many?, First Sounds, More or Less — left-aligned per fill logic). Scene: `MoreLessScene` (HowManyScene layout family — 220px cards, 48px item copies in a loose 4-per-row grid, arrow cue pop-in, speaker guard during celebration).

> **2026-08-07 — Design Update (Game 12 — First Sounds):** Game 12 (First Sounds) added — early-literacy phonemic awareness: a pictured word is spoken aloud (rate 0.8, SFX-gated) and the child taps the letter card of its first sound; the correct letter is then spoken back (`speakLetter`). Word pool: curated 12-word subset of `WORD_POOL` (`CAT DOG PIG SUN HAT BUG OWL TREE STAR BALL FROG FISH`) with 9 distinct first letters (C D P O S H B F T), zero new object assets. Round logic: 3 distractor letters per round excluded by the sound-confusable pairs (B/P, D/T) and the Alphabet visual families ([C,G,O,Q], [I,L,T], [M,W] — `isConfusableWith` now exported from `src/game/alphabetLogic.ts`); 6 unique target letters per playthrough drawn uniformly from the 9. Pure logic in `src/game/firstSoundsLogic.ts` (pool derivation from `WORD_POOL`, round/playthrough generation). New assets: `tile_first_sounds.svg` + `sticker_first_sounds.svg` (letter "A" + `#68D391` sound-wave arcs in the two-pass stroked style). Preload SVG count 142 → 144. `GameId` includes `first-sounds`; `GAME_IDS` in `profileLogic.ts` covers the new sticker key for old saves; scene registry has 12 lazy loaders; Hub grid stays 5×3 with row 3 holding 2 tiles (How Many?, First Sounds — left-aligned per fill logic). Scene: `FirstSoundsScene` (AlphabetScene card-row layout with WordMatch prompt pattern; 180px prompt, 160px cards, 128px letters, speaker guard during celebration).

### Audio Assets
- **Location:** `public/audio/` — Vite serves `public/` at root, so files are accessible at `/audio/<file>`
- **BGM:** Single MP3 loop (`bgm.mp3`) served at `/audio/bgm.mp3`
- **SFX:** Synthesized via Web Audio API (correct, incorrect, win, sticker, pop, wake) — no MP3 files needed
- **Synthesized:** Web Audio API oscillators for Game 5 frog notes (C4, E4, G4)

> **2026-07-31 — Design Update:** BGM asset relocated from `src/assets/audio/bgm.mp3` to `public/audio/bgm.mp3`. In Vite, `public/` files are served at the root URL, so `public/audio/bgm.mp3` resolves at `/audio/bgm.mp3` — the runtime URL expected by `AudioManager`. This fixes the packaging mismatch where the BGM source lived in `src/assets/` (not served at runtime URLs) while `AudioManager` referenced `/audio/bgm.mp3`.

### PWA Icon
- 192×192 + 512×512 PNG icons for manifest, plus a 512×512 maskable variant (`purpose: "any maskable"`)
- iOS install support: `apple-touch-icon` link and `apple-mobile-web-app-capable` meta tag in `index.html`

> **2026-08-02 — Design Update (PWA Install & Update UX):** SW registration moved from `registerType: 'autoUpdate'` to `'prompt'`; updates now surface as a parent-facing Hub toast ("New version ready!") instead of installing silently. New modules: `src/utils/pwaBridge.ts` (testable wrapper around `virtual:pwa-register`; queues update/offline events until the Hub is active), `src/utils/pwaInstall.ts` (install-state machine — `installable` / `ios-howto` / `hidden` — with `beforeinstallprompt` capture and iOS UA detection), `src/components/PwaToast.ts` (Hub lifecycle toast UI). The Settings panel gained a context-aware install row: "Install App" where a browser prompt is available, "How to Install" (Share → Add to Home Screen overlay) on iOS Safari, hidden once installed. `workbox-window` added as a direct devDependency (pnpm strict resolution).

> **2026-08-02 — Design Update (Parental Settings Expansion):** The Settings panel now shows the app version in a muted footer (`v{version}`, 18px, non-interactive), sourced from `package.json` `version` via a Vite `define` (`__APP_VERSION__`, declared in `src/vite-env.d.ts`) — the client never imports package.json, and the display updates automatically on version bumps. Below the install row, a danger-colored "Reset Progress" row (64px hit area, behind the parental hold) opens a two-step confirm modal ("Reset all stickers?" with Cancel/Reset). Reset calls the pure `resetProgress()` in `src/utils/storage.ts`, which clears all seven stickers (`earned: false`, `earnedAt: null`) while preserving BGM/SFX settings, then the row in place shows "Progress cleared". `SettingsPanel` accepts an optional `onProgressReset` callback; `HubScene` passes one that re-renders the sticker shelf (new `createShelfSticker()` / `rerenderStickerShelf()` methods), so the Hub reflects the reset without a reload. Panel height grew 460 → 500 to fit the new rows.

## 7. Project Structure

```
aby-little-lab/
├── index.html
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vite.config.ts
├── biome.json
├── public/
│   ├── icons/
│   └── audio/                     # MP3 files served at /audio/ (BGM only)
└── src/
    ├── main.ts                    # Phaser config + scene registration
    ├── vite-env.d.ts              # Vite client type declarations
    ├── scenes/
    │   ├── BootScene.ts
    │   ├── PreloadScene.ts
    │   ├── HubScene.ts             # Hub composition shell (~370 L): owns mascot/decor/settings/play-time wiring; tile grid, profile chip and PWA toasts live in dedicated modules
    │   ├── GameSceneBase.ts         # Shared scaffold for all 22 game scenes (back button, mascot, progress dots, win/sticker/auto-return, narrator)
    │   ├── ChoiceRoundScene.ts      # Abstract base for the 14 choice games (round prompt, card grid, correct/wrong/advance loop)
    │   ├── GroupMathScene.ts        # Abstract base below ChoiceRoundScene: dot-group cards + equation row (Add It Up, Take Away)
    │   ├── ShapeSorterScene.ts
    │   ├── AnimalTraceScene.ts
    │   ├── PopFreezeScene.ts
    │   ├── ShadowMatchScene.ts
    │   ├── MusicalMemoryScene.ts
    │   ├── BigSmallScene.ts
    │   ├── PatternBuilderScene.ts
    │   ├── AlphabetScene.ts
    │   ├── WordMatchScene.ts
    │   ├── WordBuilderScene.ts
    │   ├── HowManyScene.ts
    │   ├── FirstSoundsScene.ts
    │   ├── MoreLessScene.ts
    │   ├── OddOneOutScene.ts
    │   ├── ColorMatchScene.ts
    │   ├── AddItUpScene.ts
    │   ├── TakeAwayScene.ts
    │   ├── MemoryMatchScene.ts
    │   ├── NumberOrderScene.ts
    │   ├── FeelingsFacesScene.ts
    │   ├── StoryOrderScene.ts      # Drag-to-slot story strip: three shuffled panels into three pip-marked slots, whole-strip validation, retry in place
    │   └── DecodeItScene.ts
    ├── components/
    │   ├── Mascot.ts              # Tween-only owl mascot (wave/cheer/nod/idleLoop)
    │   ├── ParentLock.ts
    │   ├── SpeakerButton.ts       # Shared replay control (96px hit area)
    │   ├── RoundNarrator.ts       # Single prompt narrator: caption line + speaker glyph, spoken once and replayable
    │   ├── ProfileChip.ts         # Avatar chip + profile picker overlay
    │   ├── PlayTimeIndicator.ts   # Budget arc/moon badge + full-screen nudge
    │   ├── PwaToast.ts            # Single update/offline toast banner
    │   ├── PwaToasts.ts           # PWA bridge subscription + toast lifecycle
    │   ├── SettingsPanel.ts       # Parental panel composition shell (~293 L)
    │   └── settings/
    │       ├── primitives.ts      # Row/button builders, toggle + shared colors/sizes
    │       ├── ProfilesOverlay.ts # Profile manager (add / play-time cycle / delete confirm)
    │       ├── ProgressOverlay.ts # Per-profile learning report (paged rows, accuracy, 7-day strip)
    │       ├── ResetModal.ts      # Two-step sticker reset
    │       ├── VoiceRow.ts        # TTS voice chip + preview
    │       └── InstallRow.ts      # Install prompt / iOS how-to overlay
    ├── audio/
    │   └── AudioManager.ts        # SFX, BGM, Web Audio API synthesis, audio focus (narration duck, hidden-document pause)
    ├── game/
    │   ├── shapeSorterLogic.ts    # Pure game logic (shuffle, match detection)
    │   ├── animalTraceLogic.ts    # Pure game logic (path tracing, pair selection)
    │   ├── popFreezeLogic.ts      # Pure game logic (spawn scheduling, pop counting)
    │   ├── shadowMatchLogic.ts    # Pure game logic (shuffle, round generation, match/win detection)
    │   ├── musicalMemoryLogic.ts  # Pure game logic (sequence generation, round/win detection)
    │   ├── bigSmallLogic.ts       # Pure game logic (dual-scale toys, size match detection)
    │   ├── patternBuilderLogic.ts # Pure game logic (pattern rows, gap placement, choices)
    │   ├── alphabetLogic.ts       # Pure game logic (letter playthroughs, round choices, win detection)
    │   ├── audioIdentity.ts       # Per-game sonic identity table (pitch/timbre/tempo/contour per gameId for the correct/incorrect/win trio, default fallback)
    │   ├── wordLogic.ts           # Pure game logic (word pool, round/builder generation, win detection)
    │   ├── countLogic.ts          # Pure game logic (counting bands, group cards, win detection)
    │   ├── firstSoundsLogic.ts    # Pure game logic (phonics pool, first-letter rounds, win detection)
    │   ├── moreLessLogic.ts       # Pure game logic (quantity comparison, more/less rounds, win detection)
    │   ├── colorMatchLogic.ts     # Pure game logic (color pools, 4-card rounds, swatch target, win detection)
    │   ├── oddOneOutLogic.ts      # Pure game logic (odd-one-out pools, bands, round/playthrough generation, evaluation)
    │   ├── storyOrderLogic.ts     # Pure game logic (8-story panel pool, easy-first playthroughs with injectable RNG, order evaluation)
    │   ├── storyOrderArt.ts       # Story panel art: 24 ?raw SVG imports + preloadStoryOrderArt, deliberately outside the boot shell
    │   ├── dragBoard.ts           # Parameterized ordered-drag-board shell (slots, hover, snap/swap, tap-withdraw, bounce-home vs retry-in-place)
    │   ├── playTimeLogic.ts       # Daily-budget logic + visibility-aware play sessions (visible minutes only)
    │   ├── hubTiles.ts            # Hub tile metadata (single source of truth for the 22 tiles: gameId, label, texture, icon sizing)
    │   ├── hubPaging.ts           # Narrow-viewport paging math (page count, slot geometry, page tile indexes)
    │   ├── hubGrid.ts             # Hub tile-grid orchestrator (200 L): object lists, input wiring, build/destroy lifecycle; delegates to src/game/hub/*
    │   ├── hub/
    │   │   ├── hubGridConstants.ts  # Shared layout/entrance/paging constants for the hub modules
    │   │   ├── gridLayout.ts        # Wide-grid geometry + entrance pop/breathe tweens
    │   │   ├── pageBoard.ts         # Paged board: swipe state machine, swipe region, dot math, slide tweens, viewport classification
    │   │   ├── stickerShelf.ts      # Shelf placement, dashed empty-slot ring, sparkle/burst/just-earned animations, slot + thumbnail creation
    │   │   ├── timeUpDim.ts         # Time-up tile lock/restore over a structural tile surface
    │   │   └── gridBuilder.ts       # Wide/paged grid construction, teardown, page-dot creation, shelf rerender, page-flip slide
    ├── utils/
    │   ├── storage.ts             # localStorage persistence layer
    │   ├── motion.ts              # reduced-motion helpers (isReducedMotion, durations, scales)
    │   ├── dragJuice.ts           # drag lift/tilt, drop-zone highlight, snap tween
    │   ├── completionEffect.ts    # Graphics-based splash/win effects (no particle emitters)
    │   ├── sceneTransitions.ts    # crossfade transitions (transitionToScene, sceneEntrance)
    │   ├── pressFeedback.ts       # press squish + optional spring-back (attachPressFeedback)
    │   ├── speech.ts              # TTS letter/word pronunciation wrapper (SpeechSynthesis, iOS gesture unlock, graceful fallback)
    │   └── svgDataUri.ts          # SVG string -> data-URI helper shared by boot art and in-game art
    ├── types/
    │   └── index.ts               # AppStorage interface, game types
    ├── assets/
    │   └── svg/
    │       ├── shapes/            # Game 1 shape + cutout SVGs (18 + 18, single folder)
    │       ├── animals/
    │       ├── items/
    │       ├── toys/
    │       ├── shadows/
    │       ├── letters/           # Game 8 uppercase letter SVGs (letter_a..letter_z)
    │       ├── stickers/
    │       ├── stories/           # Game 22 story panels (8 stories × 3, loaded by the game's own preload, never the boot shell)
    │       └── ui/
    ├── styles/
    │   └── style.css
    └── __tests__/
        ├── audio/
        │   └── AudioManager.test.ts
        ├── components/
        │   ├── Mascot.test.ts
        │   ├── ParentLock.test.ts
        │   └── SettingsPanel.test.ts
        ├── game/
        │   ├── shapeSorterLogic.test.ts
        │   ├── animalTraceLogic.test.ts
        │   ├── popFreezeLogic.test.ts
        │   ├── shadowMatchLogic.test.ts
        │   ├── musicalMemoryLogic.test.ts
        │   ├── bigSmallLogic.test.ts
        │   ├── patternBuilderLogic.test.ts
        │   ├── alphabetLogic.test.ts
        │   └── wordLogic.test.ts
        │   └── moreLessLogic.test.ts
        ├── scenes/                     # one suite per scene; game flows live beside their scene suite
        │   ├── navigation.test.ts      # Preload transition + Hub entry, profile switcher, PWA toasts, mascot
        │   ├── hubEngagement.test.ts   # tile press feedback, sticker shelf, idle attract, touch targets
        │   ├── hubPlayTime.test.ts     # play-time limit enforcement
        │   ├── sceneLifecycle.test.ts  # shared mascot reactions, shutdown cleanup, cross-scene touch regressions
        │   ├── bootScene.test.ts
        │   ├── sceneRegistry.test.ts
        │   ├── <game>Scene.test.ts     # scene-level suite per game where the flow suite needs a sibling
        │   └── <game>Flow.test.ts      # drag/drop/completion flows (shapeSorterFlow, bigSmallFlow, …)
        └── utils/
            ├── storage.test.ts
            ├── motion.test.ts
            ├── dragJuice.test.ts
            ├── pressFeedback.test.ts
            ├── sceneTransitions.test.ts
            ├── speech.test.ts
            └── completionEffect.test.ts
        helpers/                       # Shared test doubles (imported by 20+ suites)
        ├── phaserMock.ts              # MockScene + createMockGameObject + module mock factory (+ self-tests)
        ├── matchMediaStub.ts          # Stateful matchMedia stub keyed on the reduced-motion query (+ self-tests)
        ├── sceneFlowHarness.ts        # Scene-flow doubles: audio/speech/PWA/storage spies + object & tween helpers
        ├── gameScenes.ts              # GAME_SCENES / GAME_SCENE_KEYS tables (kept out of the harness to avoid mock cycles)
        ├── pressFeedback.ts
        └── hitTest.ts
```

## 8. CI/CD

> **2026-08-02 — CI/CD Introduction:** GitHub Actions added as CI tooling (`.github/workflows/ci.yml`). Triggers: `pull_request` (opened/synchronize/reopened) runs the quality gates only; `push` to `master` runs the gates and then triggers the Coolify Deploy Webhook. Runner: `ubuntu-latest`, Node 22, pnpm 11.7.0 via corepack with `--frozen-lockfile` (matching the Dockerfile build). Quality gates, in order: `pnpm run check` → `CI=true pnpm test` → `pnpm run build` → `node scripts/validate-pwa.js`. Deployment requires the `COOLIFY_DEPLOY_WEBHOOK` repository secret; Coolify continues building from the repo Dockerfile (build path unchanged).

> **2026-08-02 — CI/CD Deviation Note:** In CI, pnpm is installed via `pnpm/action-setup@v4` pinned to `version: 11.7.0` instead of a raw `corepack prepare` step. Same version pin as the Dockerfile (`pnpm@11.7.0`), but the action is the recommended, more reliable install path on GitHub runners. The pnpm store is cached via `actions/setup-node@v4` `cache: pnpm` (keyed on `pnpm-lock.yaml`).

> **2026-08-02 — CI/CD Amendment (Coolify webhook auth):** The Coolify deploy webhook endpoint requires Bearer authentication — the URL alone returns `401 Unauthenticated`. The deploy job therefore requires **two** repository secrets: `COOLIFY_DEPLOY_WEBHOOK` (Application → Webhooks → Deploy Webhook URL) and `COOLIFY_TOKEN` (Keys & Tokens → API token with `deploy` permission). The webhook is triggered with a **GET** request plus `Authorization: Bearer $COOLIFY_TOKEN` (per Coolify's official GitHub Actions docs) with `--fail-with-body`; a guard step fails fast if either secret is missing. Verified live on the first merged master push.

> **2026-10-17 — CI/CD Amendment (Coolify webhook GET → POST):** Coolify changed the deploy webhook endpoint to POST-only — the GET trigger started returning `405 {"message":"This endpoint has changed to a POST request."}` (observed on the v1.18.0 tag-push deploy, run 38914924934; Bearer auth unchanged). `.github/workflows/ci.yml` now triggers with `--request POST`.

> **2026-10-18 — CI/CD Amendment (Boot-Time Gate):** New `scripts/validate-boot.js` wired into CI quality gates after `pnpm run build` (alongside `validate-bundle.js` and `validate-pwa.js`). Method: serves the production build via `vite preview`, then runs 3 fresh-browser-context cold loads; each sample is the Navigation Timing duration after the game canvas mounts + 5s settle. Gate = **median ≤ 3000 ms** (product boot budget), failing with exit 1. The script does not spawn its own server (spawning from the measuring process destabilized CDP on Windows) — CI starts `vite preview` as a separate background step first; locally, serve `dist/` then run `node scripts/validate-boot.js`. Local medians at introduction: 0.63–1.75 s (pre-track baseline 2036 ms).

> **2026-10-18 — CI/CD Amendment (Typecheck Gate + Test Suite Shape):** `package.json` gained `typecheck` (`tsc --noEmit`, the existing strict config over `src`), run as its own CI step between `pnpm run check` and the tests. It is a separate step rather than folded into `check` so a type failure is distinguishable from a lint failure in the PR checks. Enabling it meant fixing ~116 pre-existing errors that only ever lived in `src/__tests__/` (production `src/` was already clean): the root cause of most was `MockFn = ReturnType<typeof vi.fn>`, which instantiates Vitest's generic with its full `Procedure | Constructable` constraint and yields a non-callable `Mock<Constructable | Procedure>` — now `ReturnType<typeof vi.fn<(...args: any[]) => any>>`. `MatchMediaStub` became a type alias with `setReducedMotion` attached via `Object.assign`. `@ts-nocheck`, `any` casts and blanket `as` suppressions are disallowed in tests; fixtures were fixed properly instead (avatar ids, missing `overlayObjects`, complete sticker/settings objects, guarded tuple access). Same change shrank the 7,013-line `navigation.test.ts` into 12 focused files (353 tests / 701 assertions preserved exactly): hub integration in `navigation` / `hubEngagement` / `hubPlayTime`, lifecycle in `sceneLifecycle` / `bootScene`, and each game's drag/drop/completion flows co-located beside its scene suite (`<game>Flow.test.ts`). Shared plumbing moved to `src/__tests__/helpers/sceneFlowHarness.ts`; the scene table lives separately in `helpers/gameScenes.ts` because a harness that imports scenes deadlocks the `vi.mock` graph (harness → scene → mocked module → harness). Largest test file is now ~950 L, suite 1,982 tests across 94 files.

> **2026-08-06 — Design Update (Shape Sorter Variety & Multi-Round):** Game 1 shape pool expanded 6 → 18 shapes (12 new hand-authored geometric shapes: oval, rectangle, diamond, pentagon, hexagon, octagon, trapezoid, semicircle, arrow, plus, ring, teardrop — each with its own distinct soft/vibrant color) plus 12 matching `cutout_*` SVGs, all in `src/assets/svg/shapes/` (no separate cutouts folder). Preload SVG count 118 → 142 (24 new `?raw` imports + `SHAPE_ASSETS` entries; `SHAPE_ASSETS` is now exported for testability). Sessions became 3 rounds × 3 shapes — `generatePlaythrough(roundCount)` in `src/game/shapeSorterLogic.ts` shuffles the 18-pool once and slices 3 per round (9 unique shapes per session, difficulty fixed); `ShapeSorterScene` renders 3 progress dots above the slots that fill with a 1 → 1.4 → 1 `Back.out` pop on round completion, tears down and re-inits rounds after ~1.2s, and gates the win/sticker/auto-return to the final round. Pattern Builder is intentionally unaffected (its `SHAPE_TEXTURES` map still uses the original 6 shape textures). New scene tests: `src/__tests__/scenes/shapeSorterScene.test.ts` (8 tests); navigation suite updated for round-aware completion.

> **2026-10-18 — Design Update (God-File Decomposition):** `HubScene` (1,382 → 370 L) and `SettingsPanel` (1,245 → 293 L) reduced to composition shells with byte-identical behavior. Hub: tile data → `src/game/hubTiles.ts` (20 entries, `alphabet-match` keeps its historic `tile_alphabet` texture), tile-grid rendering/paging/swipe/sticker shelf/time-up lock → `src/game/hubGrid.ts` (injected `HubGridDeps`: `isTimeUp`, `activateTile`, `onUserGesture`, `gestureBlocked`), avatar chip + picker → `ProfileChip.ts`, PWA bridge subscription/toasts → `PwaToasts.ts`, play-time arc/badge/nudge → `PlayTimeIndicator.ts`. Settings: shared row/button/toggle/constants → `components/settings/primitives.ts`; Profiles, Learning Progress, reset confirmation, Voice row and Install row each extracted to their own module sharing the panel's `overlayObjects` / `modalObjects` buckets (mutual-close semantics preserved). Rule of thumb now enforced: no file under `src/scenes` or `src/components` above ~600 L. Also fixed a latent quirk: `GameSceneBase` derived the sticker reveal scale from `textureSizeFor("sticker_shape_sorter")` for all 20 games; it now derives from the sticker actually revealed via `displayScale(stickerKey, STICKER_DISPLAY_SIZE)` (identical output today — every sticker is card-tier 256 of a 512 viewBox — but correct if any sticker changes tier). Test suites stopped hand-rolling their own Phaser mock and `matchMedia` stub: `src/__tests__/helpers/phaserMock.ts` + `matchMediaStub.ts` replace ~4,800 lines of duplicated inline mocks across 22 suites (194 tests removed; total suite 1,977 green).

> **2026-10-18 — Design Update (Voice-First Instructions):** The ten games that had no voice now speak their one-line rule. `GameSceneBase` gains `createSpokenInstruction(text, { x?, y? })` (`INSTRUCTION_Y` 112 / `INSTRUCTION_WRAP_WIDTH` 620 / `INSTRUCTION_SPEAKER_GAP` 36): one centred 26px line in the storybook text style plus the shared `SpeakerButton` glyph, spoken once when the round is set up and replayable on tap. The replay handler re-reads `getSettings().sfxEnabled`, so a mid-scene toggle is honoured, and a muted or unsupported engine dims the glyph exactly like the other speaker states. `src/utils/speech.ts` gains `speakSentence(text, enabled)` (rate 0.9) on the existing `speakText` path — SFX-gated, silent no-throw fallback, preferred-voice aware. Adopters: Shape Sorter ("Drag each shape into its hole.", y=126 to clear its y=100 progress dots), Animal Trace, Pop & Freeze, Shadow Match, Big vs. Small, Memory Match, Number Order, Pattern Builder, Add It Up and Take Away — the last two lose their "no speaker button" comment, and Memory Match / Add It Up / Take Away are no longer speech-free. The instruction is created in `create()`, never inside `renderRound()`, so round rebuilds never re-speak it, and `registerShutdownCleanup()` destroys the glyph. Copy stays terse and concrete because a pre-reader holds one clause at a time. Tests: 6 helper tests on `GameSceneBase` (render / one-shot speak / muted / replay re-reads the toggle / coordinate overrides / shutdown), 3 `speakSentence` tests, and one copy + auto-speak test in each of the ten game suites (Memory Match's face-image fixture now ignores the `icon_speaker` glyph). No speaking game was modified; no storage, asset or dependency change.

> **2026-08-06 — Design Update (SVG Visual Polish):** All 142 SVGs in `src/assets/svg/` redrawn to the "Storybook Flat" quality bar (flat fills, `#2D3748` 4–6px outlines, soft-vibrant palette, silhouette-first) across 9 phases + 2 user-feedback rounds. `docs/SVG_STYLE.md` added as the asset style source of truth, with a contact-sheet renderer (`scripts/render-svg-contact-sheets.mjs`) and rendered sheets in `docs/svg-contact-sheets/`. Per user decision (Phase 9d), the 26 letter + 10 numeral SVGs were **reverted** to system-font Arial `<text>` versions (bold 400px, `#2B6CB0` fill, `#2D3748` 14px stroke, `paint-order="stroke fill"`) — custom-path letterforms are not to be reintroduced without product sign-off; stroked-text metrics are retained for sticker/tile accents only. No file renames/deletions (filenames = texture keys), no TS/source changes; 979/979 tests green.

## Monthly dependency maintenance

Run this pass monthly; track `20261124-dependency-majors` is the worked example.

1. **Survey.** Run `pnpm outdated --format=list` and paste the output into the track evidence before choosing candidates. Freeze the candidate list from that survey; a release published after a package's upgrade phase is out of scope.
2. **Pair-aware upgrade.** Move `vitest` and `@vitest/coverage-v8` together to one shared version, and `@playwright/test` and `playwright-core` together to one shared exact pin. Commit `package.json` and `pnpm-lock.yaml` together in each upgrade phase; add no new dependency and preserve each package's existing pin style.
3. **Full gate.** On each phase's final tree run the configured `verify_phase` chain — check, typecheck, unit tests, coverage, build, then the bundle / module-size / textures / PWA / docs validators — with non-watch Vitest invocations. Add `pnpm test:e2e` only when the survey flags a runtime package; in that case the runtime bump and the browser journeys are both required.
4. **Docs truth.** Run `node scripts/validate-docs.js` and require 5 passed / 0 failed. Update the living suite counts in `README.md`, `docs/TDD.md` and `docs/perf-baseline.md` only when a command proves they moved, and keep this file's Dev Dependencies block at the versions actually installed.
5. **No runtime change by default.** Runtime packages not flagged by the survey stay byte-identical, and `src/**` outside `src/__tests__` stays untouched. A runtime bump is the documented exception, never the routine path.

## See Also

- [TDD.md](../docs/TDD.md) — Full technical design document with detailed config snippets
- [PRD.md](../docs/PRD.md) — Product requirements including SVG prompt engineering matrix

> Historical changelog entries moved to [docs/changelog.md](../docs/changelog.md) on 2026-11-23.
