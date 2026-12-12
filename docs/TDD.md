# Technical Design Document (TDD)

**Project:** Aby's Little Lab
**Scope:** implementation reference for the shipped app — toolchain, files, classes, data flow, constants.
**Companion:** [`docs/PRD.md`](./PRD.md) owns product intent, audience, per-game rules and the reasons behind the behaviour. Where this document describes *what* a mechanism does, the PRD is the place to look for *why*.

## Contents

1. [Toolchain and commands](#1-toolchain-and-commands)
   - [1.1 Versions](#11-versions)
   - [1.2 Package scripts](#12-package-scripts)
   - [1.3 Biome](#13-biome)
   - [1.4 TypeScript and Vitest configuration](#14-typescript-and-vitest-configuration)
2. [Repository layout](#2-repository-layout)
   - [2.1 Root](#21-root)
   - [2.2 Source tree](#22-source-tree)
   - [2.3 Asset corpus](#23-asset-corpus)
3. [Boot and the asset budget](#3-boot-and-the-asset-budget)
   - [3.1 Phaser configuration](#31-phaser-configuration)
   - [3.2 BootScene](#32-bootscene)
   - [3.3 PreloadScene and the boot asset table](#33-preloadscene-and-the-boot-asset-table)
   - [3.4 Texture tiers](#34-texture-tiers)
   - [3.5 In-chunk art](#35-in-chunk-art)
   - [3.6 What the budget costs](#36-what-the-budget-costs)
4. [Scene architecture](#4-scene-architecture)
   - [4.1 Shell scenes and the lazy registry](#41-shell-scenes-and-the-lazy-registry)
   - [4.2 GameSceneBase](#42-gamescenebase)
   - [4.3 ChoiceRoundScene](#43-choiceroundscene)
   - [4.4 GroupMathScene](#44-groupmathscene)
   - [4.5 Which game extends what](#45-which-game-extends-what)
   - [4.6 Lifecycle and shutdown](#46-lifecycle-and-shutdown)
5. [Components](#5-components)
   - [5.1 RoundNarrator](#51-roundnarrator)
   - [5.2 Mascot](#52-mascot)
   - [5.3 ParentLock](#53-parentlock)
   - [5.4 SpeakerButton](#54-speakerbutton)
   - [5.5 SettingsPanel and the settings group](#55-settingspanel-and-the-settings-group)
   - [5.6 ChildStickerAlbum and PlayTimeIndicator](#56-childstickeralbum-and-playtimeindicator)
   - [5.7 PwaToast and PwaToasts](#57-pwatoast-and-pwatoasts)
   - [5.8 Typography and fonts](#58-typography-and-fonts)
   - [5.9 Local insights and the Overview page](#59-local-insights-and-the-overview-page)
   - [5.10 WatchMeDemo](#510-watchmedemo)
   - [5.11 CoPlayPromptStrip](#511-coplaypromptstrip)
6. [State and storage](#6-state-and-storage)
   - [6.1 Keys and cache](#61-keys-and-cache)
   - [6.2 Schema v2](#62-schema-v2)
   - [6.3 Facade functions](#63-facade-functions)
   - [6.4 Migration and normalisation](#64-migration-and-normalisation)
   - [6.5 Schema versioning](#65-schema-versioning)
   - [6.6 The guarded write path and the degraded session](#66-the-guarded-write-path-and-the-degraded-session)
7. [Game logic modules](#7-game-logic-modules)
   - [7.1 The module list](#71-the-module-list)
   - [7.2 The round contract](#72-the-round-contract)
   - [7.3 Adaptive banding](#73-adaptive-banding)
   - [7.4 Randomness](#74-randomness)
   - [7.5 Play-time sessions](#75-play-time-sessions)
8. [Audio](#8-audio)
   - [8.1 AudioManager lifecycle](#81-audiomanager-lifecycle)
   - [8.2 Sound effects](#82-sound-effects)
   - [8.3 Background music, ducking and the watchdog](#83-background-music-ducking-and-the-watchdog)
   - [8.4 Visibility policy](#84-visibility-policy)
   - [8.5 Speech](#85-speech)
   - [8.6 Toggles and persistence](#86-toggles-and-persistence)
   - [8.7 The per-game audio identity](#87-the-per-game-audio-identity)
9. [Motion and feedback](#9-motion-and-feedback)
   - [9.1 Reduced-motion helpers](#91-reduced-motion-helpers)
   - [9.2 Scene transitions](#92-scene-transitions)
   - [9.3 Press, drag and completion feedback](#93-press-drag-and-completion-feedback)
   - [9.4 Tween values](#94-tween-values)
10. [Testing](#10-testing)
    - [10.1 Runner and mocks](#101-runner-and-mocks)
    - [10.2 Suite shape](#102-suite-shape)
    - [10.3 Coverage gates](#103-coverage-gates)
    - [10.4 What unit tests cannot cover](#104-what-unit-tests-cannot-cover)
    - [10.5 The browser journey layer](#105-the-browser-journey-layer)
11. [Build, PWA and CI](#11-build-pwa-and-ci)
    - [11.1 Vite build](#111-vite-build)
    - [11.2 PWA configuration](#112-pwa-configuration)
    - [11.3 Validator scripts](#113-validator-scripts)
    - [11.4 GitHub Actions](#114-github-actions)
    - [11.5 Container and host](#115-container-and-host)
    - [11.6 Security headers and the serving layer](#116-security-headers-and-the-serving-layer)
12. [See also](#12-see-also)

---

## 1. Toolchain and commands

### 1.1 Versions

| Tool | Version | Where pinned |
| --- | --- | --- |
| Node.js | 24 | `.node-version`; the `Dockerfile` and CI runner jobs read it |
| pnpm | 12.16.1 | `packageManager` in `package.json`; `corepack prepare pnpm@12.16.1` in `Dockerfile`; `pnpm/action-setup@v6` reads it in CI |
| TypeScript | `^7.0.2` | `package.json` |
| Phaser | `^4.2.1` | `package.json` (only runtime dependency) |
| Vite | `^8.3.5` | `package.json` |
| vite-plugin-pwa | `^2.0.0` | `package.json` |
| Vitest + `@vitest/coverage-v8` | `^5.0.5` | `package.json` |
| happy-dom | `^21.0.4` | `package.json` |
| Biome | `^2.6.3` | `package.json` |
| `@playwright/test` / `playwright-core` | `1.65.1` | `package.json` — browser journeys and matrix; `playwright-core` also drives `scripts/validate-boot.js` |
| `workbox-window` | `^7.4.1` | `package.json` — `registerType: "prompt"` plumbing |

`phaser` is the only entry under `dependencies`; everything else is a dev dependency.

### 1.2 Package scripts

| Script | Command | Used by |
| --- | --- | --- |
| `dev` | `vite` | local development |
| `build` | `vite build` | CI, Docker |
| `preview` | `vite preview` | `validate-boot.js` target |
| `test` | `vitest` | local watch |
| `test:coverage` | `vitest run --coverage` | `pnpm verify` locally and the Quality Gates CI job — coverage thresholds are enforced in CI |
| `test:e2e` | `pnpm build && playwright test --project=chromium` | full local Chromium suite |
| `test:e2e:run` | `playwright test --project=chromium` | Chromium roster against an existing `dist` (no build step) |
| `test:e2e:webkit` | `pnpm build && playwright test --project=webkit` | local WebKit smoke |
| `test:e2e:firefox` | `pnpm build && playwright test --project=firefox` | local Firefox smoke |
| `test:e2e:mobile-chromium` | `pnpm build && playwright test --project=mobile-chromium` | local mobile/touch smoke |
| `test:e2e:matrix` | `pnpm build && playwright test --project=webkit --project=firefox --project=mobile-chromium` | local three-engine matrix |
| `typecheck` | `tsc --noEmit && tsc --noEmit -p e2e/tsconfig.json` | CI |
| `check` | `biome check` | CI |
| `lint` | `biome lint` | local |
| `format` | `biome format --write` | local |
| `verify` | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js` | unified local gate |
| `verify:quick` | `pnpm check && pnpm typecheck && vitest related --run <changed files>` | inner loop: check, typecheck and the tests related to files changed since the merge-base with `origin/master` (falls back to the working tree against `HEAD` when `origin/master` is unavailable) |

### 1.3 Biome

`biome.json` scopes the tool to `src/**/*.ts`, `scripts/**/*.js` and `vite.config.ts`. Formatter: 2-space indent, line width 100, double quotes, semicolons always, trailing commas in all positions. Linter runs the `recommended` preset with `source.organizeImports` on.

The `$schema` field is pinned to 2.6.3, matching `package.json`'s `^2.6.3`, so no schema-version info message fires — the drift where the schema pinned 2.5.5 while the install resolved 2.5.10 was retired by the 2026-10-27 dependency-majors pass. Existing warnings (one `noNonNullAssertion` in a scene test) are reported, not fatal.

### 1.4 TypeScript and Vitest configuration

`tsconfig.json` targets ES2023 with `module: ESNext`, `moduleResolution: bundler`, `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `resolveJsonModule`, `skipLibCheck`, and `types: ["vitest/globals"]`. `include` is `src`, so `scripts/` is type-checked by Biome only.

Vitest is configured inside `vite.config.ts`: `environment: "happy-dom"`, `globals: true`, `include: ["src/__tests__/**/*.test.ts"]`. Coverage uses the v8 provider with `text` and `html` reporters over `src/**/*.ts`, excluding `src/__tests__/**`, `src/main.ts` and `src/types/**`; thresholds are lines 95, functions 88, branches 85, statements 90.

---

## 2. Repository layout

### 2.1 Root

```
/
├── index.html                    # #game-container, viewport meta, iOS meta, theme colour
├── package.json
├── pnpm-lock.yaml
├── .node-version                 # the Node major; the Dockerfile and CI read it
├── tsconfig.json
├── vite.config.ts                # build, PWA, Vitest and coverage config in one file
├── biome.json
├── Dockerfile                    # node:24-alpine build → nginx:1.27-alpine runtime
├── .dockerignore
├── nginx.conf
├── public/
│   ├── audio/bgm.mp3
│   ├── fonts/baloo2-latin.woff2
│   └── icons/{icon-192.png, icon-512.png, icon-maskable-512.png}
├── scripts/
│   ├── validate-bundle.js
│   ├── validate-pwa.js
│   ├── validate-boot.js
│   ├── validate-docs.js
│   ├── render-svg-contact-sheets.mjs
│   └── measure-first-tap.mjs
├── .github/
│   ├── workflows/ci.yml
│   └── actions/classify-change/action.yml
├── .opencode/agents/             # Conductor subagents - versioned on purpose, see §11.3
├── docs/
├── conductor/
└── src/
```

`public/` is copied verbatim into `dist/`; nothing there is imported by application code. The BGM file lives in `public/audio/`, not `src/assets/audio/` (that folder holds only a `.gitkeep`).

### 2.2 Source tree

Every production file under `src/` is listed below. Test files live under `src/__tests__/` and are described in [§10](#10-testing) instead.

```
src/
├── main.ts                                # Phaser.Game config + PWA bridge
├── vite-env.d.ts
├── styles/
│   └── style.css                          # page background, font-face, #game-container
├── audio/
│   └── AudioManager.ts                    # singleton: SFX, BGM, ducking, visibility
├── types/
│   └── index.ts                           # GameId, Settings, ProfileV2, GameProgress, …
├── components/                            # 19 files
│   ├── ArtLoadingCue.ts
│   ├── CoPlayPromptStrip.ts
│   ├── GameLoadCue.ts
│   ├── Mascot.ts
│   ├── ParentLock.ts
│   ├── PlayTimeIndicator.ts
│   ├── ChildStickerAlbum.ts
│   ├── PwaToast.ts
│   ├── PwaToasts.ts
│   ├── RoundNarrator.ts
│   ├── SettingsPanel.ts
│   ├── SpeakerButton.ts
│   ├── WatchMeDemo.ts
│   └── settings/
│       ├── InstallRow.ts
│       ├── ProfilesOverlay.ts
│       ├── ProgressOverlay.ts
│       ├── ResetModal.ts
│       ├── VoiceRow.ts
│       └── primitives.ts
├── game/                                  # 74 files: 44 modules, art/ (16), hub/ (14)
│   ├── adaptiveLogic.ts
│   ├── addItUpLogic.ts
│   ├── alphabetLogic.ts
│   ├── animalTraceLogic.ts
│   ├── audioIdentity.ts
│   ├── bigSmallLogic.ts
│   ├── colorMatchLogic.ts
│   ├── coPlayPrompts.ts
│   ├── countLogic.ts
│   ├── decodeLogic.ts
│   ├── dragBoard.ts
│   ├── errorCapture.ts
│   ├── feelingsFacesLogic.ts
│   ├── firstSoundsLogic.ts
│   ├── fixItMachineArt.ts
│   ├── fixItMachineLogic.ts
│   ├── gameRegistry.ts
│   ├── hubGroups.ts
│   ├── hubGrid.ts
│   ├── hubPaging.ts
│   ├── hubTiles.ts
│   ├── memoryMatchLogic.ts
│   ├── moreLessLogic.ts
│   ├── masteryTiers.ts
│   ├── musicalMemoryLogic.ts
│   ├── numberOrderLogic.ts
│   ├── oddOneOutLogic.ts
│   ├── patternBuilderLogic.ts
│   ├── playTimeLogic.ts
│   ├── popFreezeLogic.ts
│   ├── profileLogic.ts
│   ├── progressLogic.ts
│   ├── random.ts
│   ├── robotPathArt.ts
│   ├── robotPathLogic.ts
│   ├── shadowMatchLogic.ts
│   ├── shapeSorterLogic.ts
│   ├── storyOrderArt.ts
│   ├── storyOrderLogic.ts
│   ├── takeAwayLogic.ts
│   ├── voiceLogic.ts
│   ├── wordLogic.ts
│   ├── art/                               # 16 files — the lazy art groups
│   │   ├── animals.ts
│   │   ├── cutouts.ts
│   │   ├── faces.ts
│   │   ├── food.ts
│   │   ├── glyphs.ts
│   │   ├── index.ts
│   │   ├── items.ts
│   │   ├── letters.ts
│   │   ├── music.ts
│   │   ├── numerals.ts
│   │   ├── placeholder.ts
│   │   ├── registry.ts
│   │   ├── shadows.ts
│   │   ├── shapes.ts
│   │   ├── toys.ts
│   │   └── types.ts
│   └── hub/                               # 14 files — the decomposed Hub grid
│       ├── gridBuilder.ts
│       ├── gridLayout.ts
│       ├── groupChips.ts
│       ├── groupLayout.ts
│       ├── hubGridConstants.ts
│       ├── pageBoard.ts
│       ├── stickerShelf.ts
│       └── timeUpDim.ts
├── scenes/                                # 30 files
│   ├── AddItUpScene.ts
│   ├── AlphabetScene.ts
│   ├── AnimalTraceScene.ts
│   ├── BigSmallScene.ts
│   ├── BootScene.ts
│   ├── ChoiceRoundScene.ts
│   ├── ColorMatchScene.ts
│   ├── DecodeItScene.ts
│   ├── FeelingsFacesScene.ts
│   ├── FirstSoundsScene.ts
│   ├── GameSceneBase.ts
│   ├── GroupMathScene.ts
│   ├── HowManyScene.ts
│   ├── HubScene.ts
│   ├── MemoryMatchScene.ts
│   ├── MoreLessScene.ts
│   ├── MusicalMemoryScene.ts
│   ├── NumberOrderScene.ts
│   ├── OddOneOutScene.ts
│   ├── PatternBuilderScene.ts
│   ├── PopFreezeScene.ts
│   ├── PreloadScene.ts
│   ├── RecoverScene.ts
│   ├── ShadowMatchScene.ts
│   ├── RobotPathScene.ts
│   ├── ShapeSorterScene.ts
│   ├── StoryOrderScene.ts
│   ├── TakeAwayScene.ts
│   ├── WordBuilderScene.ts
│   ├── WordMatchScene.ts
│   └── sceneRegistry.ts
├── utils/                                 # 18 files
│   ├── backupFile.ts
│   ├── backupFormat.ts
│   ├── completionEffect.ts
│   ├── diagnostics.ts
│   ├── dragJuice.ts
│   ├── fonts.ts
│   ├── motion.ts
│   ├── pressFeedback.ts
│   ├── pwaBridge.ts
│   ├── pwaInstall.ts
│   ├── reload.ts
│   ├── sceneTransitions.ts
│   ├── speech.ts
│   ├── storage.ts
│   ├── svgDataUri.ts
│   ├── textureTiers.ts
│   ├── typography.ts
│   └── viewportZoom.ts
└── assets/
    ├── audio/                             # empty at runtime; BGM ships from public/
    └── svg/                               # 244 tracked illustrations, 12 folders
        ├── animals/                       # 9 files
        ├── feelings/                      # 4 files
        ├── items/                         # 27 files
        ├── letters/                       # 26 files
        ├── numbers/                       # 10 files
        ├── robot/                         # 6 files
        ├── shadows/                       # 12 files
        ├── shapes/                        # 48 files
        ├── stickers/                      # 25 files
        ├── stories/                       # 90 files
        ├── toys/                          # 7 files
        └── ui/                            # 42 files, of which 24 in ui/tiles/ (25 tile icons in all)
```

The `src/game/` logic modules are importable without Phaser, with one exception: `hub/gridBuilder.ts` imports it at runtime. `dragBoard.ts`, `hubGrid.ts`, `storyOrderArt.ts`, `art/registry.ts` and `art/placeholder.ts` import Phaser types only, so they cost nothing at runtime either.

`.gitkeep` placeholders are tracked in `src/assets/audio/`, `src/assets/svg/{animals,items,shapes,stickers,ui}/`, `src/audio/`, `src/components/`, `src/scenes/`, `src/types/` and `src/utils/`; they are not listed.

### 2.3 Asset corpus

322 `.svg` files, 512×512 `viewBox`, ASCII markup only (see [§3.3](#33-preloadscene-and-the-boot-asset-table)). Only the 65 shell keys' files are rasterized at boot; every other texture a game draws is reached through `src/game/art/` or that game's own art module (see [§3.5](#35-in-chunk-art)).

| Folder | Files | What it holds |
| --- | --- | --- |
| `animals/` | 9 | `cat`, `dog`, `elephant`, `monkey`, `pig`, `rabbit`, `frog_green`, `frog_blue`, `frog_red` |
| `feelings/` | 4 | `face_happy`, `face_sad`, `face_angry`, `face_scared` |
| `items/` | 27 | `airplane`, `apple`, `ball`, `banana`, `bed`, `bell`, `boat`, `bone`, `boot`, `bug`, `car`, `carrot`, `cup`, `duck`, `fish`, `fox`, `hat`, `house`, `kite`, `lilypad`, `map`, `mushroom`, `peanut`, `sock`, `sun`, `tree`, `umbrella` |
| `letters/` | 26 | `letter_a` … `letter_z` |
| `numbers/` | 10 | `numeral_0` … `numeral_9` |
| `machine/` | 16 | Fix-It Machine's four machine poses (`machine_idle`, `machine_working`, `machine_puzzled`, `machine_happy`), six tool pictograms (`machine_<action>`) and six toy goals (`machine_<toy>`) — loaded with that game's chunk only |
| `robot/` | 6 | Robot Path's `robot_idle`, `robot_walk`, `robot_puzzled`, `robot_rock`, `robot_star` and the `robot_go` run button — loaded with that game's chunk only |
| `shadows/` | 12 | `shadow_airplane`, `_ball`, `_bell`, `_boat`, `_boot`, `_car`, `_house`, `_kite`, `_mushroom`, `_sock`, `_tree`, `_umbrella` |
| `shapes/` | 48 | 24 `shape_*` outlines and their 24 `cutout_*` filled twins |
| `stickers/` | 25 | `sticker_<game>` in `snake_case`, one per game |
| `stories/` | 90 | 30 story strips of 3 panels (`story_*`) — loaded with the Story Order chunk only |
| `toys/` | 7 | `teddy_bear`, `toy_ball`, `toy_block`, `toy_box`, `toy_car`, `toy_drum`, `toy_rocket` |
| `ui/` | 42 | 17 shared UI glyphs (`arrow_up`, `arrow_down`, `bubble`, `card_back`, `equals`, `group_letters`, `group_numbers`, `group_play`, `group_stories`, `group_thinking`, `icon_speaker`, `icon_hand`, `mascot_idle`, `mascot_celebrate`, `minus`, `plus`, `sleep_zzz`) plus the 25 Hub tiles: 24 in `ui/tiles/` and `tile_feelings_faces` beside them |
| **Total** | **244** | |

`shadows/` art is derived from the matching `items/` silhouette rather than drawn separately. Art rules — palette, stroke weights, the 512×512 grid, ASCII-only markup — live in [`docs/SVG_STYLE.md`](./SVG_STYLE.md).

---

## 3. Boot and the asset budget

### 3.1 Phaser configuration

`src/main.ts` holds the only `Phaser.GameConfig`:

```ts
type: Phaser.AUTO,
width: 1024, height: 768,
parent: "game-container",
dom: { createContainer: true },
transparent: true,
scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
physics: { default: "arcade", arcade: { gravity: { x: 0, y: 0 } } },
scene: [BootScene, PreloadScene, HubScene, RecoverScene],
```

`transparent: true` lets the page background (`--bg-base` `#FAF9F6`) show through; an opaque canvas would paint black behind every scene. The scene array carries the three shell scenes plus `RecoverScene`, the crash card, which is eager because the one scene you cannot load lazily is the one that runs when loading is what broke. `installErrorCapture(game)` runs immediately after construction and before the bridge, so both crash listeners exist before the rest of boot can throw. `initPwaBridge(registerSW)` runs before `new Phaser.Game(config)` so the Hub can receive update/offline events from its first frame. `initInstallPrompt()` runs first, so the browser's once-per-load offer is captured before any scene can open Settings.

### 3.2 BootScene

`BootScene.create()` is `async` and runs four steps in order:

1. `AudioManager.getInstance().init()`.
2. `setPreferredVoiceURI(getSettings().preferredVoiceURI)` — the stored voice is applied before any scene speaks.
3. `screen.orientation.lock("landscape")`, guarded by `typeof orientation.lock === "function"` and a swallowed rejection. iOS WebKit exposes `screen.orientation` without `lock()`; calling it throws synchronously and would strand the app on a black screen.
4. `await ensureGlyphFontLoaded()` from `src/utils/fonts.ts`, then `this.scene.start("Preload")`.

The font gate exists because the letter and numeral SVGs set `font-family="'Baloo 2', Arial, …"` on a `<text>` element, and Phaser rasterises SVG text once at load time. Without the gate the glyphs silently fall back to Arial on first visit. `ensureGlyphFontLoaded()` never throws: it races `document.fonts.load` against a 2.5 s timeout and resolves either way.

### 3.3 PreloadScene and the boot asset table

`src/scenes/PreloadScene.ts` exports `SHELL_ASSETS`, an array of **65** `{ key, svg }` entries — the shell set: 25 tile icons, 25 stickers, the two mascot poses, `icon_speaker`, `icon_hand` (the WatchMeDemo ghost hand and watch-again glyph, [§5.10](#510-watchmedemo)), the six avatar keys (`animal_cat`, `animal_dog`, `animal_pig`, `frog_red`, `sm_duck`, `toy_teddy_bear`) and the five `group_*` glyphs (`group_letters`, `group_numbers`, `group_thinking`, `group_play`, `group_stories`). The game half is not hand-listed: the scene builds it from `GAME_REGISTRY`, taking each game's `tileKey` and then each `stickerKey` in registry order, and resolves each key to SVG markup through three eager raw globs — `../assets/svg/ui/tile_*.svg`, `../assets/svg/ui/tiles/*.svg` and `../assets/svg/stickers/*.svg`, written `{ eager: true, query: "?raw" }`. The patterns are deliberately narrower than "everything under `ui/`": the `ui/` directory also holds the glyph SVGs that belong to the lazy `game/art/glyphs.ts` group, and globbing `ui/**` would inline them into the entry chunk for keys the table never reads. The `tile_`/`sticker_` stem filter stays as defence in depth. Two files sharing a key, two registry entries naming one key, or a registry key with no file, throws at module evaluation naming the key. Only the fifteen non-game rows stay literal, because they belong to the shell rather than to a game: the ten UI keys, then the five `group_*` glyphs, which are explicit rows because the shell glob keeps only `tile_`/`sticker_` stems — widening it to `ui/**` would inline the lazy glyphs group. The keys are the texture keys used everywhere else, e.g. `sticker_story_order`, `tile_story_order`, `mascot_idle`. Every other texture a game draws is loaded by that game ([§3.5](#35-in-chunk-art)), so this table is the whole boot payload: 218 texture keys in the app, 65 of them in the shell, over a corpus of 330 art files.

`preload()` draws a brand lockup (title at `centerY - 110`, tagline at `centerY - 70`, a 300×30 progress bar over a 320×50 box) and wires `load.on("progress")` and `load.on("complete")` to it. In development only, a `/* v8 ignore next */`-guarded block profiles per-file load time and logs `[preload] N files in Xms`; the block is statically removed from production builds.

Each entry is registered with:

```ts
this.load.svg(asset.key, toDataUri(asset.svg), { width: size, height: size });
```

where `size = textureSizeFor(asset.key)` ([§3.4](#34-texture-tiers)). `toDataUri()` in `src/utils/svgDataUri.ts` is one line — `data:image/svg+xml;base64,${btoa(svg)}` — because Phaser's XHR loader decodes `data:` URLs with `atob`, and `btoa` throws on anything outside Latin-1, which is why every asset's markup stays ASCII.

`create()` calls `transitionToScene(this, "Hub")`.

### 3.4 Texture tiers

Historically every SVG was rasterised at 512×512, which reserved ~186.6 MB of GPU texture memory (the 178-key boot set of the time x 512 x 512 x 4 B, i.e. 178 MiB) while most consumers display far smaller. The corpus has grown since to 330 art files and 218 texture keys. `src/utils/textureTiers.ts` sizes each texture for its largest display context, and the rule applies per key wherever that key lives - shell, lazy art group or Story Order panel:

| Tier | Size | Applied to |
| --- | --- | --- |
| `icon` | 160 | `tile_*`, `group_*`, `sm_shadow_*`, and the exact keys `minus`, `plus`, `equals`, `sleep_zzz`, `icon_speaker` |
| `card` | 256 | default — gameplay art, stickers, letters, numerals, story panels, and `icon_hand` (no icon-tier rule matches it) |
| `hero` | 512 | `mascot_*` (the `MASCOT_SCALE = 0.2` maths assumes a 512 px texture) |

`tierForKey()` walks an ordered rule list (first match wins) and `textureSizeFor()` resolves the size. `displayScale(key, displaySize)` returns `displaySize / textureSizeFor(key)` and replaces hard-coded `displaySize / 512` at call sites, so scales stay correct as tiers change.

The file's header comment groups letters and numerals under `icon`, but the rule table has no letter or numeral entry, so `letter_*` and `numeral_*` resolve to `card` (256 px). The rule table is what runs.

`scripts/validate-textures.js` turns this into a `verify_phase` gate: it walks `src/assets/svg/**/*.svg`, rejects duplicate basenames, reproduces the ordered tier rules by key prefix, and fails when typical tiered bytes exceed the re-baselined 80 MiB cap (real 78.42 MiB), full uniform 512² bytes exceed 331 MiB (real 329.00 MiB), or the tier ratio exceeds 0.5 (real 0.238). The ratio is the hard anti-bloat invariant; the absolute caps supersede the stale 39/178 MiB figures recorded in `docs/perf-baseline.md`, which keeps a dated 2026-11-21 re-baseline note and the untouched historical measurement.

### 3.5 In-chunk art

Game art leaves the shell by two mechanisms, and both are ordinary static modules: Phaser's `preload` is synchronous, so art can never be dynamically imported into it.

**The twelve groups.** `src/game/art/` holds one module per group, each a frozen `ArtGroup` table of `{ key, svg }` rows imported with `?raw`: `shapes` (28), `cutouts` (24), `letters` (26), `numerals` (10), `animals` (8), `food` (8), `items` (20), `shadows` (12), `toys` (7), `faces` (4), `music` (4) and `glyphs` (8) — 159 keys, of which the six avatars also stay in the shell, leaving 153 that only a game draws. A scene names the groups it draws in its own `preload()` and passes them to `preloadArtGroups(scene, groups)` in `src/game/art/registry.ts`, which registers each key the `TextureManager` does not already hold at that key's `textureSizeFor` tier ([§3.4](#34-texture-tiers)). The call is idempotent by design: an already-present texture is satisfied as-is — that is how `mascot_idle` works as a word prompt without a group — and a key still in flight is skipped, so two games sharing `shape_*`, `sm_*` or `frog_*` neither re-rasterize nor collide. Ownership is per scene: the registry listens for `filecomplete`, `loaderror` and the scene's `shutdown`, and a scene that shuts down mid-load releases exactly the keys it queued. Without that, a child who left a game while its art was still loading would leave those keys guarded for the rest of the session and every later visit would show missing textures.

**Loading feedback and the missing-key path.** A scene shows the shared textless cue from `src/components/ArtLoadingCue.ts` (`createArtLoadingCue(scene)`) while its groups load and clears it when they land; the cue is opacity-only under reduced motion and never waits on the network. A key that is missing despite its declaration degrades to the neutral placeholder from `src/game/art/placeholder.ts`, logs one `console.warn` per key, and leaves the round completable (FR-6) — never an exception, never a blocked loader.

**Robot Path** does the same: `src/game/robotPathArt.ts` imports its six drawings as `?raw`, exports `ROBOT_PATH_ASSETS` in the order the scene draws them, and exposes `preloadRobotPathArt(scene)`, so the strings land in the Robot Path chunk. The scene's `preload()` calls it before the first round, and the Hub's idle prewarm reaches the same table through the `robot` loader in `src/game/hub/artGroups.ts`. **Fix-It Machine** follows the same path with sixteen drawings in `src/game/fixItMachineArt.ts` (`FIX_IT_MACHINE_ASSETS`, `preloadFixItMachineArt`) and the `machine` loader.

**Story Order** keeps its own table for the same reason: `src/game/storyOrderArt.ts` imports the 90 panels as `?raw`, exports `STORY_PANEL_ASSETS` in `STORY_POOL` solution order, and exposes `preloadStoryOrderArt(scene)`, which registers each panel at `textureSizeFor(key)` through `toDataUri`. `StoryOrderScene.preload()` calls it, so the 90 SVG strings land in the Story Order chunk.

**The boundary is a test, not a convention.** `src/__tests__/game/art/shellOwnership.test.ts` reads `PreloadScene.ts` as text and fails if the scene imports an art-registry module (beyond a type-only `index`/`types` import), imports an SVG that backs a game-only key, or spells a game key out in the shell table. It pins the registered set against its own literal 65-key list — read from `SHELL_ASSETS` at runtime, not from the scene's source — so the derivation cannot quietly change the shell. It also asserts the counts — 159 group keys, 153 game-only, 90 story panels, six shared avatar files — so a scan that lost the registry cannot pass vacuously. `groupIntegrity.test.ts` fails on a key in two groups, `storyOrderArt.test.ts` keeps the single-module assertion, and `preloadScene.test.ts` checks each derived key against the SVG file named after it. Adding a game means adding an art group and a `preloadArtGroups()` call in its scene; `PreloadScene` never gains an import for it.

**Measured budgets.** The shell entry is 137.8 kB as `validate-bundle.js` reports it (141.15 kB as Vite prints it — the same size in binary and decimal units) against the 200 kB gate. Cold boot is gated at 3000 ms by `validate-boot.js`; the measured medians and the 4× CPU throttle figures live in `docs/perf-baseline.md`, which records the shell-diet track's run of 2026-10-20 (419.5 ms median, 1697.2 ms at 4× throttle). A cold first tap of a game adds **82 ms at worst** (Memory Match) and **48 ms for the widest art union** (Find the Word, 83 keys) against the 400 ms budget, with absolute totals of 224–334 ms, measured on that same 2026-10-20 run. That is an increment, not a standalone latency: the criterion is "adds <= 400 ms versus the same tap". `scripts/measure-first-tap.mjs` opens a fresh browser context per game so the game chunk is not cached, taps one tile and records the tap-to-first-frame total; it fails when the worst game's total exceeds the 400 ms budget rather than when the cross-game median does. It is not wired into CI, so it is evidence rather than a gate. `docs/perf-baseline.md` carries the before/after tables.

### 3.6 What the budget costs

| Measurement | Value | Source |
| --- | --- | --- |
| Boot textures | 65 (25 tiles, 25 stickers, 2 mascot poses, `icon_speaker`, `icon_hand`, 6 avatars, 5 `group_*` glyphs) | `SHELL_ASSETS` in `src/scenes/PreloadScene.ts` |
| Game art | 12 groups, 159 keys; twelve emit chunks of 3.1–19.6 kB | build output |
| Shell entry | 186.5 kB as `validate-bundle.js` reports it (`index-BXMw_AwN.js`, 190.97 kB as Vite prints it, 48.43 kB gzip), gated at 200 kB | `node scripts/validate-bundle.js` |
| Parent Help chunk | `parent-help-CO1457oM.js`, 19.38 kB / 7.35 kB gzip; the named `parent-help` group keeps Help copy out of the shell | build output |
| Phaser vendor chunk | 1335.0 kB as the validator reports it (the same bytes, binary versus decimal units) | `node scripts/validate-bundle.js` |
| Story Order chunk | ~40.3 kB, includes all 90 panel SVGs | build output |
| Precache entries | 66 (1890.52 KiB) | `precache  66 entries` from the PWA build step |

The shell carries the four eagerly registered scenes, the components the Hub and its settings overlays use, the utilities they import and the 65 shell textures as strings. The build hoists whatever the lazy scenes share into its own chunk instead, so the shared bases do not ride the shell (the per-chunk figures below are also listed in [PRD §7.2](./PRD.md#72-shell-and-game-chunks), which owns them): `GameSceneBase` 11.85 kB, `ChoiceRoundScene` 2.08 kB, `GroupMathScene` 2.03 kB, `dragJuice` 1.03 kB, `dragBoard` 5.87 kB, and shared game logic such as `wordLogic` 1.95 kB, `countLogic` 0.81 kB and `shapeSorterLogic` 0.68 kB. Game scenes and art groups are separate chunks; Phaser is isolated so an app update downloads only the shell delta.

The current build emits 58 JavaScript chunks from 517 modules: 25 game scenes, twelve art-group chunks, the three shared bases, the two drag shells, the shared game-logic chunks, the Phaser vendor chunk, the workbox helper, the shell entry and the `parent-help` Help chunk. The structural acceptance is an inspection of `dist/assets`: the entry chunk carries zero game-scene constructor registrations, so every `super({ key: ... })` it holds belongs to Boot, Preload, Hub or Recover.

---

## 4. Scene architecture

### 4.1 Shell scenes and the lazy registry

Only `BootScene`, `PreloadScene`, `HubScene` and the eager `RecoverScene` are registered at construction time. The other 23 scenes are registered on demand.

`src/scenes/sceneRegistry.ts` exports `sceneLoaders`, a `Record<sceneKey, () => Promise<SceneType>>` with one dynamic import per game, keyed identically to the `sceneKey` values in `GAME_TILES`. `ensureSceneLoaded(scene, key, loaders = sceneLoaders)`:

1. returns immediately when `scene.scene.get(key)` already exists;
2. awaits the loader;
3. re-checks `scene.scene.get(key)` **after** the await, then `scene.scene.add(key, sceneClass)`.

The second check is not redundant. Phaser 4's `SceneManager.add` does not reject duplicates — it silently leaks a second instance — so a fast double-tap on a Hub tile would otherwise register two copies. The third parameter exists so tests can inject stub loaders.

Phaser 4 cannot express this in the config `scene` array: entries there are invoked with `new`, so no loader function can be async. `HubScene` therefore loads a tile's scene before it commits to anything: `activateTile` unlocks audio on the gesture and hands the tile's index and rectangle to `openGame`, which awaits `loadSceneWithRetry(this, key)` and acts only on the result.

`loadSceneWithRetry(scene, key, loaders = sceneLoaders, attempts = 2)` is a thin wrapper over `ensureSceneLoaded` that reports the outcome as a value instead of throwing. It makes two attempts and resolves `true` once the scene is registered, or `false` when every attempt failed; it never rejects, and a loader that throws synchronously is caught exactly like a rejected import. Each failed attempt logs one `console.warn` naming the scene key and the attempt, because this is the only layer that knows a retry happened. `ensureSceneLoaded` keeps its throwing contract for direct callers, and `loaders` stays injectable, so the retry path is tested through stub loaders rather than a real rejected import.

### 4.2 GameSceneBase

`src/scenes/GameSceneBase.ts` is an abstract `Phaser.Scene` whose constructor takes the scene key and obtains the `AudioManager` singleton. It owns everything every game used to duplicate:

| Member | Behaviour |
| --- | --- |
| `init()` | resolves the registry entry from the scene key, stores the game id, tells the `AudioManager` which game's audio identity to use ([§8.2](#82-sound-effects)), and registers two shutdown hooks: one clears the audio context, the other flushes the pending taps |
| `createBackButton()` | "← Back" text at (20, 20) with a 96×96 hit rectangle, wrapped in `ParentLock`, then `attachPressFeedback` |
| `createCornerMascot()` | bottom-right mascot via `createCornerMascotComponent`, then `curious()` |
| `createRoundNarrator(options)` | destroys any previous narrator (scene instances are reused across visits) and builds a new `RoundNarrator` |
| `createSpokenInstruction(text, options)` | centred 26 px wrapped label plus a narrator glyph offset right by `INSTRUCTION_SPEAKER_GAP` |
| `createProgressDots(count)` / `fillProgressDot(index)` | outlined dots at `PROGRESS_DOT_Y = 60`, `PROGRESS_DOT_SPACING = 40`, `PROGRESS_DOT_RADIUS = 8`; filling tweens `DOT_POP_SCALE 1.4` (reduced 1.2) over 250 ms (reduced 150 ms) |
| `preloadArt(groups)` / `createArtCue()` | rasterises the art groups the scene draws and shows the shared textless cue while they load ([§3.5](#35-in-chunk-art)). The cue is created once per visit, however many groups the scene declares, and is taken down both on the loader's `complete` and on `create`; the scene's own `shutdown` hook destroys it |
| `reactWrong(targets?, onComplete?, onPreWiggle?)` | plays the incorrect cue in the game's own voice, records the wrong tap, nods the mascot, and wiggles the given targets with the reduced-motion-aware angle, releasing `onComplete` when the wiggle ends |
| `recordCorrect()` / `recordWrong()` | increment session counters, which reach the rolling adaptive window either when `completeGame()` banks a completed session or when the scene shuts down mid-game |
| `completeGame(gameId)` | locks input, `recordGameResult`, samples the win count before and after to test `crossedTier` (`src/game/masteryTiers.ts`), `playWin()`, big mascot cheer, win celebration, first-time sticker award + sticker animation — or, on a win that crosses tier 2/3 while a sticker is already held, a replay of the sticker animation with the tier treatment and no `{ justEarned }` — then a 3 s `AUTO_RETURN_DELAY` return to the Hub carrying `{ justEarned }` only on a first earn |
| `registerShutdownCleanup()` | on `shutdown`, destroys the parent lock, mascot, narrator, standalone speaker and instruction label |
| `speaker` getter/setter | prefers the narrator's glyph; the setter only ever fills the `standaloneSpeaker` slot, so no scene builds a `SpeakerButton` by hand |

Shared constants: `NEXT_ROUND_DELAY = 700`, `AUTO_RETURN_DELAY = 3000`, wiggle `4°`/`2°` over 350/200 ms repeating 3×, `OUTLINE_WIDTH = 4`, `STICKER_DISPLAY_SIZE = 256`, `WIN_TWEEN_DURATION = 300`, `SUCCESS_COLOR = 0x68d391`, `CARD_BG_COLOR = 0xffffff`, `OUTLINE_COLOR = 0x2d3748`, `SPEAKER_OFFSET = 70`, `INSTRUCTION_Y = 112`, `INSTRUCTION_WRAP_WIDTH = 620`, `INSTRUCTION_SPEAKER_GAP = 36`. `stickerKeyFor(gameId)` delegates to the registry: the `sticker_<game id>` convention is declared once in `src/game/gameRegistry.ts`, so a game id and its sticker key cannot drift apart.

### 4.3 ChoiceRoundScene

`src/scenes/ChoiceRoundScene.ts` implements the shared round loop for tap-one-card games. It owns the round prompt, the card grid, correct/wrong feedback, the 700 ms advance, progress-dot filling, the success flash and the reduced-motion wiggle.

Subclasses implement:

```ts
totalRounds(): number
gameId(): GameId
buildRoundContent(): void
isChoiceCorrect(index: number): boolean
clearRoundContent(): void
```

and may override `wiggleTargets(index)` (default: the tapped card's content), `onCorrect(index)` (before shared feedback), `onWrong(index)` (after the shared tone and the nod, before the wiggle completes) and `onWiggleComplete(index)`.

Lifecycle: `renderRound()` = `clearRound()` + `buildRoundContent()`. `clearRound()` destroys every tracked object and empties `choiceTargets`, `cardContents` and `roundDisplayObjects`. `createChoiceTarget(x, y, size, index, shape?)` draws the card and registers `pointerdown` **before** `attachPressFeedback`, so the game handler always runs first. Hit areas are inflated to `MIN_HIT_AREA = 96` px and offset to stay centred, which keeps small cards tappable.

Answer flow: `handleCorrect` locks input, plays the correct SFX, records the tap, runs `onCorrect`, cheers the mascot, fills the dot, flashes the card for `SUCCESS_FLASH_DURATION = 250` ms and schedules `advanceRound` after `NEXT_ROUND_DELAY`. `handleIncorrect` plays the incorrect SFX, records the tap, nods the mascot, runs `onWrong` and then wiggles the targets with `Sine.inOut`, releasing `onWiggleComplete` when the wiggle ends. `advanceRound` either completes the game or re-renders.

`resolveWholeRound(correct)` is the whole-board variant used by Story Order: it routes to the same handlers with `WHOLE_ROUND = -1`, skipping the single-card flash; subclasses must supply `wiggleTargets` (and usually `onWiggleComplete`).

**Watch-me demo hook.** Opted-in scenes inherit the whole Watch Me lifecycle ([§5.10](#510-watchmedemo), [PRD §4.2](./PRD.md#42-one-narrator-spoken-rules-and-prompts)) by overriding `watchMeDemoEnabled()` to return `true` (the default is `false`, so unwired subclasses are unaffected). The base lazily creates the scene's `WatchMeDemo` on first `renderRound`, attaches the persistent textless watch-again glyph at the top-right (`WATCH_AGAIN_GLYPH_INSET = 64` px from each edge, 96 px glyph, clear of the speaker control beside the prompt), destroys it on `shutdown` (dropping the reference so a relaunch starts a fresh autoplay gate), and stops it at the start of `clearRound()`. The demo's target comes from `watchMeDemoTargetPoint()`, which returns the centre of the current round's correct card (`isChoiceCorrect` scan) or `null` while `watchMeDemoIsTransitioning()` (the shared input lock, covering the correct-answer celebration window) holds. Both answer handlers check `watchMeDemo?.tryConsumeTap()` first (a tap during a demo is consumed, never an answer) and then call `watchMeDemo?.notifyFirstAnswerGiven()`. `WATCH_ME_DEMO_GAME_IDS` (exported here) lists the twelve wired games — Shadow Match and Big or Small wire the same lifecycle individually via `wireWatchMeDemo()`, Add It Up and Take Away inherit the hook through `GroupMathScene`, and the other ten choice-round games opt in directly — and `src/__tests__/scenes/watchMeDemoScenes.test.ts` guards that set behaviourally against `GAME_REGISTRY` (the thirteen unwired games stay unchanged).

**Co-play prompt hook.** Unlike Watch Me, the between-rounds prompt is not a base-class hook: the six wired scenes (Feelings Faces, Story Order, How Many, Add It Up, Pattern Builder, Odd One Out) each own a `CoPlayPromptStrip` and a seeded `CoPlayPromptDealer` ([§5.11](#511-coplaypromptstrip)), created in `create()` after the playthrough is generated and destroyed on shutdown. The scene shows the next dealt prompt from `onCorrect(index)` — the celebration moment, shared with the progress fill — and hides the strip first in `clearRoundContent()`, so the line lives exactly in the `NEXT_ROUND_DELAY` window and never blocks the next round. Add It Up overrides `GroupMathScene` rather than inheriting through it, which keeps Take Away unwired; Story Order shows its prompt after the whole-round completion splash. The e2e bridge exposes the same strip read-only as `coPlayPrompt()` so journeys can prove a prompt actually appeared between rounds. Nineteen games carry no strip and are unchanged.

### 4.4 GroupMathScene

`src/scenes/GroupMathScene.ts` adds the two-dot-group equation layout on top of `ChoiceRoundScene`. It is generic over a round type and driven entirely by one `config`:

```ts
interface GroupMathConfig<Round> {
  instruction: string;
  gameId: GameId;
  operationCue: "plus" | "minus";
  buildPlaythrough: (shift: BandShift) => Round[];
  isCorrect: (options, selectedIndex, target) => boolean;
  promptCards: (round) => readonly [GroupMathCard, GroupMathCard];
}
```

`GROUP_MATH_ROUND_COUNT = 6` (two per band). Layout constants: `PROMPT_CARD_SIZE = 180`, `ANSWER_CARD_SIZE = 170`, `SYMBOL_DISPLAY_SIZE = 96`, `PROMPT_CARD_COUNT = 2`, `PROMPT_Y_OFFSET = 140`, `ANSWERS_Y_OFFSET = 170`, `ITEM_SIZE = 38`, `ITEMS_PER_ROW = 4`, `ITEM_GAP = 3`, both spacings 24. `create()` runs `sceneEntrance`, corner mascot, back button, progress dots, spoken instruction, then `rounds = config.buildPlaythrough(getAdaptiveBandShift(config.gameId))`. `buildRoundContent()` draws the equation row (card, cue, card, equals) above four answer cards, each holding a centred dot group. `wiggleTargets(index)` wiggles the prompt cards after the tapped answer card.

### 4.5 Which game extends what

| # | Game | Scene | Base | Logic | Adaptive |
| --- | --- | --- | --- | --- | --- |
| 1 | Shape Sorter | `ShapeSorterScene` | `GameSceneBase` | `shapeSorterLogic` | adaptive |
| 2 | Animal Trace | `AnimalTraceScene` | `GameSceneBase` | `animalTraceLogic` | adaptive |
| 3 | Pop & Freeze | `PopFreezeScene` | `GameSceneBase` | `popFreezeLogic` | adaptive |
| 4 | Shadow Match | `ShadowMatchScene` | `GameSceneBase` | `shadowMatchLogic` | adaptive |
| 5 | Musical Memory | `MusicalMemoryScene` | `GameSceneBase` | `musicalMemoryLogic` | adaptive |
| 6 | Big & Small | `BigSmallScene` | `GameSceneBase` | `bigSmallLogic` | adaptive |
| 7 | Pattern Builder | `PatternBuilderScene` | `ChoiceRoundScene` | `patternBuilderLogic`, `shapeSorterLogic` | adaptive |
| 8 | Find the Letter | `AlphabetScene` | `ChoiceRoundScene` | `alphabetLogic` | adaptive |
| 9 | Find the Word | `WordMatchScene` | `ChoiceRoundScene` | `wordLogic` | adaptive |
| 10 | Build the Word | `WordBuilderScene` | `GameSceneBase` | `wordLogic` | adaptive |
| 11 | How Many? | `HowManyScene` | `ChoiceRoundScene` | `countLogic` | adaptive |
| 12 | First Sounds | `FirstSoundsScene` | `ChoiceRoundScene` | `firstSoundsLogic` | adaptive |
| 13 | More or Less | `MoreLessScene` | `ChoiceRoundScene` | `moreLessLogic` | adaptive |
| 14 | Odd One Out | `OddOneOutScene` | `ChoiceRoundScene` | `oddOneOutLogic` | adaptive |
| 15 | Color Match | `ColorMatchScene` | `ChoiceRoundScene` | `colorMatchLogic` | adaptive |
| 16 | Add It Up | `AddItUpScene` | `GroupMathScene` | `addItUpLogic` | adaptive |
| 17 | Take Away | `TakeAwayScene` | `GroupMathScene` | `takeAwayLogic` | adaptive |
| 18 | Memory Match | `MemoryMatchScene` | `GameSceneBase` | `memoryMatchLogic` | adaptive |
| 19 | Decode It | `DecodeItScene` | `ChoiceRoundScene` | `decodeLogic` | adaptive |
| 20 | Number Order | `NumberOrderScene` | `ChoiceRoundScene` | `numberOrderLogic` | adaptive |
| 21 | Feelings Faces | `FeelingsFacesScene` | `ChoiceRoundScene` | `feelingsFacesLogic` | adaptive |
| 22 | Story Order | `StoryOrderScene` | `ChoiceRoundScene` (shared `DragBoard`, `resolveWholeRound`) | `storyOrderLogic` + `storyOrderArt` | adaptive |
| 23 | Robot Path | `RobotPathScene` | `ChoiceRoundScene` (whole-strip `resolveWholeRound`) | `robotPathLogic` + `robotPathArt` | fixed |
| 24 | Fix-It Machine | `FixItMachineScene` | `ChoiceRoundScene` (whole-tape `resolveWholeRound`, scene-owned repair) | `fixItMachineLogic` + `fixItMachineArt` | fixed |
| 25 | Repeat Machine | `RepeatMachineScene` | `ChoiceRoundScene` (whole-run `resolveWholeRound`, scene-owned replay) | `repeatMachineLogic` + shared glyphs | adaptive |

Fifteen scenes extend `ChoiceRoundScene` directly, two reach it through `GroupMathScene`, and eight extend `GameSceneBase` directly. Twenty-three of the twenty-five games call `getAdaptiveBandShift`; Robot Path and Fix-It Machine are the two that do not, because no band reaches them. The PRD explains the pedagogy ([`docs/PRD.md#48-adaptive-difficulty`](./PRD.md#48-adaptive-difficulty)).

### 4.6 Lifecycle and shutdown

Scene instances are reused. `create()` therefore rebuilds state each visit and `registerShutdownCleanup()` — called at the end of `create()` by every game scene — destroys the objects that would otherwise leak across visits: parent lock, mascot, narrator, standalone speaker, instruction label. `ChoiceRoundScene.clearRound()` handles per-round objects separately.

The normal game path is: Hub tile → `loadSceneWithRetry` → `transitionToScene` → `create()` → rounds → `completeGame()` → `AUTO_RETURN_DELAY` → `transitionToScene(this, "Hub")` with `{ justEarned }` when a sticker was newly earned. `HubScene` reads `justEarned` to play the shelf highlight on arrival.

`HubScene.activateTile` keeps the audio unlock on the gesture itself — it runs it and then calls `void this.openGame(tileIndex, tile)`. The grid's own tap lock, `grid.navLocked`, is set by `hub/gridBuilder` at `pointerup` before it calls `activateTile`, and every other side effect of a launch lives in `openGame`. It awaits `loadSceneWithRetry` first, so the play session (`startPlaySession`), the game record (`recordGamePlay`) and the nudge-or-`transitionToScene` branch are reached only after a load resolves `true`; a tap whose chunk never arrives charges no play time, records no play and shows no play-time nudge.

A resolved `false` releases `grid.navLocked` — the flag `hub/gridBuilder` sets at `pointerup`, before it calls `activateTile` — so the rest of the grid stays live, and raises the `GameLoadCue` over the rectangle of the tapped tile. The cue is one object at a time and `show()` is a no-op while it is active, so repeated failing taps cannot stack cues, and a second failing tile reuses the first cue where it already sits rather than moving it. Tapping it re-arms `grid.navLocked` and re-enters `openGame` with the same tile, so a retry opens the game through the same transition as a first-time success and a second tile tapped during the retry is refused instead of starting a parallel load. It draws a ringed circular arrow with no text and no sound, on a 96×96 hit floor at `CUE_DEPTH = 12`: above the tiles at the default depth 0, below `PlayTimeNudge` and the profile picker at depth 20 and `ParentLock`'s hold ring at 10000. Under reduced motion the ring is static; otherwise a single tween pulses it.

The cue's lifetime is the launch attempt: it is destroyed before the fade into a game that finally loads, before the Settings panel or the profile picker opens, on the scene's `shutdown`, when a page flip or a viewport change rebuilds the tiles it was anchored to, and before a retry replaces it (`hideLoadCue()` is safe to call at any time, including when no cue exists — `HubGridDeps.onBoardChange` is how the grid tells the scene its tiles were rebuilt). `openGame` also re-checks the daily cap after the load resolves and before any charge, so a cue that outlived the moment the limit was reached cannot open a game behind the time-up lock — it destroys the cue, releases the lock and returns uncharged. Across visits, `create()` bumps a per-visit token and the `shutdown` handler bumps it again; `openGame` captures the value before it awaits and returns when the two no longer match, so a chunk that resolves after the Hub is gone — or after the same instance was re-created for a new visit — neither transitions, nor raises a cue, nor throws. While a launch is in flight, `launching` stays set and `openGame` refuses at the top, so a tile tap and a cue retry cannot run two loads at once.

### 4.7 Idle chunk prewarm

`src/game/hub/prewarm.ts` imports the lazy game chunks while the Hub is sitting idle, so a child's first tap does not pay the fetch and the module evaluation. It imports; it never registers. Registration stays where it was — `ensureSceneLoaded` at tap time — so a prewarmed chunk is exactly as inert as a chunk the service worker happened to cache, and ES module caching makes the duplicate import from `openGame` a no-op rather than a second evaluation.

The pacing model is one import per idle slot:

- `startPrewarm` takes `{ entries, scheduler?, imported? }`. `entries` is an ordered `{ key, load }` list; `load` is the same `sceneLoaders[key]` function the tap path calls. The scheduler is `requestIdleCallback` when the host has it and a 16 ms `setTimeout` otherwise (`IDLE_FALLBACK_DELAY_MS`), and it is injected, which is how the tests drive time.
- Exactly one import is ever in flight. The next idle slot is requested only after the previous import settles, so the main thread never holds two module evaluations at once and the pacing degrades to "as fast as the browser offers idle time", not "as fast as the network returns".
- A key already in `imported` is skipped **without** consuming a slot: the pump walks past it and asks for the next one immediately. A rejected import is swallowed and **not** marked imported, so the failure costs one slot and the next Hub visit re-attempts it. There is no retry inside a pass and nothing reaches the child — the service worker's precache is the offline net.
- `cancel()` clears the pending idle handle and discards the in-flight result; nothing resolves, nothing throws, no callback survives. The controller is the whole surface: `startPrewarm` returns `{ cancel }`.

Ordering is `recencyFirstOrder(progress, gridOrder, allKeys)` — a pure function over the active profile's progress map. Games the profile has played sort by `lastPlayedAt` descending, so a returning child's favourites arrive first; everything never played follows in Hub grid order; an unparseable timestamp counts as never played. The order is recomputed for every pass, from whatever profile is active when the pass starts.

Hub wiring (`src/scenes/HubScene.ts`):

| Piece | Behaviour |
| --- | --- |
| `PREWARM_START_DELAY = 1200` | The pass starts 1200 ms after the entrance flow has settled. The timer is armed in `create()` alongside `scheduleIdleAttract()`, never inside `sceneEntrance`, so the entrance tween is never competing with a module evaluation. |
| `prewarmEntries()` | Joins `GAME_TILES` grid order with `getProgress()` and `sceneLoaders`, skipping any tile whose scene has no loader. |
| `canPrewarm()` | Three gates, all of which must hold: not `timeUp` (the daily play-time lock), not `launching` (a tap is in flight), and not `isDocumentHidden()`. The visibility gate is built on `canObserveVisibility()`, so a host with no visibility surface counts as visible and keeps the prewarm running. |
| `syncPrewarm()` | The single entry point: cancels when a gate closes, and otherwise arms the start timer once (no-op while a timer or a pass already exists). Called from `create()`, from `refreshPlayTimeState()` in both directions (the lock can arrive or clear with a refresh), from `handleVisibilityChange` when the tab becomes visible, and from `openGame`'s failed-launch branch. |
| `startPrewarmPass()` | Re-checks `canPrewarm()`, builds the entries and hands them to `startPrewarm` with the shared `prewarmImported` set. |
| `cancelPrewarm()` | Removes the start timer and cancels the controller. Called from `openGame` **immediately after the `launching` guard and before the load** — the tap always wins — from `create()` (both before the visit token bump and after it, so a stale pass cannot outlive a re-created scene), from `refreshPlayTimeState()` when a gate closes, and from the `shutdown` handler next to `idleCallTimer`. |
| `restartPrewarm()` | Cancel-then-start, used on a profile switch so the new profile's recency order applies immediately. |
| `prewarmImported` | One `Set<string>` per scene instance, shared across passes and visits. It is the only cross-visit state: it stops a re-entered Hub from re-importing what a previous pass already imported, and it is what makes a second visit's pass cheap. |

Reuse safety: a cancelled pass leaves its `imported` entries behind deliberately — a chunk that finished loading is loaded for everyone, so the next pass skips it. An import in flight when the Hub shuts down is discarded rather than marked, and `visitToken` is not consulted by the module at all: the prewarm has no post-await work that could touch a dead scene, because it never registers anything.

The behaviour is tested at two levels: `src/__tests__/game/hub/prewarm.test.ts` drives the module with a fake scheduler (order, one-at-a-time pacing, cancellation, a rejected import, idempotence, unparseable timestamps), and `src/__tests__/scenes/hubScene.test.ts` asserts the Hub wiring (the 1200 ms delay, the three gates, cancellation ahead of the load in `openGame`, the shutdown cancel, and the profile-switch restart). The measured first-tap effect — cold versus warm, and what the pacing means for a child who taps immediately — is recorded in [`docs/perf-baseline.md`](./perf-baseline.md#idle-chunk-prewarm--first-tap-verdict-2026-10-27).

### 4.8 Idle art-queue prewarm

`ART_KEYS_BY_GAME` in `src/game/hub/prewarm.ts` extends the idle engine with the art half of a cold tap: every texture key each game rasterizes in its own `preload`, as key-plus-tier-size pairs transcribed from the scenes' declared art groups (`story-order` from `preloadStoryOrderArt`). Shell-owned `tile_*`/`sticker_*` keys are excluded — they are warm from boot. Key-only strings live here deliberately: importing the group objects would drag every game's SVG markup into the shell entry.

`artKeysInRecencyOrder(keysByGame, progress, gridOrder)` is the pure recency-first flattening: each game's keys in declaration order, cross-game duplicates kept at their first (most-recent-game) occurrence, a first visit falling back to grid order — mirroring the chunk order.

Pacing mirrors the chunk engine one slot at a time:

- `startArtPrewarm` takes `{ keysByGame, gridOrder, getProgress, queued?, isPresent, queueKey, scheduler? }`. The order is recomputed from `getProgress()` on every tick, so a profile switch mid-cycle reorders the remaining keys; an in-flight raster is never aborted, its outcome only discarded when cancelled.
- A key already `isPresent` in the TextureManager is marked queued without consuming a raster; a rejected raster is swallowed into a pass-local failure set — no in-pass retry, no unhandled rejection — and stays out of the shared `queued` set, so the next pass re-attempts it. The tap path covers a missed key through the existing placeholder exactly as without prewarm.
- `cancel()` drops the pending slot and discards the in-flight result, mirroring the chunk tap-wins rule.

Hub wiring (`src/scenes/HubScene.ts`), behind the same gates as the chunk pass:

| Piece | Behaviour |
| --- | --- |
| `ART_GROUP_LOADERS` | One dynamic `import()` per art group (12 groups plus the two scene-local modules, Story Order's panels and Robot Path's six drawings): the markup ships in lazy chunks, never the shell entry — pinned by a source-guard test. Loaded tables stay cached for the Hub's lifetime; unknown keys resolve to `undefined` and are skipped. |
| `ART_GROUPS_BY_GAME` | Per-game group list mirroring each scene's `preloadArt([...])` declaration and the `ART_KEYS_BY_GAME` composition; the resolver parity test resolves every key of all 25 games through it. |
| `queueArtKey` | Skips keys that landed meanwhile, unresolvable keys, and resolutions settling after cancel, shutdown or tap (a per-pass generation id discards them); otherwise queues `load.svg(key, toDataUri(svg), tierSize)` at the key's texture tier, calls `load.start()`, and settles on the loader's `complete`/`loaderror` — one raster per idle tick. |
| Shared lifecycle | The single 1200 ms post-entrance timer arms both passes; `cancelPrewarm` cancels both and bumps the art generation id; `restartPrewarm` restarts both. The art cue module is never imported during idle. `artQueued` is shared across visits, so a re-entered Hub resumes where the last visit stopped. |

A fully warmed game queues zero art keys in `preload()` — `preloadArtGroups` only queues keys the TextureManager lacks — and the unchanged `GameSceneBase` show-then-clear cue wiring takes the cue down on `create` before it can paint, so no cue appears on entry. The behaviour is tested at both levels: `prewarm.test.ts` pins the table key-for-key against the live group objects (sizes pinned to `textureSizeFor`, shell-key exclusion asserted) and drives the queue with a fake scheduler (order, one-per-tick pacing, present-skip, per-tick reorder, tap-cancel, failure-swallow with next-pass retry); `hubScene.test.ts` asserts the Hub wiring (arming, tier/data-URI/`start` pins, no cue during idle, lock/hidden suppression plus resume, tap-cancel ordering, shutdown cancel plus cross-visit resume, 25-game resolver parity, warmed-game zero-queue). The measured cold-tap effect is recorded in [`docs/perf-baseline.md`](./perf-baseline.md).

### 4.9 Robot Path

Robot Path is the suite's programming game, and the one game whose answer is a
program rather than a tap. `src/game/robotPathLogic.ts` owns the model.
`DIRECTIONS = ["up", "right", "down", "left"]` are absolute steps in grid space,
so a command means the same thing wherever the robot stands; the board is 3×3
(`GRID_SIZE = 3`) and every round starts on the bottom row. A round carries its
start, its star, its rocks and its `solution`, and `buildPlaythrough` builds the
six rounds once per visit from an injected `Rng`, so a test can pin a playthrough.
`ROUND_SPECS` fixes the ladder by position — bands 1, 1, 2, 2, 3, 3 with step
ranges 2–3, 2–3, 3–4, 3–4, 4–6 (one rock) and 6–8 (two rocks) — and
`MAX_COMMANDS = 8` sizes the strip to the hardest route.

Commands are judged at placement, not at run time. `canPlace` walks the current
prefix from the start tile and refuses a step that leaves the board, enters a rock
or follows one that already reached the star, so an illegal program cannot be
built (D3). That is what makes `removeFrom` safe: the strip is always a legal
prefix, and tapping a filled slot drops that command and everything after it
(D4). `runProgram` still replays a program defensively and reports a refused step,
`firstDeviation` names the first command that left the round's own solution, and
`hintFor` yields the first correct arrow only after two stopped runs (D11).

`src/scenes/RobotPathScene.ts` extends `ChoiceRoundScene` for whole-round
resolution but drives the round itself. Nine 112 px tiles at a 124 px pitch fill
the frame; four 112×112 palette arrows sit at `y = 560` (centres 332, 452, 572
and 692), eight 80×80 slots at `y = 676` (centres 218 through 806 at an 84 px
step, the last slot's right edge at 846 px, clear of the Go button) and the
112×112 Go button at (920, 676) — every target at or above the 64 px floor and no two
overlapping. `preload()` rasterizes the six drawings of `ROBOT_PATH_ASSETS` into
the game's own chunk; tiles, arrows and the ghost trail are `Graphics`, drawn
from the same constants that place their hit rects, so a tap cannot disagree with
what is drawn.

The run loop is the game's whole feedback model. Go replays the strip at
`STEP_MS = 450` per command through one guarded token, so a run superseded by a
round change stops touching the board. A command that reaches the star resolves
the round and fills the dot. A run that stops short keeps every command, pulses
the first offending arrow, records one wrong answer for the round, and
`onWiggleComplete` returns the robot to its start without clearing the strip, so
one arrow can be dropped and the same round run again. Input is locked only while
that reaction plays, which is how NFR-5 holds: a run never leaves the board
locked, whatever its outcome.

The `?e2e=1` bridge publishes the board through `e2eRobotPath()`
([§10.5](#105-the-browser-journey-layer)): `round`, `solution`, `commands`,
`palette` (each arrow's direction and centre), `slots` (index, centre, `filled`),
`go`, `robot`, `star`, `runs` (finished runs this round, both outcomes) and
`solved`. The last two are counters the scene keeps for exactly this purpose, so
a journey can tell a stopped run from an advanced round without sleeping on a
timer.

### 4.10 Hub group chips and the filtered board

Every registry entry carries a `group` (`letters`, `numbers`, `thinking`, `play`, `stories`); the id type lives in `src/types/index.ts` and the words live in `src/game/hubGroups.ts`. That module owns the chip table (id, 14px word, spoken sentence, glyph key), `HUB_SELECTIONS` (All first, then the five declared groups), `visibleTileIndexes(selection)` — the registry indexes a chip shows, in registry order — and `selectionSpokenName`. `HUB_GROUPS` is `as const satisfies readonly HubGroup[]`, so a group id without a table row fails typecheck rather than drawing an empty board.

`src/game/hub/groupLayout.ts` is the pure geometry both boards draw from. Chips are 96×84 with 10px between them, centred at `y = 66` in the top band: at 1024 wide their centres are `247, 353, 459, 565, 671, 777`, scaled from the live canvas width so the row clears the album tile's hit area (to `x = 116`) and Settings at `x = 908`. Filtered tiles are 176×196 with 20px spacing, `n` columns for `n ≤ 3` and three otherwise, each row centred on the canvas; six tiles land as 3×2, five as 3+2 and two as a centred pair. The All geometry (`hub/gridLayout.ts`) is untouched.

`src/game/hub/groupChips.ts` builds the row once per grid lifetime: a cream plate, a glyph, a 14px word and a 96×84 hit `Zone` per chip. The tap goes through the zone rather than the plate so the row cannot be mistaken for a game tile by the launch tests or the browser bridge, and the selected state is fills and strokes only — no tween, because NFR-4 gives the chip row none. A chip tap calls `HubGrid.setGroup`, which repaints the row, rebuilds the board through `buildFilteredGrid`, hides the page dots on a narrow viewport and notifies the owner through `onBoardChange`; `HubScene` speaks the group's name through `speakSentence`, and the selection resets to All in `resetForVisit()`, so nothing is persisted.

Glyph ownership: the five `group_*` files live in `src/assets/svg/ui/` and are explicit `SHELL_ASSETS` rows — the boot glob keeps only `tile_`/`sticker_` stems, and `ui/**` would inline the lazy glyphs group — with a `/^group_/ → icon` tier rule, so they rasterise at 160px for a 40px display. The All chip ships no art: its 2×2 grid is drawn as four 12px squares, which also serves as the fallback for a group whose texture is absent, so a chip can never paint Phaser's missing-texture box.

Each Hub entry creates a fresh, profile-scoped, memory-only `ReplayVisit` (never saved). `src/game/replayVariety.ts` supplies a deterministic suggestion: unplayed-this-visit first, then least-recently played via existing `lastPlayedAt` stamps, then registry order, never the just-played or just-suggested game unless it is the only one left (a `forcedRepeat`). `src/game/hub/replayCue.ts` draws the suggestion as a textless static `Graphics` ring on a visible tile, feeds the same selector to the idle wiggle (`ATTRACT_WIGGLE_COUNT = 2`), and keeps a separate per-profile cursor that advances one earned sticker per visit with wrap-around, falling back to one dashed empty slot when none are earned. The spotlight is redrawn from the grid state after a shelf rebuild and destroyed on shutdown; all cues are static under reduced motion. Switching profile resets the visit and re-derives both cues. A seeded simulation of 1,200 eight-play visits proves a median of at least four distinct games with no unexpected immediate repeats.

Above the board on the unfiltered Hub, a silent row of three icon-only Today's-picks tiles (176×116, centred at `y = 166`) offers the day's ritual picks; a group filter hides the row. `src/game/hub/todaysPicks.ts` derives the picks from the signals the Hub already stores — one untried game, one longest-not-played, one nearest its next mastery threshold (1/5/15) — so the same profile shows the same picks all day and nothing new is persisted: no stored state and no schema change. A ribbon tap launches its game through the same activation path as a grid tile.

### 4.11 Fix-It Machine

Fix-It Machine is the suite's debugging game: the one place where the child is
shown a program that is already written, and the wrong step is the puzzle.
`src/game/fixItMachineLogic.ts` owns the model. Six icons in three families —
`spray`/`pour` (liquid), `paint`/`polish` (coat), `lift`/`stack` (move) — carry the
action, and `familyPartner` names the sibling an icon shares a family with.

Rounds are generated, not authored. `ROUND_SPECS` fixes only the positional
grammar of each rung — program length 3, 3, 4, 4, 5, 5 and band different,
different, related, related, same-family, same-family — and `buildRound`
samples the job constructively to fit it: a distinct-tool program, a bug card
past the first (`bugIndex ≥ 1`), and a wrong tool in the rung's band built
outside the program, so any generator yields a legal round in one pass with no
retries. `buildPlaythrough` deals the six toys seeded, each exactly once (a
standalone `buildRound` serves its rung's toy in `TOYS` order); the tray offers
the right tool plus two others, never the tool already proved wrong and never
the right tool twice. The wrong card is never card 0, and its tool never
appears elsewhere on the tape, which is what makes the diagnosis decidable for
a four-year-old: the wrong step always follows a correct one and never looks
like a second occurrence of itself.
`isWrongCard`, `correctAction`, `applyRepair` and `isSolved` are the whole
interface the scene needs, and `hintLevelFor` turns missed taps into the three
hint levels (2, 4 and 6 taps).

The ladder is how close the wrong tool sits, not how many cards there are:
`SimilarityBand` is `different` (a family the routine never uses), `related` (a
family it does use) or `same-family` (the sibling of the right action), and
`fixItMachineLogic.test.ts` sweeps seeds asserting each generated substitution
holds the band its spec claims, with the bug past the first card and the wrong
tool outside the program.

The game speaks one line — "Find the wrong card and fix it." — through the shared
narrator and speaker glyph, so a pre-reader knows the ask without reading it.

`src/scenes/FixItMachineScene.ts` extends `ChoiceRoundScene` for whole-tape
resolution but drives the round itself. Five 96×96 tape slots sit at `y = 552`
(centres 512 ± 108, so 296 through 728), three 96×96 tray slots at `y = 664`
(centres 404, 512 and 620) and the 112×112 Go button at (896, 664) — every
target at or above the 64 px floor and no two overlapping. `preload()`
rasterizes the sixteen drawings of `FIX_IT_MACHINE_ASSETS` into the game's own
chunk; the tape outlines, tray plates and Go glyph are `Graphics`, drawn from the
same constants that place their hit rects.

The run loop is the game's feedback model. Go plays the tape at `STEP_MS = 550`
per card through one guarded token, so a run superseded by a round change stops
touching the board. A repaired tape resolves the round and fills the dot; an
unrepaired one sets the machine to its puzzled pose, rings the wrong card and
leaves the tape, the round index and the child's input exactly as they were — the
funny result is the diagnosis, not a penalty (D4). Tapping a card that is not the
bug knocks it and counts a missed tap; tapping the bug opens the tray, and the
right tool rewrites that one card in place.

The `?e2e=1` bridge publishes the bench through `e2eFixItMachine()`
([§10.5](#105-the-browser-journey-layer)): `round`, `solution`, `tape`, `bugIndex`,
`solved`, `wrongTaps`, `hintLevel`, `failedRuns`, `trayOpen`, `cards` (index and
centre), `tray` (index, action and centre), `go`, `machine` and `goal`. The
counters are the scene's own, so a journey can tell a stopped run from an
advanced round without sleeping on a timer.

---

## 5. Components

Twenty-six modules live in `src/components/` (thirteen at the top level and thirteen under `settings/`). Most are plain classes that take a `Phaser.Scene`; `ArtLoadingCue.ts` and `GameLoadCue.ts` are factories that return a handle, because each cue owns its own tweens and its own shutdown hook. None extends a scene.

### 5.1 RoundNarrator

`src/components/RoundNarrator.ts` is the single "hear it again" narrator. It owns the replay glyph (`SpeakerButton`), the optional written label, the mute presentation and the caption fallback, so no scene builds a `SpeakerButton` directly.

Options: `{ x, y, replay, announce?, label?, caption? }`. On construction it creates the glyph, creates the label when configured, subscribes to `voiceschanged` when a caption is configured, and speaks `announce` once through `speakSentence` unless captions are active.

Caption state machine — used by Feelings Faces, the one prompt with a written form:

1. **Immediate caption** when `!getSettings().sfxEnabled` or when speech is unsupported.
2. Otherwise the engine's voice list decides, and it is asynchronous: an empty first `getVoices()` read means "unknown", not "no voices".
3. With an event-capable engine the decision waits for `voiceschanged`; when that fires, the voice list is cached, `voicesSettled` is set and `applyCaptionState()` runs.
4. An engine without `addEventListener` cannot populate late, so its empty list decides immediately.
5. A flip rebuilds the label and glyph in place and calls `onChange(captioning)`, so the scene can re-render the round. The rule line is never re-spoken by this path.

`refreshCaptionFallback()` re-reads the decision at a round boundary deliberately silently — no rebuild and no `onChange` — because a notification mid-render would re-enter the scene's speak path and say the sentence twice. `setActive(active)` forwards to the glyph's pulse. `destroy()` removes the listener and destroys the glyph and label.

### 5.2 Mascot

`src/components/Mascot.ts` draws professor mascot poses from the `mascot_idle` and `mascot_celebrate` textures at `MASCOT_SCALE = 0.2`, positioned by `createCornerMascot(scene)` at `MASCOT_CORNER_MARGIN = 90` from the corner, behind gameplay at `MASCOT_DEPTH = -1` and touch-inert.

| Method | Normal | Reduced motion |
| --- | --- | --- |
| `wave()` | 8° over 200 ms `Sine.inOut` | 4° over 120 ms |
| `nod()` | 6° over 150 ms | 3° over 90 ms |
| `cheer(big)` | celebrate pose, 1.1× over 180 ms (`big`: 1.2× over 260 ms) `Back.out`, self-cleaning sparkle ring r 36 (big 48), colour `0xffd166` | pose swap only |
| `curious()` | 10° tilt + 6 px hop over 220 ms | 5° / 140 ms |
| `idleLoop()` | 3 px bob 2500 ms yoyo, squash-blink `scaleY 0.92` every 3700 ms | no-op |

`cheer` retires any in-flight cheer before starting, and pauses the blink while celebrating. Hub wiring: greeting flap on entrance, `idleLoop()` while idle, cheer on `justEarned`. Games wire cheer to correct taps and to the win, and nod to incorrect taps — Animal Trace does not nod, because it has no wrong answer.

### 5.3 ParentLock

`src/components/ParentLock.ts` gates adult-only controls behind a hold. `DEFAULT_HOLD_DURATION = 3000` ms, one hold per active pointer, ring radius 48 px in `0x68d391` at 0.6 alpha, depth 10000, animated by a value tween that starts at twelve o'clock. `pointerup`, `pointerout` and `pointercancel` cancel the hold and fire `onFailure` once; `destroy()` cancels silently; success fires exactly once. The ring is cleared on release, cancel and shutdown, so no display object survives the interaction. Hit areas are `Rectangle(0, 0, 96, 96)` anchored at the object's top-left display bounds, which is why the back button's lock works independently of `setOrigin`. The PRD covers why adult actions are gated ([`docs/PRD.md#53-the-parental-lock`](./PRD.md#53-the-parental-lock)).

### 5.4 SpeakerButton

`src/components/SpeakerButton.ts` is the replay glyph: a 96 px `icon_speaker` image with a 96×96 **centred** hit rectangle (`Rectangle(-48, -48, 96, 96)`), press feedback, `onSpeak` on pointerdown and an active pulse (`ACTIVE_PULSE_MS = 600`, alpha 0.6→1) while speech plays. Muted presentation is `MUTED_TINT 0xa0aec0` at `MUTED_ALPHA 0.6`; active is `ACTIVE_TINT 0x68d391`. It is constructed by `RoundNarrator` and, in tests, injected through `GameSceneBase`'s speaker setter.

### 5.5 SettingsPanel and the settings group

`src/components/SettingsPanel.ts` renders the parental controls above `HubScene`. It owns the backdrop (`0x000000` at `BACKDROP_ALPHA 0.6`, which closes the panel when tapped), a `PANEL_WIDTH = 480` × `PANEL_HEIGHT = 760` cream panel (`0xfff8e7`), and three toggles plus a voice chip:

| Control | Behaviour |
| --- | --- |
| Music | `AudioManager.setBGMEnabled`, persisted |
| Sounds | `AudioManager.setSFXEnabled`, persisted; captions the Feelings Faces prompt |
| Adaptive | `Settings.adaptiveDifficulty`, persisted, ON by default |
| Voice | cycles `availableVoiceOptions()` with 24-character truncation and a "Hi! I can talk." preview through `VoiceRow` |

Rows step by one pitch from a first-row offset of `-47` from the panel centre: `ROW_PITCH = 56` is both the distance between adjacent rows and the height of each row's hit band, so the eight rows land at `-47`, `+9`, `+65`, `+121`, `+177`, `+233`, `+289` and `+345`. Rows are `ROW_CARD_WIDTH = 400` × `ROW_CARD_HEIGHT = 68` cards behind 32 px labels, and each row's band is `ROW_HIT_WIDTH = 400` × `ROW_PITCH` - the full card width - so the label, the switch and the empty card space all activate the same row. A toggle's band is centred on the card rather than on its label, because the label sits 40 px left of the row centre while the switch is drawn 170 px right of it as a 64×32 track with a 24 px knob offset ±16. The band ends at the card edge, so that track, centred 170 px out, reaches 2 px past it: the switch's own overhang is the one part of the row a tap does not reach. `VoiceRow` carries two controls, so it splits its one band where its two labels actually meet: both labels are created first, the boundary is the midpoint of the gap between the extents they render to, and it is clamped so each half keeps at least 96 px and stays inside the card; a chip label whose extent still crosses that boundary is truncated further, 2 characters at a time down to 8, and the boundary and both hit areas are recomputed after every label change, so cycling voices cannot drift. `TOGGLE_HEIGHT = 96` and `ROW_HEIGHT = 64` remain for the modal buttons and for the overlays that keep their own layout and the 64 px floor: `ProfilesOverlay`, `ProgressOverlay` and the iOS how-to overlay the install row opens. The band is 56 px and not 64 because eight rows plus the title and footer cannot each carry a 64 px band inside the 760 px panel without the bands overlapping, and an overlapping band gives the tap to whichever row is drawn last; the cards are 68 px on that 56 px pitch, so each card laps its neighbour by 12 px and the visible seam sits 6 px above the boundary of the band below it, leaving a 6 px strip that still activates the upper row - the residual the pitch trade buys. Each band is applied through centredHitArea() (primitives.ts), which exists because Phaser adds a Game Object's displayOrigin before it tests a custom area: on an origin-0.5 label that origin is half the rendered text, so a rectangle written around the label would shift every time the label changed, and the switch-side half of the row would drift outside the band. The callback subtracts the display origin back out, so the rectangle is measured from the object's position and every single-control row's band is the same 400 x 56 whatever its text says. The Voice row is the exception: its one band is carved into a chip half and a preview half by the measured split above, and the halves' outer edges are the union of the card and the rendered label, because "Preview" at 26 px is wide enough to pass the card's right edge - anything outside every band would fall on the backdrop, whose tap closes the panel. The footer shows `v${__APP_VERSION__}` in 24 px `DISABLED_COLOR` (`#a0aec0`) at `centerY - 75`. Turning Sounds back on plays `playCorrect()` as the confirmation chime.

While the panel is open `allowPinchZoom()` relaxes the `user-scalable=no` viewport so parents can zoom; `restorePinchZoom()` puts it back on close.

**First-run parent guidance.** `src/components/ParentGuideCard.ts` is the Hub card shown while `parentGuideSeen` is unset: it teaches the 3-second hold-to-open Settings gesture, offers an "Open parent guide" deep-link (`SettingsPanel.openHelp("parental-lock")`), and a dismiss control that persists the seen flag; it never takes focus and is keyboard-dismissible. Opening Settings also marks the guide seen. Once seen, the panel shows a standalone live voice-status line using the same `voiceLineFor` copy as the card's notice slot (exactly one voice line at a time, pending reads as a neutral "checking" state, and the subscription lives for the panel's lifetime).

`src/components/settings/` holds the rest:

| File | Responsibility |
| --- | --- |
| `primitives.ts` | palette, panel/toggle/row dimensions, `addRowCard`, `createRow`, toggle drawing |
| `ProfilesOverlay.ts` | profile list, add/delete/switch, per-profile limit chips (Off/15/30/45/60); its custom hit areas (the Delete button and the play-time chip) go through `centredHitArea()` from `primitives`, which cancels the `displayOrigin` the engine's `InputManager` adds before testing a custom area, so the described rectangle is the live zone, not the drawn label's extent |
| `ProgressOverlay.ts` | the Learning Progress report: an Overview page of three statements ([§5.9](#59-local-insights-and-the-overview-page)), then per-game stats, 6 rows per page (`PROGRESS_PAGE_SIZE = 6`), accuracy bar, `★` mastery at 3 wins, relative last-played, 7-day strip, then a final sticker-album page (`stickerAlbum.ts`); its custom hit areas (the close glyph, the page chevrons and the avatar chips) go through `centredHitArea()` from `primitives`, which cancels the `displayOrigin` the engine's `InputManager` adds before testing a custom area, so the described rectangle is the live zone, not the drawn glyph's or avatar's extent |
| `ResetModal.ts` | two-step destructive confirm (`Reset all stickers?` with Cancel/Reset); on success calls `resetProgress()`, then clears `parentGuideSeen`, sets the row to `Progress cleared`, and calls the panel's `onProgressReset` so the Hub shelf re-renders immediately |
| `VoiceRow.ts` | voice chip cycling and preview |
| `InstallRow.ts` | install state row read from the app-lifetime tracker — `installable`, `ios-howto` or hidden |
| `HelpButton.ts` | the persistent 96 × 96 Help control raised beside the ✕ in the header on both pages; publishes its live centre to the bridge |
| `helpContent.ts` | the eight static topic definitions (`HELP_TOPICS`, `HelpTopicId`, `HelpTopic`): one short intro and at most four bullets each, in fixed menu order |
| `HelpOverlay.ts` | the read-only Help screens: a 2 × 4 topic menu and a detail screen with Back, Previous, Next and ✕, all drawn inside the shared 480 × 760 panel |

**Parent Help lifecycle and boundaries.** `SettingsPanel` constructs one `HelpButton`, one `HelpOverlay` and one shared `overlayObjects` bucket. The button is a sibling of the persistent ✕, so it survives page switches, is re-raised after every `buildPage()`, and calls `helpOverlay.open()` on tap; it inherits the Settings gate and requires no second hold. `HelpOverlay.open(topicId?)` resets an already-open overlay to the topic menu, or deep-links straight to the named topic when one is given (the Hub parent card's "Open parent guide" button uses `parental-lock`); `close()` clears the screen, the selected topic and every drawn object in the bucket. Closing Settings calls `helpOverlay.close()` before the shared buckets are destroyed, and `destroy()` of the overlay cancels its pending input handlers. Grid cards use 200 × 96 px hit areas on a 96 px row pitch; detail bullets live at `POINT_ROW_START = -105` with `POINT_ROW_PITCH = 90` and wrap at 420–430 px. Navigation stays inside Help: **Back to topics** returns to the menu, **Previous**/**Next** walk the fixed `HELP_TOPICS` order with their controls null at the first and last detail, and no Settings page switch is offered while a topic is open. All eight topics are local, static copy bundled in the `parent-help` chunk: no storage, settings, download, audio, network or external-navigation call is reachable from Help, and no second overlay can be opened over it.

**E2E state.** The read-only bridge publishes `e2eHelpButton()` (the control centre, `null` once Settings closes) and `e2eHelp()` (`E2EHelpState`: `screen` of `topics` or `topic`, `topicId`, `topicIndex`, `topicCount`, `topics` centres and `controls` points for close/back/prev/next). Both are `null` when Help or Settings is closed, so journeys tap drawn points rather than copied constants and can assert each close path. `SettingsPanel.e2eOpen()` reports liveness from the panel itself (`!destroyed`) rather than from a holder that outlives it.

**Regression protections from this track.** All three hub grid builders (`gridBuilder.ts` for wide, paged and filtered grids) capture `gestureBlocked()` at tile `pointerdown` and refuse an unmatched `pointerup`. Without that capture, WebKit and Firefox delivered the release after Settings closed to the How Many tile underneath, mutating its play/activity record while the save snapshot still looked unchanged. Matching-press repairs in `hubScene.test.ts`, `hubSceneLoad.test.ts`, `firstWordsIntegration.test.ts`, `feelingsFacesFlow.test.ts`, `hubEngagement.test.ts`, `hubPlayTime.test.ts` and `navigation.test.ts` now dispatch `pointerdown` before `pointerup` for ordinary tile taps, so the guard cannot starve real play. `HubScene` reads `settingsPanel?.e2eOpen()` for gesture ownership, so a destroyed panel stops blocking play immediately. The four-engine Help journey (`e2e/journeys/help.spec.ts`, in `CORE_SMOKE_TEST_MATCH`) walks all eight topics and checks both close paths with unchanged saves.

`src/utils/pwaInstall.ts` splits into an injectable core and a thin browser adapter. `createInstallTracker(deps)` is the core: it takes the user agent, the standalone predicate and the two listener methods as an object, decides between the three states, and is what the suites drive. `createBrowserInstallTracker()` is the only place `window` and `navigator` are read, and it goes inert where they are absent or partial - a scene suite's partial `window` stub gets a tracker that reports `hidden` and attaches nothing rather than a throw.

The page holds one tracker for its life. `initInstallPrompt()` runs in `src/main.ts` before `new Phaser.Game`, beside `initPwaBridge` ([§3.1](#31-phaser-configuration)), and `getInstallPromptTracker()` returns that stored instance, creating it lazily for an entry point that never called init; a second init reuses the instance, so a page registers one listener pair. `SettingsPanel` borrows it as its default and leaves `destroy()` alone, so closing Settings never stops the capture. `promptAvailable` means a captured, unused prompt exists: spending it clears the flag, only a fresh `beforeinstallprompt` sets it again, and a refused prompt ends as spent too.

### 5.6 ChildStickerAlbum and PlayTimeIndicator

`src/components/ChildStickerAlbum.ts` is the kid-facing sticker album the Hub opens from its top-left tile: a 72 px emblem (the first earned sticker, else the first game's) with a 96×96 hit area inset 20 px, written in texture-frame space (`albumTileHitArea`) so the target stays 96 px at any raster tier. `HubScene.openAlbum()` re-derives the slots from the active profile on every open via `deriveAlbumSlots` (`src/game/childStickerAlbum.ts`): all 25 registered games in registry order, earned stickers in full colour with their tier stars (`★` × tier at 1/5/15 wins, `#b7791f`, 54 px below the sticker centre), unearned stickers as the same art tinted `0x2d3748` at 35% alpha. The view is a centred 5×5 grid (column pitch 176 px, row pitch 122 px) over a full-screen paper backdrop (`0xfffaf0`; depths 50/51/52) that swallows stray taps; the Hub's own "← Back" control (depth 53) closes it and restores the board as left. An earned tap pops the sticker (160 ms yoyo, or reports immediately under reduced motion) and then launches the game through the existing Hub tile navigation; a silhouette tap only wiggles it. Every control requires the press to start on it — Phaser delivers a release over objects created mid-tap at the same spot, so the tile, the stickers and Back all guard on their own `pointerdown`. The derivation is read-only (no storage or schema change), and the parent Learning Progress album and the Hub sticker shelf are unchanged. The former `ProfileChip` kid profile-switcher is retired: profiles are switched, created and deleted from Settings behind the parental hold.

`src/components/PlayTimeIndicator.ts` renders the active profile's remaining budget as a textless arc: `HINT_ARC_RADIUS = 12`, cool `0x68d391` turning warm `0xed8936` within five minutes of the limit, replaced by a moon badge once the limit is reached. `PlayTimeNudge` is the pre-launch delay: `NUDGE_DELAY = 2000` ms at `NUDGE_DEPTH = 20`.

### 5.7 PwaToast and PwaToasts

`PwaToast.ts` draws one 520×150 cream toast with 200×72 buttons (primary `#2b6cb0`, secondary `#a0aec0`). Every custom hit area on the toast's controls goes through `centredHitArea()` from `settings/primitives`, which cancels the `displayOrigin` the engine's `InputManager` adds before testing a custom area, so each button's live zone is the described 200×72 rectangle centred on it, not the rendered word's extent. `PwaToasts.ts` owns the lifecycle: it subscribes through `pwaBridge` and surfaces an update-available toast (action: reload into the waiting service worker) and an offline toast. `registerType: "prompt"` in the PWA config is what makes the update toast possible instead of a silent takeover. The Progress overlay's avatar chips apply the same helper to an `Image` and carry its one accepted overlap: because the engine divides an `Image` tap by the drawn scale (`TransformXY`) before the helper's callback runs, the chip's rectangle is written in the image's local frame as `96 / chipScale`, so the live band still measures 96×96 in scene space; the chips ride a 56 px pitch, so adjacent bands overlap, and the later-drawn chip wins each seam.

### 5.8 Typography and fonts

`public/fonts/baloo2-latin.woff2` is the only bundled face. It is declared by `@font-face` in `src/styles/style.css`, copied verbatim into `dist/` like the rest of `public/`, and precached with the shell, so text renders in Baloo 2 from the first offline frame.

`src/utils/typography.ts` is the single source of text styling: `FONT_FAMILY`, four size presets (`FONT_SIZE_SMALL` 18, `FONT_SIZE_MEDIUM` 24, `FONT_SIZE_LARGE` 32, `FONT_SIZE_XLARGE` 40) and `textStyle()`, which merges the bundled family under whatever props the caller passes. Every `Text` object is built through it, so no scene names a font family of its own.

The face also backs the letter and numeral SVGs, which set `font-family` on a `<text>` element; that dependency is why `BootScene` gates on `ensureGlyphFontLoaded()` ([§3.2](#32-bootscene)).

The parental Settings panel is the one surface that runs larger than the game presets: a 36 px panel title, 32-34 px row and toggle labels, and 30 px buttons, which is what the readability pass bought when the face replaced the bundled monospace.

### 5.9 Local insights and the Overview page

Every profile carries an `insights` record beside its `progress` and `activity`, so the parent's report is derived from the same save the games write:

| Field | Meaning |
| --- | --- |
| `currentStreakDays` | consecutive local days with a completed session |
| `bestStreakDays` | the running maximum of the above, never decreasing |
| `lastStreakDay` | the local day key (`YYYY-MM-DD`) of the last counted completion, or `null` |
| `limitHitDays` | local days on which the daily play-time cap was reached |
| `lastLimitHitDay` | the local day key that increment last happened on, or `null` |

`SCHEMA_VERSION` stayed at `1`. The field is additive and backfilled: an existing payload still classifies as a known version, `normalizeInsights` supplies zeros and nulls for anything missing or malformed, and `bestStreakDays` is raised to `currentStreakDays` when a stored pair is inconsistent. There is therefore no migration step to write, and a payload saved before the field existed normalises to exactly what a fresh profile holds — the two are indistinguishable once read, which is the property a version bump would have had to buy back.

`src/game/insightsLogic.ts` owns the two write paths. `advanceStreak` counts one completion per local day: the same day is a no-op, the day after the stored one extends the streak, and any other gap — a missed day, a long absence, or a stored day in the future because the device clock moved backwards — restarts it at `1`. `recordLimitHit` increments `limitHitDays` once per local day keyed by `lastLimitHitDay`, and never when `limitMinutes` is `null`. Both take `now` from the caller and compare local day keys from `todayKey()`, so a midnight straddle splits two sessions and a daylight-saving change cannot skip or repeat a day.

`src/game/insightsSummary.ts` derives the page. `summariseInsights(profile, now)` returns the three statements and the numbers behind them:

| Statement | Derived from | Window / floor |
| --- | --- | --- |
| Reach | distinct games whose `lastPlayedAt` falls in the window, out of the registry size; days played from the activity entries the strip draws; lifetime `wins` as completions and their share of started sessions | the same seven local days the activity strip draws (`ACTIVITY_DAYS = 7`), from one `weekStartKey`, so page and strip cannot disagree |
| Accuracy | overall `correct` / (`correct` + `wrong`), then the strongest and hardest game | strongest and hardest only among games with at least `MIN_SUMMARY_TAPS = 10` recorded taps; ordered by accuracy, then taps, then registry order |
| Habit | `currentStreakDays`, `bestStreakDays` and `limitHitDays`, or an explicit "no daily limit set" | no window — the streak is the stored run and the count is lifetime on this device |

A game under the ten-tap floor is never named as strongest or hardest, and a percentage with a zero denominator is `null` rather than `NaN`, so the sentences degrade to written sparse and empty states instead of arithmetic. The reach sentence prints the completion share as `N completions in all (P% of started games finished)`; with no completions it says `nothing completed yet`, and a malformed record carrying wins but no plays prints the count alone because there is no denominator to divide by. The Overview is page 0 of the Learning Progress overlay (`OVERVIEW_PAGES = 1`): the three statements above the seven-day strip, with the per-game pages and the final sticker-album page one chevron away and the page counter totalling seven (Overview, five per-game pages, album). The statements and the strip read the same profile snapshot and the same seven-day window — the summary counts its days from the strip's own activity entries, never from each game's latest stamp — which is why a paged-forward and paged-back Overview prints the same three sentences the strip beneath it continues to draw. The per-game stats lines likewise end with the viewed game's mastery words (`masteryWordsForWins`, from tier 1 up), derived from that game's lifetime wins on the same viewed-profile snapshot the band indicator reads.

`src/game/insightsGuidance.ts` derives the fourth Overview block. `deriveInsightsGuidance(progress, now)` is pure and total over the viewed profile's normalized `GameProgress` map: one pass over the registry builds per-game evidence (wins clamped to plays, scored taps only — Fix-It `probes` never enter accuracy), classifies candidates under the exported `GUIDANCE_*` thresholds (low accuracy: ≥10 taps and <60%; rarely finished: ≥3 plays and clamped finish share <50%; stale: last-played day more than 14 local calendar days ago, computed DST-safely; untried: no plays, wins, answers or valid played day), and picks exactly one winner in that priority order with deterministic intra-category tie-breaks ending in registry order. When nothing qualifies it returns the neutral fallback line with null names and evidence. The overlay derives it once per render from the viewed profile (never the active one), prints its `line` as the fourth page-0 block in the same drawn-lines state as the three statements, and writes nothing to storage; threshold comparisons cross-multiply integers so the strict-below boundaries are exact.

The browser layer observes all of this through the read-only bridge: `E2ESettingsState` gained `progressRow` (the "Progress" row's canvas centre, captured from the row's own layout, not re-derived) and `progress` (`page`, `pageCount`, `lines`, and both chevron centres while the overlay is open, `null` when it is closed). `lines` is the array filled as each Overview `Text` object is created during that render, so the suite asserts the strings the page printed rather than a second call to `summariseInsights` that could agree with the test while disagreeing with the page. The bridge remains inert without `?e2e=1` and stays frozen.

`e2e/journeys/insights.spec.ts` is the reachability proof: it seeds an `abby-little-lab:v2` payload through `addInitScript` — two completed days with their `activity` buckets, three games with accuracy above and below the floor, and a 30-minute cap with one cap-day — holds the gate until the panel opens, taps the published Progress row, and reads all three statements on page 0 with no paging step. Day keys are computed inside the page from the local clock, because a literal `YYYY-MM-DD` stops matching "this week" the day after it is written.

### 5.10 WatchMeDemo

`src/components/WatchMeDemo.ts` is the reusable, textless "watch me" demonstration (RM-24; behaviour in [PRD §4.2](./PRD.md#42-one-narrator-spoken-rules-and-prompts)): a ghost hand glides to the current round's correct target, presses it, and fades away, then hands control back to the scene. It is a plain class taking a `Phaser.Scene` (like the other components in this chapter) and carries no persisted state.

**Exports and construction.** `WATCH_ME_HAND_TEXTURE_KEY` (`"icon_hand"`, registered in `PreloadScene`'s shell set — [§3.3](#33-preloadscene-and-the-boot-asset-table)), the `WatchMeDemoPoint` / `WatchMeDemoTargetProvider` / `WatchMeDemoTarget` types, `WatchMeDemoOutcome` (`"completed" | "skipped" | "stopped"`), `WatchMeDemoOptions` (`onTapConsumed?`, `onFinished?`, `displaySize?`, `depth?`), and `isSpeechSilent()`, which reports that speech cannot be heard right now: `!getSettings().sfxEnabled || getVoiceAvailability() === "unavailable"`. A `"pending"` voice read is unknown, never silent, so it never triggers a demonstration. The constructor creates the hand hidden at the default 96 px display size (render depth 100) and registers its own `shutdown` cleanup; the `hand` image and `isPlaying` are readable at any time.

**Playing.** `play(target)` accepts a fixed point or a provider read at play time and resolves the `WatchMeDemoOutcome`. The gesture is a 600 ms glide in from a neutral lower-right entry offset (+140, +160 px, fingertip anchored near the art's bottom-center), a 160 ms press to 0.85×, and a 220 ms fade. Under reduced motion (`isReducedMotion()` from `src/utils/motion.ts`) the hand instead appears at the target with a 1.12× scale pulse over 260 ms and a 180 ms fade, and never travels. An unusable target (no point, or a provider returning `null`) resolves `"stopped"` without moving; calling `play` while a demo runs stops the current run first. While a demo plays, a scene-input listener plus `tryConsumeTap()` consume any tap (firing `onTapConsumed` once and resolving `"skipped"`), so a skipping tap can never double as an answer tap; the tap-consumption guards live in the scene's answer handlers ([§4.3](#43-choiceroundscene)). `stop()` ends the current run programmatically (resolving `"stopped"`) and `destroy()` is idempotent and silent — it stops playback, unsubscribes, and destroys the hand and glyph — and the component also cleans itself up on the scene's `shutdown` event.

**Silent first-round autoplay.** `armSilentAutoplay(target)` arms the one-shot first-round gate and immediately checks it; `checkSilentAutoplay()` starts the demo and returns `true` only when `isSpeechSilent()` holds. The component subscribes once (via `subscribeVoiceAvailability`) and re-checks only when voice availability flips to `"unavailable"` before the first answer, so a flip that settles before the first answer can still start the demo (NFR-4), while a voiced or still-`pending` first round never triggers it. The gate closes on the first demo start, on `notifyFirstAnswerGiven()` (called by the scene's answer handlers on the child's first answer), on `stop()`/`destroy()`, and on shutdown; an unusable target leaves the gate armed. A successful replay through the glyph also closes it, so the demo never repeats silently after a manual replay.

**Watch-again glyph.** `attachWatchAgainGlyph({ x, y, getTarget, isRoundTransitioning?, displaySize?, depth? })` creates the persistent, textless glyph — reusing the ghost-hand texture (`WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY = WATCH_ME_HAND_TEXTURE_KEY`) at `WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE = 96` px, well above the 44 px touch floor — exposed as `watchAgainGlyph`, and returns `null` when unavailable. `tryReplayWatchAgain()` replays the current round's target (voiced or silent, whichever the settings make true), reading `getTarget` at tap time; it is a no-op returning `false` when the component is destroyed, a demo is already playing, a round transition is in progress, or the target is `null` or throws — the glyph is never an answer surface. Scenes wire the glyph through `ChoiceRoundScene`'s hook ([§4.3](#43-choiceroundscene)); ShadowMatch and BigSmall wire the same lifecycle individually, and the twelve-game coverage set (`WATCH_ME_DEMO_GAME_IDS`) is guarded by `src/__tests__/scenes/watchMeDemoScenes.test.ts`.

### 5.11 CoPlayPromptStrip

`src/components/CoPlayPromptStrip.ts` is the reusable grown-up-facing prompt strip (RM-25; behaviour in [PRD §4.2](./PRD.md#42-one-narrator-spoken-rules-and-prompts)): a text line plus a tap-to-hear `SpeakerButton` glyph that appears in the between-rounds celebration window and clears as the next round renders. It is a plain class taking a `Phaser.Scene` and carries no persisted state; the prompt pools and the seeded rotation dealer live in `src/game/coPlayPrompts.ts` (the §2.2 tree entry beside `colorMatchLogic.ts`, and the module-table row in §7.1).

**Exports and construction.** `CoPlayPromptStripOptions` carries only `x?`, `y?`, and `wrapWidth?`; the prompt size, colour, glyph gap, and bottom margin are module constants (`PROMPT_FONT_SIZE`, `PROMPT_COLOR`, `GLYPH_GAP`, `BOTTOM_MARGIN`), and the strip defaults to centred at the arena width, `height − 44` px, with a 560 px wrap. The constructor leaves the strip unbuilt until the first `show()`, and each wired scene registers the `shutdown` hook that tears the strip down. `CO_PLAY_GAME_IDS`, `CO_PLAY_PROMPT_POOLS` (seven prompts per game) and `createCoPlayPromptDealer(rng = Math.random)` live in `src/game/coPlayPrompts.ts`; the dealer deals lazy per-game shuffled bags — no rng draw until a game's first deal or a reshuffle — with no repeats until a pool is exhausted, then a fresh shuffle, all in memory with nothing persisted. Scenes pass their live seeded rng to the dealer; because the first shuffle is lazy, the current visit's playthrough is generated before any dealer draw (later visits' sequences shift with the shared rng state, which is immaterial outside seeded tests).

**Showing and speaking.** `show(prompt)` sets the prompt text — wrapped to the strip's fixed `wrapWidth`, with no per-prompt re-layout or re-centring — and places the glyph at a fixed offset clear of the full wrap width (`x + wrapWidth / 2 + GLYPH_GAP`), then makes the strip visible — it never speaks. Speech happens only when the glyph is tapped through `SpeakerButton`, which applies the same sound-settings and voice-availability gating as narration replay, so with sound off or no voice the prompt stays silent text. `isVisible` and `prompt` are readable at any time (the e2e bridge's `coPlayPrompt()` probe reads exactly these through the scene's strip, [§4.3](#43-choiceroundscene)). The strip creates no tweens, so reduced motion needs nothing from it.

**Hiding and destroying.** `hide()` clears the prompt and hides the glyph and text; it is safe on an already-hidden strip. `clearRoundContent()` in each wired scene hides the strip first, bounding its life to the celebration window ([§4.3](#43-choiceroundscene)). `destroy()` is guarded and idempotent — it hides and destroys the text and glyph so the strip never reappears — and each wired scene calls it from its own once-only `shutdown` hook (the component test proves teardown; HowMany's scene test proves the scene-level hook). Six games wire the strip (Feelings Faces, Story Order, How Many, Add It Up, Pattern Builder, Odd One Out); the other nineteen games carry no strip and are unchanged. Behaviour is guarded by `src/__tests__/components/coPlayPromptStrip.test.ts`, `src/__tests__/game/coPlayPrompts.test.ts`, the per-scene wiring tests, and the Story Order / Add It Up browser journeys, which assert a prompt actually shows between rounds.

---

## 6. State and storage

`src/utils/storage.ts` is the only module that touches `localStorage`. Everything else calls its exports.

### 6.1 Keys and cache

| Key | Meaning |
| --- | --- |
| `abby-little-lab:v2` | current state (`ProfileV2`) |
| `abby-little-lab:v1` | legacy single-profile state; read for migration and never deleted |

`v2Cache` is a module-scope memo of `{ raw, state }`. `ensureV2()` compares the current `getItem` string with the cached `raw` and returns the memo on a match, which avoids `JSON.parse` + `normalizeV2` on every tap. Any external write, removal or corruption changes the raw string and forces a re-parse.

### 6.2 Schema v2

```ts
interface ProfileV2 {
  activeProfileId: string;
  profiles: Profile[];          // 1..MAX_PROFILES (4)
  settings: Settings;           // device-global
}

interface Profile {
  id: string;                   // "p1".."p4"
  avatarId: AvatarId;           // cat | dog | pig | frog | duck | bear
  createdAt: string;
  stickers: Record<GameId, StickerData>;
  playTime: PlayTime;
  progress: Record<GameId, GameProgress>;
  activity: DayActivity[];      // today + 6 prior days, pruned on write
}

interface StickerData { earned: boolean; earnedAt: string | null }
interface Settings {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  preferredVoiceURI: string | null;   // null = platform default
  adaptiveDifficulty: boolean;        // true by default
  parentGuideSeen: boolean;           // false by default; device-level first-run guidance flag
}
interface PlayTime {
  limitMinutes: number | null;        // null = unlimited
  usedMinutes: number;
  lastUsedDate: string;               // local "YYYY-MM-DD"
}
interface GameProgress {
  plays: number; wins: number; correct: number; wrong: number;
  lastPlayedAt: string | null; recent: boolean[];
}
interface DayActivity { day: string; plays: number }
```

`GameId` is a 25-member string union in `src/types/index.ts`, and `GAME_IDS` repeats it in hub order. `MAX_PROFILES = 4`, `DEFAULT_AVATAR_ID = "cat"`, `AVATAR_IDS = ["cat","dog","pig","frog","duck","bear"]`. `AppStorage` (`{ stickers, settings }`) survives only as the one-time v1→v2 migration input type — the `Partial<AppStorage>` shape `migrateV1()` consumes — not as a stored format. `Settings.parentGuideSeen` is device-level (shared across child profiles): it defaults and backfills to `false` for legacy/corrupt saves, is set when the first-run parent card is dismissed or Settings is first opened, and is cleared only by Settings → Reset, so guidance reappears after a reset.

Sticker keys are `sticker_<game_id_with_underscores>`; `Profile.avatarId` maps to an existing boot texture through `PROFILE_AVATAR_TEXTURES` in `src/game/profileLogic.ts` (`cat` → `animal_cat`, `dog` → `animal_dog`, `pig` → `animal_pig`, `frog` → `frog_red`, `duck` → `sm_duck`, `bear` → `toy_teddy_bear`). Avatars are textless by design ([`docs/PRD.md#45-profiles`](./PRD.md#45-profiles)).

### 6.3 Facade functions

| Group | Exports |
| --- | --- |
| Read/write state | `ensureV2` (internal), `mutate` (internal) |
| Stickers | `earnSticker`, `hasSticker`, `resetProgress` |
| Settings | `getSettings`, `updateSettings` |
| Profiles | `getProfiles`, `getActiveProfile`, `addProfile`, `deleteProfile`, `switchProfile`, `getAvailableAvatars` |
| Play time | `getPlayTime`, `setPlayTimeLimit`, `recordPlayTime` |
| Progress | `recordGamePlay`, `recordGameResult`, `getProgress` |
| Adaptive | `getAdaptiveBandShift` |

Every mutator goes through `mutate(fn)`: apply a pure transform to the current state, persist when the transform returns non-null, return the new state. `resetProgress()`, `earnSticker()`, `recordGamePlay()` and `recordGameResult()` act on the **active** profile; `settings` is device-global; `setPlayTimeLimit()`/`recordPlayTime()` take an explicit `profileId`.

`getAdaptiveBandShift(gameId)` returns `0` when `settings.adaptiveDifficulty` is off, otherwise `bandShiftFor(getProgress()[gameId].recent)`.

### 6.4 Migration and normalisation

`ensureV2()`:

1. reads the raw v2 string; on a cache hit — a provisional entry never counts as one — returns the memo; while the store refuses reads it serves memory and writes nothing ([§6.6](#66-the-guarded-write-path-and-the-degraded-session));
2. classifies the payload by its `schemaVersion` ([§6.5](#65-schema-versioning)); an **unknown** version is write-protected, so fresh defaults are served from memory and nothing is written;
3. parses and normalises; if that succeeds, caches and returns;
4. otherwise calls `migrateV1(readV1())`, saves the result and returns it.

`migrateV1()` in `src/game/profileLogic.ts` turns a v1 save into one profile `p1` with avatar `cat`, carrying the old stickers over, and fills every other field from defaults. The v1 key is left in place, so a downgrade still finds its data. `normalizeV2()` backfills missing fields on every read: unknown stickers/progress entries default, counters must be non-negative integers, `recent` keeps only booleans and the last `WINDOW_SIZE` entries, `activity` is pruned to seven days.

### 6.5 Schema versioning

Every v2 payload carries a top-level `schemaVersion` field, stamped by the single write path (`saveV2`) from the `SCHEMA_VERSION` constant (currently `1`). The read path classifies the stored payload by that field before anything is normalised or rewritten:

| Stored `schemaVersion` | Classification | What the reader does |
| --- | --- | --- |
| field missing | implicit version 1 | served; stamped on the next write |
| `1` | known | served |
| any other number | unknown | write-protected — in-memory defaults are served, the stored bytes are never touched |
| `"1"`, `null`, any non-number | corrupt | the existing normalise-to-defaults path |

Unparseable JSON takes the same corrupt path it took before version stamping existed.

A payload classified **unknown** — a future version this build cannot read — is write-protected: the raw `localStorage` bytes are never modified or removed, so they survive until a matching app version reads them. The session serves fresh defaults from memory; mutations during such a session apply to the in-memory state only and are discarded on reload. The protection is silent — there is no user-visible signal. The trade-off is deliberate: a rare older-app-reads-newer-data scenario must not destroy data, and losing one session's in-memory mutations is the cheaper failure. The `v2Cache` memo is keyed by the raw string, so it can never overwrite the protected bytes.

Migrations are minimal: a per-version migrate step from the stored version to the current one, with no speculative registry. Version 1's step, `migrateFromVersion1()`, is the identity and stands as the template — each future version adds one step that accepts its stored shape and returns the current one, **and extends the classifier to recognize the older stamped version as a known older version**; a bump that only adds a step would classify every existing stamped payload as unknown and write-protect it, leaving the new step unreachable.

### 6.6 The guarded write path and the degraded session

`saveV2()` is still the single write route. It stamps the payload, offers it to the store, and applies it to the in-memory cache whether or not the store accepts it — and reports which of the two happened, so a caller that must know (an import) can say so:

```ts
function saveV2(v2: ProfileV2): boolean {
  // FR-1: the single write path stamps every payload with the schema version.
  const raw = JSON.stringify({ ...v2, schemaVersion: SCHEMA_VERSION });
  const storage = getStorage();
  if (storage !== null && !readsBlocked) {
    try {
      storage.setItem(V2_KEY, raw);
      persistenceDegraded = false;
      lastKnownRaw = raw;
      v2Cache = { provisional: false, raw, state: v2 };
      return true;
    } catch {
      // A full quota refuses the write; the change still applies below.
    }
  }
  persistenceDegraded = true;
  v2Cache = { provisional: false, raw: storedRaw(), state: v2 };
  return false;
}
```

`getStorage()` is the only route to `localStorage`: it returns `null` when the global is missing or the access itself throws, so a blocked or partitioned store cannot raise a `ReferenceError` or a `SecurityError` just by being looked for. `readStorage()` is the only route to `getItem`, and it reports a refusal as `{ raw: null, failed: true }` — a distinct signal, never folded into "nothing stored", because an unreadable store may hold a real save this build cannot see. A write therefore ends in memory, with the session marked degraded and nothing reaching a scene; and a read that fails leaves the session memory-only, attempting no write at all, because overwriting bytes this build has never seen is not recoverable while losing one session's stickers is.

The flag is a module-scope session flag rather than a stored field. `isPersistenceDegraded()` reports it; any failed read or write raises it; a write the store accepts persists the whole of memory and clears it. That heal is not reachable while reads are blocked, though, because `saveV2` attempts no write then: the session stays memory-only until a read proves the store did not change while it could not be seen — a read returning the raw this session last knew, or an empty store, which has nothing to destroy. A read returning a different raw keeps the session memory-only with the flag raised, so a writer that got there first is never overwritten. The two deliberate memory-only paths — a payload from a future schema version, and a mutator whose transform declines — are not failures and leave the flag alone. The parental Settings panel reads it once, when the panel is built, and states the fact in one quiet line while it is raised; nothing child-facing changes and no row moves.

Three consequences are worth knowing. A refused write keys the cache with the raw string the store still holds (`storedRaw()`: `lastKnownRaw` while reads are blocked, a fresh read otherwise) beside the new state, so the memo keeps serving what the child just earned instead of re-reading stale bytes and taking the sticker back off screen — and it still detects a genuine external write. A boot that could read nothing memoizes a **provisional** placeholder, the defaults `migrateV1(null)` builds, and a provisional entry never satisfies the cache comparison: a read that heals onto an empty store therefore still reaches the migration path and adopts a legacy v1 save instead of shadowing it for the life of the install. When it does, the persisted payload wins over anything the session earned while blind — the session had already told the parent it could not save, and merging two states would need a rule for two versions of the same sticker. And the happy path is unchanged: one `getItem` per read, one `setItem` per accepted write, the same bytes, the same schema stamp.

### 6.7 Backup and restore

The save is also a file a parent can carry to another device. `src/utils/backupFormat.ts` is the whole of it and is pure: no DOM, no storage, no clock it is not handed. It owns four things — the envelope, the checksum, the refusals and the merge plan.

```json
{
  "format": "aby-little-lab-backup",
  "formatVersion": 1,
  "schemaVersion": 1,
  "appVersion": "1.23.0",
  "exportedAt": "2026-11-08T09:14:00.000Z",
  "checksum": "fnv1a64:0b3f5c1d8a92e647",
  "payload": { "activeProfileId": "p1", "profiles": [], "settings": {} }
}
```

Seven fields. `format` and `formatVersion` name the file and let a future version recognise its own; `schemaVersion` is the save schema the payload is written in; `appVersion` and `exportedAt` are provenance for a parent reading the file in a text editor; `payload` is a normalised `ProfileV2` — `exportSave()` hands `ensureV2()`, so a device that still holds a legacy v1 store exports v2.

`checksumOf(JSON.stringify(payload))` is FNV-1a 64-bit over the payload's own text, rendered `fnv1a64:<16 hex>`. It catches **corruption**: a truncated download, a share that arrived mangled, a file a text editor re-saved. It proves nothing about intent — there is no key and no secret, so anyone who edits the payload can recompute it. It is an integrity check against accidents, not a signature, and what it guards is a child's sticker collection, not a credential. That is also why the format carries no encryption: the file holds no more than the device already stores in plain `localStorage`.

Reading refuses in a fixed order, so the sentence a parent reads is the truest one available: unreadable JSON, then `wrong-format` (a different file, or a field missing), then `newer-format`, then `newer-schema` (update the app, then try again), then `checksum-mismatch`. A checksum therefore never vouches for a payload that is not a save: a verified `{}` is refused as `wrong-format` rather than normalising into a default device. Reading ends there. `profile-cap` comes from `planImport` after the parent chooses a mode — the file can be read perfectly and still bring more profiles than this device holds — and `store-unavailable` from `applyImport` before it plans: the store is asked first, because a save that cannot survive the reload that reveals it is worse than a clear refusal. Export is allowed while degraded — it only reads. Each refusal is a full sentence from `REFUSAL_MESSAGES`, painted on the panel's result line; none of them changes the save, and none of them reloads the app.

`planImport(local, incoming, mode)` is the decision, `applyImport(mode, incoming)` the write. **Merge** keeps this device's `settings` and `activeProfileId` and combines each profile whose id is already here **best-of-field**: an earned sticker (the earlier `earnedAt` winning), the higher of each progress counter, the longer `recent` list, the larger play-time figure for the same day with the later day winning outright, the later insight day with the higher counts, and the union of activity days at the higher play count. Profiles whose id the device does not have are appended while the total stays at or under `MAX_PROFILES`; a backup that would push past the cap is refused **whole**, never partly applied. Every rule is a maximum or a union, so merging the same file twice is a no-op the second time. **Replace** overwrites the payload entirely, after the parent confirms. Both land through `mutatePersisted`, the single write path, which also reports whether the store accepted the bytes; a completed import states in numbers what changed — profiles and stickers — and then reloads after a short beat so every scene is built from the new bytes, and a refusal, including a write the store would not keep, does not reload.

**The seam.** `src/utils/backupFile.ts` is the only module under `src/` that touches the browser's file machinery: `downloadBackup()` builds the `Blob`, clicks an anchor and revokes the URL, `pickBackupFile()` returns `{ name, text } | null` from a hidden `<input type="file">`, `backupFilename()` dates the file with the local day, and `reloadApp()` is the one `location.reload()`. `SettingsPanel` is its only caller, and above it `createBackup`, `readBackup` and `planImport` are exercised directly by unit tests; the browser layer only has to prove that the file a download actually produces is the file the picker accepts ([§10.5](#105-the-browser-journey-layer)).

### 6.8 The crash log and the recovery card

A crash is state, and the save now carries it. `Settings.diagnostics` is a `CrashEntry[]` at the same `schemaVersion` 1 as every other field, so nothing migrated and nothing was rewritten: `normalizeDiagnostics` backfills an absent or malformed value to `[]`, a payload written before this existed loads with an empty log, and a payload from a newer build is still write-protected exactly as [§6.5](#65-schema-versioning) describes. The record is **device-level**, not per profile — a crash is the browser's fact rather than a child's achievement — so it survives deleting a profile and resetting progress, and no scene ever shows it to a child. The log is written by `recordCrash` through the total save layer of [§6.6](#66-the-guarded-write-path-and-the-degraded-session): a refused write keeps the entry in memory for the session and raises the same quiet notice every other refused write does, and a recorder that throws cannot turn one crash into two.

Three modules hold the split. `src/utils/diagnostics.ts` is pure — no browser global, no clock read, the moment passed in as `now` — and owns the entry, the coercion, the buffer and the report text; a test reads that file's own source and fails on a browser global or a clock read appearing in it. The track adds **two** modules that name a browser global, and that pair is what FR-11 names. `src/game/errorCapture.ts` attaches `error` and `unhandledrejection` to `window`, once per page load, as soon as the game object exists and before anything else in boot can throw — a failure while the rest of boot is being wired is precisely the failure nothing else can hear ([§3.1](#31-phaser-configuration)). `src/utils/reload.ts` owns the reload capabilities: `reloadOnce()` for the pre-canvas loop guard and `reloadPage()` for the card's button.

An entry is `{ at, kind, message, stack }`. `kind` is `error` or `rejection`, so a parent can tell a thrown failure from a promise nobody awaited; `stack` is the **front** of the stack trimmed to `MAX_STACK_CHARS` (400), and `message` is the **front** of the message trimmed to `MAX_MESSAGE_CHARS` (200) — which keeps the message and the throwing frame and drops the tail of Phaser's call chain. Both trims apply on the way in as well as on write, in `readEntry`, because a stored log can be hand-edited. Rejections are the awkward half: a promise may reject with a bare string, with `undefined`, with a plain object, or with nothing at all, and `toCrashEntry` coerces all four into something a person can read — never `[object Object]` on its own, never a throw of its own, and `Unhandled rejection with no reason` when there is genuinely nothing to read. A rejected object is the one case where the message is generated here, so it is trimmed like every other branch; without that a 100 kB reason would carry the buffer past any ceiling the constants claim. The buffer keeps the newest `MAX_ENTRIES` (20) with the newest last, dropping from the head on append, so a scene that throws every frame cannot consume the quota the guarded save layer exists to survive. With both text fields bounded the ceiling follows from the constants: `MAX_ENTRIES × (MAX_MESSAGE_CHARS + MAX_STACK_CHARS + 200)` is 16,000 bytes, the extra 200 being the room a timestamp, a kind and the JSON keys need, and twenty entries at both maxima measure 13,461.

**Recovery is ordered, and it is why the card exists.** With a scene running, the handler calls `scene.scene.start("Recover")` through the running scene's own plugin: starting a scene *replaces* the running one, which is what stops a scene that throws on every frame from throwing on every frame. Overlaying a card on top would leave the broken scene updating underneath it. The plugin, not `game.scene.start` — Phaser 4's `SceneManager` has no `start` at all, and a call to one is a silent no-op that typechecks against a loose fake, which is exactly how the first version of this shipped and what the browser journey caught. With **no** scene at all — a crash before the canvas ever came up — there is nothing to draw on, so the handler spends one `reloadOnce()`: a session-scoped flag in `sessionStorage`, written *before* the reload is asked for, so a reload that never happens still costs the session its one attempt rather than leaving a call site to try again. A store that throws on access reads as "cannot remember", which must behave as *still allowed one reload*: a genuinely broken first load would otherwise get no retry at all. A second pre-canvas crash logs and does not reload — a page that sits still is better for a child than a page that spins. The whole handler body is inside one `try`: reading the running scene throws if the game was destroyed and `reload()` throws if the location is blocked, and an error handler that throws turns one crash into two.

`RecoverScene` is the only screen a crash produces, and it is eager — Phaser 4 cannot add a scene to the array lazily, so its bytes are part of the shell entry and NFR-4 records them. It is a full-bleed rectangle in the page background, an opaque cover rather than an overlay, with the mascot when `mascot_idle` exists (a crash during preload is exactly the case where it does not, and the card must still draw), one circular arrow drawn from an arc and a chevron, and **no text anywhere**: a four-year-old cannot read, so the card carries the rule in shape instead of words (NFR-7). The only interactive object is a `Zone` over the art — a `Phaser.GameObjects.Zone`, which is invisible by design and is what `dragBoard` already uses for its empty slots — hit-tested as `Phaser.Geom.Circle` centred in its own box at `(72, 72)` with radius 72 over a 64 px disc, so a tap in the corner of its box misses. A zero-alpha Arc would have looked identical and accepted nothing: Phaser does not hit-test a transparent object, which is how the first version drew a button no finger could press. Its `pointerdown` calls `reloadPage()`, deliberately **not** the loop guard: a guard bounds a reload the app decides to perform by itself, and a tap is not automatic. Sharing the guard made the button dead on the tab's second crash, because `sessionStorage` survives a reload — the child stranded on an icon-only screen, which is the failure this card exists to remove. The card is raised once per page load; a crash while it is up is still recorded and still draws no second card.

**The file is the trace a parent can share.** Settings page two's third row writes `diagnostics-<local day>.txt` through the same anchor the backup uses, now that `downloadText` takes the MIME type (`text/plain` here, `application/json` for the envelope). The report is plain text: a header built from the exported environment — app version, export moment, user agent, viewport, profile count, the play-time state in one word (`unlimited`, `available` or `spent`), and whether this session lost its store — then a blank line and the entries **newest first**, because the crash a parent is chasing is almost always the last one. An empty log writes no file at all and the row says `No crashes have been recorded on this device.`, the same constant the report body uses, so the sentence on the panel and the sentence in the file cannot drift. The date is the local day through `todayKey`, for the reason the backup filename is: a Sydney morning before 11am is still yesterday in UTC. One consequence of the import rules is worth stating plainly: a **replace** takes the incoming `settings` wholesale, so restoring a backup written before this track normalises `diagnostics` to `[]` and the device's crash log is gone. That is what "replace" means — a merge keeps this device's settings and its log — and it is named here so nobody discovers it from a support thread.

**What keeps the browser surface enumerated.** `src/__tests__/guard/backupDom.test.ts` scans every production file for `document`, `Blob`, `URL.`, `crypto.`, `FileReader` and `navigator.clipboard`, and this track widened the watched set by three specific names rather than one prefix: `sessionStorage.`, `window.location` and `window.addEventListener`. A guard on bare `window.` would fail nine modules that legitimately use browser feature APIs — `speechSynthesis`, `matchMedia`, `setTimeout` — and would say nothing useful about them; navigation and global listeners are the capabilities that actually escape the app loop, so those are what is watched and the rest of `window.` stays out. Each module allowed to name a watched global is listed with its reason: the backup seam, the five modules that already named `document`, and `utils/reload.ts`, the one module permitted the loop guard. `src/game/errorCapture.ts` needed no allowance at all, because it reaches its target through `deps.target ?? window` and so never writes `window.member` — an allowance for it would fail the "still names its global" check, which is the coupling the guard deliberately does not have. A sixth module naming `document`, any new module naming a watched global, an allowance that stops matching, and a `fetch(` call anywhere in `src/` each fail the suite. Nothing here transmits anything: the log leaves the device only when a parent downloads it, and no package was added to make any of it work.

---

## 7. Game logic modules

### 7.1 The module list

`src/game/` holds the app's logic layer: no DOM, no storage reads (except the play-time session machinery, which listens to `document.visibilitychange` and `window.pagehide`). Most modules are Phaser-free; `dragBoard.ts`, `hubGrid.ts`, `storyOrderArt.ts`, `art/registry.ts` and `art/placeholder.ts` import Phaser types only, and `hub/gridBuilder.ts` imports it at runtime. Every module here is unit-tested directly.

| Module | Responsibility |
| --- | --- |
| `adaptiveLogic.ts` | band window, shift calculation, ladder shifting |
| `addItUpLogic.ts` | Add It Up rounds and answer checking |
| `alphabetLogic.ts` | Find the Letter rounds, `isConfusableWith` |
| `animalTraceLogic.ts` | the eight animal-food pairs, generated trace-path point sets, completion test and the `tryAdvancePath` next-ring advance shared by tracing and tapping |
| `audioIdentity.ts` | the per-game audio identities - pitch offset, waveform, tempo and the correct/incorrect/win contours - and `identityForGameId` ([§8.7](#87-the-per-game-audio-identity)) |
| `bigSmallLogic.ts` | Big & Small pair generation and classification over eleven toy types (six `toy_*` keys from `toys`, five added types reusing `sm_*` keys from `items`) |
| `colorMatchLogic.ts` | colour round generation; `COLOR_TEXTURES` deals a second seeded texture variant for red, blue, yellow and green (orange and purple keep one), with the swatch fill unchanged |
| `coPlayPrompts.ts` | the six co-play games' grown-up prompt pools and the seeded no-repeat rotation dealer (`createCoPlayPromptDealer`); in-memory only, nothing persisted ([§5.11](#511-coplaypromptstrip)) |
| `contentVariants.ts` | the frozen signature-variant id arrays for words, stories, shapes and scenarios, and the pure `pickVariantId(ids, rng)` selector that draws one id per playthrough |
| `countLogic.ts` | How Many? bands and group cards |
| `decodeLogic.ts` | Decode It word/letter mapping |
| `dragBoard.ts` | the shared drag shell: slots (single or multi capacity), pieces, drop validation, wrong-answer behaviour, tap-select/tap-place and tap-to-withdraw ([§9.3](#93-press-drag-and-completion-feedback)) |
| `feelingsFacesLogic.ts` | contrast ladder of faces and prompts; `drawScenarios(rng, variant?)` draws one scenario per emotion from the chosen slide |
| `firstSoundsLogic.ts` | phonics rounds from a 20-word subset of `WORD_POOL` (13 initial letters; distractors exclude sound-confusables b/p and d/t except at the hardest band) |
| `gameRegistry.ts` | the one declaration of the 25 games — `gameId`, `group`, `sceneKey`, `label`, `tileKey`, `stickerKey` and the icon overrides — plus `stickerKeyForGame`; `GameId` coverage is enforced by the type checker |
| `hubGrid.ts` | the Hub grid orchestrator: it holds the group selection and delegates to `hub/gridBuilder` (tiles, the filtered board and page dots), `hub/groupChips` (the chip row), `hub/pageBoard` (paging, page dots and the swipe gesture), `hub/stickerShelf` (earned stickers) and `hub/timeUpDim` (the play-time dim) |
| `hubGroups.ts` | the five learning-domain groups: chip id, word, spoken name, glyph key, and `visibleTileIndexes(selection)` over the registry; `HubGroupId` is declared type-only in `src/types/index.ts` |
| `hubPaging.ts` | page maths for the tile grid, with the tile count defaulting to the registry length |
| `hubTiles.ts` | `GAME_TILES`, derived from `gameRegistry` for the Hub grid |
| `memoryMatchLogic.ts` | pair generation, flip rules, adaptive tier split |
| `moreLessLogic.ts` | comparison round generation |
| `musicalMemoryLogic.ts` | sequence length bands (`startLengthFor`, `winLengthFor`) |
| `numberOrderLogic.ts` | ordering rounds |
| `oddOneOutLogic.ts` | odd-item selection and prompt text |
| `patternBuilderLogic.ts` | pattern sequences and missing-tile answers |
| `playTimeLogic.ts` | daily budgets, day rollover, visible-time session accounting, banked through an injected sink with a ceil and per-stretch post-midnight accrual ([§7.5](#75-play-time-sessions)) |
| `popFreezeLogic.ts` | bubble spawn timing and pop targets |
| `profileLogic.ts` | profile CRUD, avatar map, `migrateV1`, `normalizeV2` |
| `progressLogic.ts` | per-game stats, mastery, accuracy, 7-day activity |
| `masteryTiers.ts` | pure tier derivation from lifetime wins: thresholds `[1, 5, 15]`, `tierOf`, and the session-end `crossedTier` test |
| `repeatMachineLogic.ts` | the Repeat Machine model: four mascot moves, the count-2 → count-3 → count-4 target ladder (2, 2, 3, 3, 4, 4), `buildPlaythrough` with band-shifted targets dealing each round's move in shuffled cycles of four, `programIssue` for a wrong-length or empty program, and `runProgram`/`nextAttempt` for the wrong-count replay and retry |
| `replayVariety.ts` | pure per-visit state and the no-repeat suggestion selector: records games opened this visit, ranks unplayed → least-recently played (`lastPlayedAt`) → registry order, excludes the last played/suggested, and surfaces a forced repeat only when the pool is exhausted |
| `hub/replayCue.ts` | owns the in-memory visit, the textless suggestion ring, selector-driven idle-wiggle targets and the per-profile earned-sticker spotlight cursors |
| `fixItMachineArt.ts` | `FIX_IT_MACHINE_ASSETS` (the sixteen Fix-It Machine drawings) + `preloadFixItMachineArt` (imports Phaser types only) |
| `fixItMachineLogic.ts` | the Fix-It Machine model: `ACTION_FAMILY`, `ROUND_SPECS` (positional grammar only), `buildRound` (grammar-generated job), `buildPlaythrough` (toys dealt seeded, each once), `isWrongCard`, `correctAction`, `applyRepair`, `hintLevelFor` and `isSolved` |
| `robotPathArt.ts` | `ROBOT_PATH_ASSETS` (the six Robot Path drawings) + `preloadRobotPathArt` (imports Phaser types only) |
| `robotPathLogic.ts` | the Robot Path model: `DIRECTIONS`, `MAX_COMMANDS = 8`, `canPlace`, `removeFrom` (prefix only), `runProgram`, `firstDeviation`, `hintFor` and `buildPlaythrough` over a 3×3 board (bands 1, 1, 2, 2, 3, 3; rung 6 runs 6–8 steps past two rocks) |
| `shadowMatchLogic.ts` | shadow/object pairing and win test |
| `shapeSorterLogic.ts` | shape sets, `ShapeType`, matching; `generatePlaythrough(roundCount, shift, rng, variant?)` intersects the slide with the band pool and falls back when it cannot supply three unique shapes per round |
| `storyOrderArt.ts` | 90 story panel SVGs + `preloadStoryOrderArt` (imports Phaser types only) |
| `storyOrderLogic.ts` | `STORY_POOL`, shuffling, whole-strip validation; `buildPlaythrough(rng, shift, variant?)` restricts the mix to the chosen slide and falls back to both full pools when it cannot fill the band's mix |
| `takeAwayLogic.ts` | Take Away rounds and answer checking |
| `voiceLogic.ts` | `availableVoiceOptions`, `resolveVoice` |
| `wordLogic.ts` | word pools and word-round generation; `generateWordPlaythrough(roundCount, shift, rng, variant?)` draws from the chosen word slide while preserving the tier split and unique starting letters |
| `art/` | the twelve lazy art groups and their loader - 153 keys that travel with the game that draws them - plus the placeholder a failed key degrades to ([§3.5](#35-in-chunk-art)) |
| `hub/` | the decomposed Hub grid: tile layout, page board, sticker shelf and the time-up dim |

### 7.2 The round contract

Most game modules expose two things: a playthrough builder and a correctness test.

```ts
buildPlaythrough(shift: BandShift): Round[]     // or generatePlaythrough(count, shift)
isCorrect(round, selectedIndex): boolean
```

The scene builds the playthrough once in `create()` (never per round), then renders index by index. Because the builder is a pure function of `shift`, the same seed of inputs always produces the same ladder for the same profile state — the "adaptive" part is the shift, not randomness.

Games that do not fit the shape expose their own equivalents: `shapeSorterLogic.generatePlaythrough`/`isMatch`, `shadowMatchLogic.generateRound`/`isMatch`/`isWin`, `musicalMemoryLogic`'s sequence length helpers, and `animalTraceLogic`'s path completion test.

Four signature games add one optional final argument to their playthrough builder: `generateWordPlaythrough(roundCount, shift, rng, variant?)`, `buildPlaythrough(rng, shift, variant?)`, `generatePlaythrough(roundCount, shift, rng, variant?)` and `drawScenarios(rng, variant?)`. The caller passes the id returned by `pickVariantId` over the matching frozen array in `src/game/contentVariants.ts` — `WORD_VARIANT_IDS` (`animals-and-food`, `everyday-objects`), `STORY_VARIANT_IDS` (`growing-things`, `everyday-changes`), `SHAPE_VARIANT_IDS` (`curvy`, `angular`) and `SCENARIO_VARIANT_IDS` (`outdoors-and-play`, `home-and-friends`). The selector takes one draw from the injected `Rng`, clamps it into the array and keeps no state, so the same seed picks the same slide. Each of the four scenes draws once in `create()` from the RNG it already owns and forwards the id to the generator; no scene uses `Math.random` for the slide. Omitting the argument keeps the original full-pool path. Two slides are thin and declare their fallback: `growing-things` has only two obvious stories, so a band mix it cannot fill uses the full obvious and subtle pools, and `curvy` has only eight shapes, so a draw that cannot supply three unique shapes within the band pool uses that band's normal pool. The word and scenario slides carry enough items for every shift. Every original invariant holds: tier mix and no repeated starting letter for words, obvious/subtle mix and no repeated stories, three unique shapes per round with no global repeats, and one scenario per emotion with no repeats. Round counts, scoring, completion and adaptive-band behaviour are unchanged.

### 7.3 Adaptive banding

`src/game/adaptiveLogic.ts`:

| Constant | Value | Meaning |
| --- | --- | --- |
| `WINDOW_SIZE` | 10 | taps retained in `GameProgress.recent` |
| `MIN_SAMPLE` | 6 | taps needed before a shift is possible |
| `UP_THRESHOLD` | 0.9 | accuracy ≥ 0.9 shifts up |
| `DOWN_THRESHOLD` | 0.5 | accuracy < 0.5 shifts down |
| `BASE_LADDER` | `[1, 1, 2, 2, 3, 3]` | default six-round band ladder |

`updateRecentWindow(recent, { correct, wrong })` appends correct taps then wrong taps, keeps the last ten and never mutates its input. A session's taps are folded into the window when the session ends: `GameSceneBase` records them on completion, and on shutdown it also records the taps of a session the child abandoned. That flush writes the window only - `recordTaps` in `src/game/progressLogic.ts` leaves the cumulative `correct`, `wrong` and `wins` counters to completed sessions, and the `plays` counter alone is counted elsewhere, when the child starts a game from the Hub - and it zeroes the session counters afterwards, so a reused scene instance cannot report the same taps a second time. `bandShiftFor(recent)` returns `0` below the sample floor, `1` at ≥ 0.9 accuracy, `-1` below 0.5, else `0` (a 5-in-10 window now holds steady, where the old 0.6 cut point shifted it down). Its two trailing cut-point parameters are optional and default to the shipped constants, so a one-argument call is unchanged; they exist so the offline simulation can evaluate alternatives. `shiftLadder(ladder, shift)` clamps every band into 1..3.

**Designed curve (FR-1).** The intended long-run shape is about 70% of profiles staying on their band and about 15% moving down and 15% moving up, each within ±10 percentage points of its target. `src/game/adaptiveCurve.ts` is the pure, offline model behind that claim: `mulberry32(20261124)` draws a latent accuracy from a seeded mixture (struggling 0.35 / typical 0.62 / thriving 0.85 at weights 0.15 / 0.70 / 0.15), turns it into a ten-tap window of Bernoulli answers, and feeds that window to the real `bandShiftFor` with injected cut points. Every input is injectable and no dependency, Phaser, storage or network call is involved. The shipped thresholds are the grid-search result `UP_THRESHOLD = 0.9` and `DOWN_THRESHOLD = 0.5`: over 1,000 profiles they produce about 19% down / 69% steady / 12% up, inside all three tolerance bands. The earlier 0.9 / 0.6 pair put ≈37% of profiles down, outside tolerance, and was rejected. Because the RNG is injected, the same seed reproduces the distribution exactly, and a constant/degenerate RNG still yields finite fractions that sum to 1.

**Parent band readout (FR-5).** The parent-gated Learning Progress row appends a small, static band indicator to each game's existing stats line. It is derived from the *viewed* profile's `progress[gameId].recent` window via `bandShiftFor` — not from `getAdaptiveBandShift()`, which reads the active profile — and reads band 0 when adaptive difficulty is off or the window holds fewer than `MIN_SAMPLE` taps. A 5-in-10 window reads band 0 under the shipped 0.5 cut point (it shifted down under the old 0.6). The indicator is plain text on an existing parent row: no new child-facing copy, save field, tween or game rule. `src/components/settings/progressBand.ts` holds the pure `bandLabel` formatter, extracted to keep `ProgressOverlay.ts` under the 400-line module budget.

**Mastery tiers.** Past the first sticker, each game's lifetime `wins` derive a tier — 0 below one win, then 1 at ≥1, 2 at ≥5 and 3 at ≥15 (`MASTERY_TIER_THRESHOLDS` in `src/game/masteryTiers.ts`) — and nothing tier-shaped is stored, so `SCHEMA_VERSION` stays 1, backups merge exactly as before, and existing profiles read at their tier on launch with no migration and no replay. Tier is a display derivation only: `shelfMasteryTier` in `src/game/hub/stickerShelf.ts` floors an earned sticker to tier 1 and otherwise reads `tierOf(wins)`, tinting the shelf plaque and drawing the `drawTierFrameOnGraphics` gold frame (`MASTERY_TIER_FRAME_COLOR`, padding 2) from tier 2, with four dots beside the frame at tier 3. The celebration half is session-end only: `completeGame` compares the win count before and after `recordGameResult` through `crossedTier` and, when a sticker is already held and the crossing reaches tier 2 or 3, replays `createStickerAnimation` with the tier treatment but without `justEarned`, so the Hub stays calm; a first earn keeps today's reveal, and a non-crossing win is unchanged. `recordResultWithTierCrossing` exposes the same before/after test beside the counter write in `progressLogic.ts`. Derivation on load, restore and reset never routes through `crossedTier`, and the parental reset clears wins with stickers, so tiers reset together. The child sees no tier text; the parent-facing half is `MASTERY_TIER_WORDS` in `insightsSummary.ts`, appended to each per-game stats line from tier 1 ("first win", "5 wins: getting steady", "15 wins: a true master of this game").

A third kind of tap exists for games that ask a child to *find* something rather than answer a question. A **probe** is an exploratory touch: in Fix-It Machine, a tap on a tape card that is not the round's wrong card. Probes live on `GameProgress.probes`, are backfilled to zero for saves written before the field existed, and are recorded through `GameSceneBase.recordProbe()` (or `reactProbe()`, which adds the shared wrong-tap feedback without the wrong tap). A probe increments `probes` and nothing else: not `correct`, not `wrong`, not `wins`, not `plays`, and not the rolling window, so it can neither lower an accuracy figure nor shift a band. The choice follows the rule that separates the two: **pressing Go, choosing a tile, placing a letter or picking a tool is an answer; tapping an object to see what it is, is a look.** Only `FixItMachineScene` records probes today, because every other scene's wrong tap answers a question the scene asked. The Learning Progress row prints a game's looks beside its accuracy (`3 plays · 67% · 3 looks · Today`) and prints nothing when there are none, while the insights summary keeps ranking on answers alone.

Twenty-three games read the shift; every one of them samples `getAdaptiveBandShift(gameId)` exactly once in `create()`, so a playthrough never changes difficulty mid-round. Their taps all reach the window, because the flush is unconditional. Robot Path and Fix-It Machine are the two games with no adaptive dimension: neither samples the shift, and both ladders are fixed.

**Overview band spread.** `src/game/adaptiveSummary.ts` derives the parent-facing Overview note from the viewed profile's progress: `summariseAdaptiveSpread` normalises each record, skips windows shorter than `MIN_SAMPLE`, and classifies the rest with `bandShiftFor`. Only those same 23 adaptive games are assessed; Robot Path and Fix-It Machine are skipped even with a full window because no band reaches them. The four explicit states are adaptive off, no assessed game, all at classic, and a mixed easier/classic/harder spread. The Overview wraps the note to `OVERVIEW_TEXT_WIDTH` so the longest mixed line stays inside the 480px card, while per-game pages retain the static note. This is a present snapshot of existing windows, not band history, and makes no claim about the two-week longitudinal target.

The fifteen band-ladder games receive the shift in six different ways:

- **A shifted band ladder** - `shiftLadder(BASE_LADDER, shift)` - in `addItUpLogic`, `countLogic`, `moreLessLogic`, `takeAwayLogic`, `numberOrderLogic`, `memoryMatchLogic` and `patternBuilderLogic`.
- **One shifted band for the whole playthrough** - `shiftLadder(LETTER_BASE_LADDER, shift)[0]` and `shiftLadder(SOUND_BASE_LADDER, shift)[0]` - in `alphabetLogic`, which widens the letter range, and `firstSoundsLogic`, which widens the word pool and its distractors.
- **A tier split** - `earlyCount = roundCount - 1 - shift` - in `wordLogic` for Find the Word, and `wordCount - 1 - shift` for Build the Word.
- **Its own tier split** - `earlyCount = classicEasy - shift`, with `classicEasy = roundCount / 2` - in `decodeLogic`. Decode It's classic ladder opens with three easy rounds rather than five, so it cannot use the word games' formula.
- **A colour-pool split** - `3 - shift` easy rounds and `3 + shift` hard rounds - in `colorMatchLogic`, which divides its six rounds between the four-colour and the six-colour pool.
- **Its own ladder** - `ladderFor(shift)` - in `oddOneOutLogic`: down serves all six rounds at band 1, and up caps band 3 at three rounds and re-serves the freed round at band 1, because the three-frog pool cannot serve four band-3 rounds. `musicalMemoryLogic` maps the shift onto its starting sequence length instead, with `startLengthFor(shift)` giving one, two or three notes and a win length of five, six or seven.

The other seven games do not use the band ladder; each owns a single difficulty dimension that the shift selects:

- `shapeSorterLogic` selects the playthrough's shape pool with `poolFor(shift)`: twelve ornamental, highly distinct shapes below classic, all 24 at classic, and thirteen confusable geometric families above; `generatePlaythrough(roundCount, shift)` draws all rounds from that one pool.
- `animalTraceLogic` sets the traced path length with `waypointsFor(shift)`: four, six or eight waypoints, which the path drawing, the progress dots and the completion test all consume.
- `popFreezeLogic` sets the sleeping range with `sleepingBoundsFor(shift)`: none or one sleeping bubble below classic, one or two at classic, two or three above, threaded through `selectBubbleType` and `generateInitialBubbles`.
- `shadowMatchLogic` selects which objects a round draws with `generateRound(shift)`: one object per confusable pair below classic, any six of the twelve at classic, and three full confusable pairs above; the six-object round size is unchanged at every shift.
- `bigSmallLogic` sets the size contrast with `scaleFactorsFor(shift)`: 1.6 and 0.68 below classic, 1.5 and 0.7 at classic, 1.35 and 0.8 above.
- `feelingsFacesLogic` sets the contrast ramp with `contrastSplitFor(shift)`: all six rounds distinct below classic, three distinct then three confusable at classic, all six confusable above.
- `storyOrderLogic` sets the story mix with `mixFor(shift)`: five obvious and one subtle below classic, three of each at classic, one obvious and five subtle above.

The pedagogy lives in [`docs/PRD.md#48-adaptive-difficulty`](./PRD.md#48-adaptive-difficulty).

### 7.4 Randomness

Shuffling uses `Math.random` by default. Where a module needs determinism it takes an optional RNG parameter — `storyOrderLogic.buildRound`/`buildPlaythrough` accept an injectable RNG so tests can pin a strip, and the builder guarantees a non-identity permutation even for a degenerate RNG (a reshuffle guard plus a one-step rotation). Other modules are tested by asserting invariants (counts, bands, membership) rather than exact order. The signature content slide is drawn from that same injected RNG through the pure `pickVariantId`, never from `Math.random`, so a seeded test fixes both the slide and the round order it generates.

### 7.5 Play-time sessions

`playTimeLogic.ts` holds at most one session: `startPlaySession(profileId)` banks whatever is already running, then opens a session with a post-midnight accumulator (`sinceMidnightMs`, anchored to the local midnight it is measured from) and a `runningSince` stamp that is `null` when the document starts out hidden. `pausePlaySession` and `resumePlaySession` move `runningSince` and add the stretch just closed to the accumulator, and the module subscribes to `document`'s `visibilitychange` and `window`'s `pagehide` itself, so a hidden tab stops the clock and a page exit banks the session. Both subscriptions are installed only when the host exposes `document.visibilityState` and `window.addEventListener`, and they are removed when the session ends.

A session ends through `endPlaySession()`, and three callers reach it: the Hub's `create()` on return to the Hub, the `pagehide` handler, and `startPlaySession()` when it banks the previous session. Banking goes through an injected sink — `setPlaySessionSink(sink)`, wired by `src/utils/storage.ts` to `recordPlayTime` at module scope — so the logic layer never reads storage and a test can observe banking without touching `localStorage`. `setPlaySessionSink(null)` detaches it.

The minutes banked are `Math.ceil(sinceMidnightMs / 60000)`: a partly played minute counts, and a session with no post-midnight visible time banks nothing. Midnight is handled by accruing each stretch, never by clamping a total: a visible stretch contributes only `max(0, stretchEnd - max(stretchStart, localMidnight(stretchEnd)))`, added when `pausePlaySession` closes it and when `endPlaySession` closes a still-running one, and a stretch charged in a later day than the accumulator was opened in rebases the accumulator to zero first, so a stretch played before midnight is never carried into the new day. A session paused at 23:55, resumed at 00:01 and ended at 00:03 therefore banks 2 minutes — not the 3 the wall clock has run since midnight and not the 7 it was visible in all — and one resumed at 08:00 the next morning banks only its 5 morning minutes however much it played the evening before. The day that just ended is never written, and the new day is charged only what was visible after its midnight. Each bank writes one snapshot — `{limitMinutes, usedMinutes, lastUsedDate}` — rather than a delta.

The accepted limitation is that banking is event-driven: a process killed with no `pagehide` and no visibility change cannot be banked, and the session in flight lives in memory only, so that time is lost. A `pagehide` that reports `persisted` — an exit into the back/forward cache — is the one exit that does not bank, because the browser restores that document in place: the handler returns early, leaving the session, its listeners and its paused state intact so the restored stretch keeps accruing instead of being banked late. If the browser discards that cached document without ever restoring it, the stretch is never banked - the one exit where a fired page-exit event deliberately does not bank. On the scene side, `HubScene` re-runs `refreshPlayTimeState()` on `visibilitychange` (adding the listener in `create()` and detaching it on `shutdown`), so a Hub parked across midnight or across a limit change re-reads the budget without a reload or a timer.

---

## 8. Audio

`src/audio/AudioManager.ts` is a singleton: `AudioManager.getInstance()` lazily constructs it, and `BootScene` calls `init()` once.

### 8.1 AudioManager lifecycle

`init()` creates the `AudioContext`, reads `getSettings()` into `bgmEnabled`/`sfxEnabled`, creates a looping `HTMLAudioElement` for `/audio/bgm.mp3` at `BGM_VOLUME = 0.3`, unsubscribes any previous speech listener before subscribing `onSpeechLifecycle(handleSpeechEvent)`, and installs the visibility watcher. `resume()` resumes a suspended context — it is called from the Hub's first `pointerdown`, because browsers start audio contexts suspended until a gesture.

`destroy()` clears the ramp and watchdog, unsubscribes the speech listener, removes the visibility listener, resets the duck state, pauses BGM, closes the context and drops the element.

### 8.2 Sound effects

`SFX_NAMES = ["pop", "correct", "incorrect", "wake", "win", "sticker"]` and `SfxName` is derived from it. Every effect is synthesized with Web Audio — sine oscillators through a gain node, no audio files:

| Effect | Notes |
| --- | --- |
| `pop` | 800 Hz, 80 ms |
| `correct` | the current game's own correct contour, transposed and timed by its identity ([§8.7](#87-the-per-game-audio-identity)) |
| `incorrect` | the current game's own incorrect contour, forced gently descending |
| `wake` | E4 then A4 |
| `win` | the current game's own win contour, with the tempo clamped to the celebration budget |
| `sticker` | C6 then E6 |
| `playIdleCall` | E5 + G5 at gain 0.12, for the Hub attract cue |
| `playFrogNote` | sine, 0.5 s, gain 0.3 — Musical Memory's frog notes C4 / E4 / G4 |

`pop`, `wake`, `sticker` and the two Hub cues are shared by every game. `correct`, `incorrect` and `win` are the per-game trio: the `AudioManager` resolves the current game's identity and plays that game's own contours, so the same event is a different set of notes from one game to the next ([§8.7](#87-the-per-game-audio-identity)). Each effect is a no-op unless `sfxEnabled` and the context exists. The PRD covers the sound design intent ([`docs/PRD.md#61-sound-effects`](./PRD.md#61-sound-effects)).

### 8.3 Background music, ducking and the watchdog

`BGM_FILE = "/audio/bgm.mp3"`, played through an `HTMLAudioElement` with `loop = true` and `volume = BGM_VOLUME`. Speech is treated as foreground: while narration is in flight the music drops to `BGM_DUCKED_VOLUME = BGM_VOLUME * 0.08` (2.4 % of full scale), ramped over `BGM_RAMP_DURATION = 120` ms in `BGM_RAMP_STEP = 20` ms steps — six steps, which reads as a fade rather than a jump.

Ducking is driven by speech lifecycle events, not by scenes: `speech:start` → `duckBGM()`, `speech:end` / `speech:error` → `restoreBGM()`. `speech.ts` reports only the most recently dispatched utterance, so a superseded utterance cannot restore the music mid-speech. `duckBGM()` is idempotent, so re-entrant narration re-aims at the same floor instead of stacking ramps. `restoreBGM()` clears the watchdog, returns early when not ducked, and ramps back to `BGM_VOLUME`.

`BGM_DUCK_WATCHDOG = 15000` ms guards the case where an engine swallows `onend` — a cancelled utterance, a scene shutdown, a hidden tab. When it fires, `isEngineSpeaking()` decides: still speaking, re-arm; otherwise restore. A music bed parked at 8 % is worse than an early restore.

The ducked level is **never persisted**. The only audio state written to storage is `bgmEnabled` and `sfxEnabled`; `ducked` is runtime-only and `restoreBGM()` is called on every path that could otherwise leave it stuck (toggles, visibility, destroy).

### 8.4 Visibility policy

The manager installs one `visibilitychange` listener when `document.visibilityState` is a string; hosts without it (older WebViews, non-DOM tests) stay inert.

- **Hidden**: remember whether music was actually playing (`resumeBGMWhenVisible`), `window.speechSynthesis.cancel()`, restore the duck (so the element is not left quiet), then pause BGM.
- **Visible again**: resume only when music was playing *and* `bgmEnabled`, then clear the flag. Music that was paused by the user stays paused.

Speech is cancelled rather than resumed: a half-heard sentence resumed minutes later is worse than silence. The next round boundary re-speaks.

### 8.5 Speech

`src/utils/speech.ts` wraps `speechSynthesis`. `isSpeechSupported()` guards every path. `unlockSpeechForUserGesture()` dispatches a silent warm-up utterance once per page session from the first real gesture, because iOS and WebKit keep the synthesis session locked until an utterance is dispatched inside a gesture; the flag stays clear on failure so the next interaction retries.

`speakText()` computes `needsInterrupt` from `speaking || pending`, cancels and calls `resume()` (which un-sticks some engines), then either speaks immediately or — when interrupting — after `INTERRUPT_DEFER_MS = 100`, giving the platform's asynchronous cancel time to complete. `resolveVoice(getVoices(), preferredVoiceURI)` assigns `utterance.voice` when it resolves. Utterances carry a sequence token and only the current token may emit lifecycle events, which is what keeps the duck state honest.

Public wrappers: `speakLetter` (rate 0.9), `speakWord` (0.8), `speakNumber` (0.9, via `NUMBER_WORDS`), `speakSentence` (0.9). All take an `enabled` flag and are silenced by the SFX toggle.

`src/audio/voiceAvailability.ts` derives voice availability from the same synthesis enumeration for parent-facing status: it reads `getVoices()`, treats an unsettled (still-loading) list as pending — never unavailable — and subscribes to `voiceschanged` so a late-arriving voice clears the Hub card notice and the Settings status line live, without a reload. The card notice and Settings line share one copy source (`voiceLineFor` in `ParentGuideCard.ts`); no voice state ever blocks play.

### 8.6 Toggles and persistence

`setBGMEnabled(enabled)` and `setSFXEnabled(enabled)` set the flag and persist it through `updateSettings`. `setBGMEnabled` calls `restoreBGM()` unconditionally, then pauses the element when disabling; `setSFXEnabled` calls it only when disabling, because SFX off means nothing is speaking. Either way the rule is the same: disabling audio mid-narration must not leave the element parked at the ducked level.

### 8.7 The per-game audio identity

`src/game/audioIdentity.ts` gives every game its own voice for the feedback trio. The module is pure data and pure logic — it knows nothing about Web Audio — so the synth consumes the resolved values without a structural rewrite.

| Field | Range | Meaning |
| --- | --- | --- |
| `pitchOffsetSemitones` | −5 to +5 (`MAX_PITCH_OFFSET_SEMITONES = 5`) | transposes every note of the trio |
| `waveform` | `sine`, `triangle`, `square`, `sawtooth` | the oscillator shape |
| `tempo` | `MIN_TEMPO = 0.75` to `MAX_TEMPO = 1.5` | a duration and spacing multiplier, 1 being the original timing |
| `contours` | `correct`, `incorrect`, `win` | the three note sets, as semitone offsets from the cue's anchor note |

`AUDIO_IDENTITIES` is a `Partial<Record<GameId, AudioIdentity>>` with one row for each of the 25 registry games. The `Partial` is deliberate: a registered game missing from the table fails the registry-iteration test rather than silently playing the default voice. `identityForGameId(gameId)` resolves an id to its identity and clamps it; an unregistered id, `null` or `undefined` falls back to `DEFAULT_IDENTITY` (no offset, sine, tempo 1, contours `[0, 4, 7]`, `[0, -7]`, `[0, 4, 7, 12]`), so resolution is total and deterministic.

The table is a literal, but the values follow four formulas over the game's zero-based index in the registry: `waveform = ["sine", "triangle", "square", "sawtooth"][index % 4]`, `pitch = (index % 11) - 5`, `tempo = 1 + ((index % 5) - 2) × 0.125` and the contour set is the one `index % 4` selects. Because the waveform and the contour set are chosen by the same index, four pairings are in use — sine with the first contour set, triangle with the second, square with the third, sawtooth with the fourth — and the pitch (eleven values from −5 to +5) and tempo (five values from 0.75 to 1.25) are what make all 25 identities distinct.

`GameSceneBase.init()` calls `audioManager.setGameContext(entry.gameId)` and the scene's shutdown hook calls `clearGameContext()`, so the `AudioManager.resolveTrioIdentity()` always names the game that is on screen.

Three helpers keep the trio safe:

- `descendingContour(offsets)` clamps every offset to ±`MAX_CONTOUR_OFFSET_SEMITONES = 12` and then floors each note at its predecessor, so an incorrect cue can never rise. A wrong answer settles; it never rebukes.
- `winTempoForBudget(tempo, baseEndSeconds)` clamps the tempo to the window `WIN_MIN_END_SECONDS = 0.3` to `WIN_MAX_END_SECONDS = 0.8`, so the win celebration always lands between a third and four-fifths of a second however fast the game's own tempo is. The tempo bounds alone do not enforce this — at `MAX_TEMPO` the default win cue would end at 0.825 s — so the clamp is applied where the budget is spent.
- `normalizeIdentity(identity)` clamps a stored identity to the same ranges before it is used, so a value that drifts out of range bends instead of breaking playback.

---

## 9. Motion and feedback

### 9.1 Reduced-motion helpers

`src/utils/motion.ts` is three functions: `isReducedMotion()` reads `window.matchMedia("(prefers-reduced-motion: reduce)").matches` with a `typeof` guard, `motionDuration(normal, reduced)` and `motionScale(normal, reduced)` select between the pair. All three are consulted at call time, never cached, so a mid-session OS change is honoured. Under reduced motion the contract is: shorter durations, smaller amplitudes, and no ambient loops — Pop & Freeze's breathing tween is `tween.remove()`d, the mascot's idle loop no-ops, and the commit effect drops its particles. The PRD states the product rule ([`docs/PRD.md#57-reduced-motion`](./PRD.md#57-reduced-motion)).

### 9.2 Scene transitions

`src/utils/sceneTransitions.ts`:

- `transitionToScene(scene, key, data?)` — 300 ms fade out to `0xfaf9f6`, start the target scene, then 180 ms fade in.
- `sceneEntrance(scene)` — 180 ms fade in with a 1.02 → 1 zoom.

Both pass `"Sine"` as an ease-map key rather than `"Sine.out"`. Camera Zoom effects resolve ease strings against their own `EaseMap`, where the dotted name is `undefined` and the tween crashes at runtime. A bare `scene.start` exists only for Boot's initial launch.

### 9.3 Press, drag and completion feedback

| Module | Behaviour |
| --- | --- |
| `pressFeedback.ts` | `attachPressFeedback(obj, { spring })` captures the scale at attach, squishes to `base × 0.95` on pointerdown, restores on pointerup/out/cancel, and springs back over 150 ms `Back.out` when `spring` is set; no-op under reduced motion |
| `dragJuice.ts` | `attachDragLift` lifts to `motionScale(1.1, 1.05)` with a `motionScale(4, 0)`° tilt; `attachDropZoneHighlight` strokes zones at `lineStyle(6, 0x2b6cb0, 0.9)` with a repeating `Sine.inOut` pulse; `snapToSlot` settles over 200 ms `Back.out` |
| `completionEffect.ts` | `createCompletionSplash` is a bounded, self-cleaning burst of 8 gold rays (`0xffd166`) over 420 ms, reduced to 180 ms; `createWinCelebration` draws 10 gold rays plus 10 confetti pieces in `0x68d391`, `0x4fd1c5`, `0xf687b3`, `0xf6ad55`, `0x9f7aea` over 700 ms, reduced to 6 rays and no particles over 300 ms |
| `dragBoard.ts` | the shared drag shell. `new DragBoard({ scene, zoneSize, wrongAnswerBehavior, validationTiming, tapWithdraw, dragDistanceThreshold, bounceDuration, bounceReducedDuration, isLocked, callbacks })` registers slots and pieces up front; `addSlot(x, y, capacity)` takes `"single"` (the default — exactly one piece per slot, the occupancy Number Order and Story Order rely on) or `"multi"`, which accumulates the slot's occupants in drop order, and a piece's `container` field accepts any `BoardDraggable` — the `DragTarget` capability set (transform + drag lifecycle + owning scene) extended with the `pointerdown`/`pointerup`, `drag` and `drop` event overloads the shell wires itself — so both a plain `Phaser.GameObjects.Image` and a `Container` qualify. A piece lifted further than `DEFAULT_DRAG_DISTANCE_THRESHOLD = 10` px counts as a drag rather than a tap, a drop is validated per drop or per round (`"per-drop"` or `"round-full"`), and a wrong answer either bounces the piece home over 300 ms (180 ms reduced) or leaves it in place for a retry (`"bounce-home"` or `"retry-in-place"`). A placed piece can be withdrawn with a tap when `tapWithdraw` is set, and the swap into a slot runs over `SWAP_DURATION = 200` ms, 120 ms under reduced motion. Tap-select/tap-place is always on (no constructor flag): a piece `pointerup` that is neither a drag nor the trailing release of a just-finished drop or swap selects the piece — a second tap on it deselects it, or withdraws it when it already sits in a slot and `tapWithdraw` allows — and a slot `pointerup` while a piece is selected routes through the same drop/validation path a drag uses, so swaps, per-drop versus round-full judging and bounce-home versus retry-in-place behave identically for taps and drags. Tapping a second piece moves the selection to it, tapping empty scene space clears the selection, a `dragstart` clears it (the drag wins), and locking the board or shutting the scene down clears it too, so no stale selection survives into a later round. The trailing `pointerup` of a finished drag is never read as a tap |

Press feedback is always attached **after** the object's primary handler, so a tap's game effect is never delayed by presentation. Every completion effect is Graphics-based; `add.particles` is not used anywhere.

`dragBoard.ts` is the shell all five drag games share: `NumberOrderScene`, `StoryOrderScene`, `ShapeSorterScene`, `ShadowMatchScene` and `BigSmallScene` all route their piece lift, slot registration, drop resolution and wrong-answer movement through it. Shape Sorter, Shadow Match and Big & Small previously hand-rolled their own scaffolding over `dragJuice`; that scaffolding is gone, and the debt is resolved. The juice helpers (`attachDragLift`, `attachDropZoneHighlight`, `snapToSlot`) remain scene-called exactly as before, and each scene keeps its own correct-answer reaction (splash/ray, shadow-stamp pulse, shrink-lid-bump) behind the board's callbacks.

Animal Trace advances through one pure test, `tryAdvancePath` in `animalTraceLogic`: given a point it moves the animal exactly one waypoint when the point lands within `TRACE_TOLERANCE = 60` px of the next ring, and otherwise returns the progress unchanged — never more than one ring per event, and never a wrong answer, which is why the mascot does not nod in this game. The scene feeds that test two ways: the held finger's proximity on `pointerdown`/`pointermove` (the trace), and a `pointerup` whose release stayed within `TAP_MAX_MOVE_PX = 10` px of its press (the tap-next-ring alternative). A path can therefore be walked ring by ring with stationary taps, while a held trace still sweeps through several rings in one gesture; both inputs share the tolerance, the hop animation and the completion test.

`GameSceneBase.reactWrong()` is the wrong-answer path every game shares: it plays the incorrect cue in the game's own voice, records the wrong tap, nods the mascot and, when the scene passes targets, wiggles them with the reduced-motion-aware angle before releasing `onComplete`. It is the no-fail path - nothing is lost, nothing is blocked, and the piece is simply nudged back into place.

### 9.4 Tween values

| Interaction | Normal | Reduced |
| --- | --- | --- |
| Rejection wiggle | 4° / 350 ms × 3 | 2° / 200 ms × 3 |
| Bubble pop shrink | 200 ms | 120 ms |
| Wake wobble | 300 ms, 1.15× | 180 ms, 1.05× |
| Frog bounce | 200 ms, 1.2× | 120 ms, 1.05× |
| Sticker pop | 300 ms, after 400 ms | 180 ms, after 250 ms |
| Progress dot pop | 250 ms, 1.4× | 150 ms, 1.2× |
| Drag lift | 120 ms, 1.1× | 80 ms, 1.05× |
| Snap to slot | 200 ms | 120 ms |
| Hint arc pulse | 400 ms | 240 ms |
| Win celebration | 700 ms, 10 rays | 300 ms, 6 rays |

Per-game reactions kept from the juice pass: Shape Sorter, Shadow Match and Big & Small drag with lift + zone highlight + snap; Big & Small adds a 150 ms shrink, a ±3° × 3 lid wiggle and a 1.05× bump; Shadow Match stamps at 1.1×, flashes white for 150 ms and dims to 0.5 alpha; Animal Trace hops in two 60 ms halves with a ±4° × 3 wiggle and a 1.4× dot pop; Pop & Freeze releases three teal droplets; Musical Memory ripples at 1.6× and drifts ±3 px over 1500 ms. Shape Sorter's silent-bounce rule: the incorrect SFX plays only when a piece is dropped on a zone, not when it is merely picked up.

---

## 10. Testing

### 10.1 Runner and mocks

Vitest on happy-dom, `globals: true`, one include pattern (`src/__tests__/**/*.test.ts`). The runner is the `vmThreads` pool with a 30,000 ms per-test budget, both committed in `vite.config.ts` with the measured reason. The default `forks` pool spawns an OS process per test file, and on a loaded development host those processes blew the 5,000 ms default in untouched files, forcing serialized runs (`--maxWorkers=1`, 460–520 s) and ad-hoc `--testTimeout=30000` retries. Under `vmThreads` the same full suite ran green twice at 59.4 s and 59.9 s on the suite as it stood that day (2026-11-07, before the toolchain guard test existed; today's counts are in the coverage line below). The command-line workarounds are retired: the timeout policy lives in the repository, and no run needs a flag. vmThreads keeps per-file VM isolation, so the module singletons the suite relies on (`AudioManager.getInstance()`, memo caches) stay safe. Per-test exception: the seven heavy sweep tests — "keeps the shifted band ladder and validity across many samples" in `addItUpLogic` and `takeAwayLogic`, "keeps the shifted band ladder across many samples" in `countLogic` and `numberOrderLogic`, "keeps every round valid at every shift" in `firstSoundsLogic`, and "keeps every round valid and uniquely targeted at every shift" in `decodeLogic` and `wordLogic` — carry an explicit `{ timeout: 120_000 }` because their 200-sample × 3-shift property loops exceed the 30 s budget under host load (worst observed 66 s on the gate runs) although they stay under 5 s in isolation (audited 2026-10-26, worst 4.84 s). The global 30 s default is unchanged, and no other test carries a per-test timeout beyond the pre-existing 20 s guards: the five pair-pool guards in `addItUpLogic`, `countLogic` and `takeAwayLogic`, plus the two 20 s sweep guards in `moreLessLogic.test.ts:141-143` and `:159` - sweep guards, not pair-pool guards. From 2026-11-07 the two registry sweeps in `scenes/navigation.test.ts` and `scenes/hubEngagement.test.ts` carry `{ timeout: 60_000 }` as well: each boots every registered game scene (23 since Robot Path) inside one test body, which measures 20-23 s in isolation and 30-31 s under coverage on a loaded host, so the 30 s budget was marginal rather than wrong (track `20261107-trunk-green`, review finding R2). As of the 2026-10-27 dependency-majors pass the suite runs on vitest 5.0.5 over happy-dom 21.0.4. Vitest 5 changed the `clearMocks` default to `clearMocks: true` — mock call history is cleared before every test while implementations are kept — and the project embraces that default with no escape hatch: `vite.config.ts` carries no `clearMocks` key, and the full suite passed its first vitest 5 run with zero test-file changes. happy-dom 21 disables CSS and IFrame loading by default (SSRF prevention); the audit found zero suites needing a re-enable, and the suite runs markedly faster under it (~13–16 s versus ~32–37 s under 18.0.1). Five shared helpers:

| Helper | Purpose |
| --- | --- |
| `phaserMock.ts` | `MockScene`, `createMockGameObject`, the module mock factory, plus self-tests |
| `matchMediaStub.ts` | stateful `matchMedia` keyed on the reduced-motion query, with `setReducedMotion` |
| `sceneFlowHarness.ts` | audio, speech, PWA and storage spies; object and tween helpers for flow tests |
| `gameScenes.ts` | `GAME_SCENES` / `GAME_SCENE_KEYS` table, kept out of the harness so a harness import cannot deadlock the `vi.mock` graph |
| `hitTest.ts`, `pressFeedback.ts` | hit-area and press-feedback assertions shared by component suites |

`typecheck` covers tests too, and the test tree is held to the same rules as source: no `@ts-nocheck`, no `any` casts, no blanket `as`. Making that true required typing the mock factory as `ReturnType<typeof vi.fn<(...args: any[]) => any>>` rather than `ReturnType<typeof vi.fn>`, which instantiates Vitest's generic with a wider constraint.

### 10.2 Suite shape

187 test files, 3,969 tests (verified 2026-12-11). The 7,013-line `navigation.test.ts` was split into focused files: Hub integration in `navigation`, `hubEngagement` and `hubPlayTime`; lifecycle in `sceneLifecycle` and `bootScene`; each game's flows co-located as `<game>Flow.test.ts`; assets, audio, components, game logic, scenes and utils each in their own folder.

Per-scene flow suites drive a scene through a whole playthrough with the mocked Phaser surface, asserting round counts, correct/incorrect handling, progress dots, completion, sticker award and shutdown cleanup. Logic suites assert invariants over the pure modules. Both slides of each signature pair are exercised with seeded RNGs in the game-logic suites and in the matching scene/flow suites, so a test pins the slide instead of leaving it to chance; the thin story and shape fallback paths are asserted there as well. The Watch Me demo is covered by `src/__tests__/components/watchMeDemo.test.ts` (component contract, silent-autoplay gate, glyph and reduced-motion variant — [§5.10](#510-watchmedemo)) and `src/__tests__/scenes/watchMeDemoScenes.test.ts` (the twelve-game coverage guard against `GAME_REGISTRY` — [§4.3](#43-choiceroundscene)).

### 10.3 Coverage gates

Thresholds (lines 95 / functions 88 / branches 85 / statements 90) live in `vite.config.ts` and fail `pnpm test:coverage`. Current coverage (verified 2026-11-27) is statements 97.1 %, branches 91.09 %, functions 96.35 % and lines 98.19 % across 187 files and 3,969 tests; per-run coverage instrumentation varies by a fraction of a point between identical runs.

`src/main.ts` and `src/types/**` are excluded from the coverage denominator — the former is a config object plus two side effects, the latter is type-only. `src/scenes/sceneRegistry.ts` is fully covered (100 % on all four metrics) because its loaders are exercised through injected stubs. The lowest file is `src/game/decodeLogic.ts` at 75 % lines, 74.54 % statements, 83.33 % functions and 59.37 % branches; its uncovered lines 66–80 are the fallback distractor path, which a pool of 60 words never forces.

### 10.4 What unit tests cannot cover

happy-dom supplies no canvas, no audio graph and no screen. The following are device checks, not unit tests:

- real rasterisation of the 321 SVGs (glyph fallback, tier sharpness);
- actual audio mixing, ducking audibility and voice availability;
- orientation lock and PWA install/update on iOS Safari, Android Chrome and desktop;
- the cold-load budget, which is `scripts/validate-boot.js`'s job in CI.

### 10.5 The browser journey layer

`e2e/` is a second layer, not more unit tests. Playwright drives the production build through a managed `vite preview` on an auto-selected loopback port and plays the game with real pointer input. The projects have distinct roles:

| Project | Role | Selection | Profile |
| --- | --- | --- | --- |
| `chromium` | Full journey regression | 41 cases / 24 specs; ignores `e2e/smoke/**` | Bundled Chromium, desktop 1280×720 |
| `webkit` | Safari-engine proxy | 10 cases / 7 specs from the core smoke | Bundled WebKit, desktop 1280×720 |
| `firefox` | Firefox engine coverage | 10 cases / 7 specs from the core smoke | Bundled Firefox, desktop 1280×720 |
| `mobile-chromium` | Phone-shaped Chromium/touch proxy | 10 cases / 7 specs from the core smoke | Bundled Chromium, 844×390, `isMobile: true`, `hasTouch: true` |

The Chromium roster covers boot, all 25 launches (driven as two halves in parallel workers, with a guard that the halves partition the registry), three rounds on each of the seven mechanic families, sticker award, the parental gate, the Learning Progress overview, settings persistence, the daily cap, a backup carried to a second browser, a device whose storage refuses every write, an offline relaunch, the parent Help walk from Settings on both pages, a crash recovered into a working app with its log downloaded as a file, and both drag games completed by taps alone. A read-only bridge installed only under `?e2e=1` is how a canvas-only UI is observed; without the parameter nothing exists and nothing behaves differently.

**Core smoke selection.** The three matrix projects select exactly seven files: `journeys/boot.spec.ts`, `journeys/launch-all.spec.ts`, `journeys/first-sounds.spec.ts`, `journeys/shape-sorter.spec.ts`, `journeys/offline.spec.ts`, `journeys/help.spec.ts` and `smoke/sticker-persistence.spec.ts`. Together they prove boot, the registry partition and all 25 game launch/return checks, three First Sounds speech rounds, three Shape Sorter drag rounds, one earned sticker surviving reload, offline Hub/game relaunch, and the parent Help walk (all eight topics, both close paths and an unchanged save on every engine). The full Chromium project excludes `e2e/smoke/**`; the matrix projects do not select its other journey files. Dated local verification on 2026-11-25 used Playwright 1.65.1 with bundled Chromium 159.0.8154.6, Firefox 159.0 and WebKit 27.2; the first-attempt results and durations are recorded in `conductor/tracks/20261125-browser-matrix/verification/phase-3.md`.

**The tap journeys.** `tap-to-place.spec.ts` proves the always-on tap alternative ([§9.3](#93-press-drag-and-completion-feedback)) in the browser: one full Shape Sorter round completed with stationary taps only (tap the piece, tap its slot — a press and release with no pointer travel, never a drag), and all three Animal Trace pairs walked ring by ring by tapping the next ring the bridge publishes, each tap advancing exactly one waypoint through the same `tryAdvancePath` the held trace uses. The helper mirrors the trace's read-the-tail loop (`tapCurrentPathByRings` in `e2e/fixtures/trace.ts`): read the remaining waypoint tail, tap its head, and assert the tail shrank before tapping again. The held-gesture journeys beside it (`shape-sorter.spec.ts`, `animal-trace.spec.ts`, `story-order.spec.ts`) cover the drag and trace paths unchanged, so both input styles stay proven rather than either one replacing the other.

What this layer observes that the unit layer cannot:

- the wiring between the registry, the lazy scene loaders and the built chunks — a game registered but whose chunk is missing from the precache, or whose scene never registers, fails here and passes every unit test;
- real hit areas on a real canvas: every gesture goes through the canvas bounding box, so the 1024x768 `Scale.FIT` letterboxing is exercised rather than assumed, and a control whose interactive area no longer covers its published centre is invisible to happy-dom;
- persistence across a real reload, the service worker, and a relaunch with the network cut at the browser context;
- only-in-a-frame timing: the entrance tweens that swallow a tap, the parental gate's three-second hold, `NEXT_ROUND_DELAY`.

One journey does something no other does and acts on a file the browser produced. `backup.spec.ts` exports a save through the real download event, then hands `download.path()` — the file that actually landed on disk, never read with `fs` and never rebuilt — to the file chooser in a *second browser context*, so the restore starts from genuinely empty storage. The merge-or-replace card's two buttons are published through the bridge at the points the card draws them, so the tap is the button's own layout rather than a copied coordinate, and an empty `choices` array is how the journey tells an accepted file from a refused one.

**Why it is not in `verify_phase`.** The phase gate is a ~90 s budget every phase subagent runs; this layer builds `dist` and takes minutes. CI therefore runs two Chromium shard jobs and the three-engine `e2e-matrix` in parallel with `quality-gates` — neither e2e job needs the gate, so both start immediately — then aggregates them with the gate in the required `Browser Journeys` rollup. Playwright browsers are cached in the e2e jobs by OS and lockfile hash (the system dependencies still install on every run). A browser failure is reported next to the static and unit results instead of replacing them, and any failed shard or engine makes the rollup red.

**Run a project locally:**

```bash
pnpm test:e2e                    # full Chromium suite
pnpm test:e2e:run                # Chromium roster against an existing dist, no build
pnpm test:e2e:webkit             # WebKit core smoke
pnpm test:e2e:firefox            # Firefox core smoke
pnpm test:e2e:mobile-chromium    # mobile Chromium touch smoke
pnpm test:e2e:matrix             # all three matrix engines
```

Every `test:e2e*` command except `test:e2e:run` builds `dist` first. Managed runs auto-select a free preview port (`E2E_PORT` overrides) and never reuse a foreign server, so concurrent runs in separate worktrees do not collide on a fixed port. To run one Chromium journey, build first and select its file:

```bash
pnpm build
pnpm exec playwright test --project=chromium e2e/journeys/parental-gate.spec.ts
```

`--headed` watches a journey, `--debug` steps it, and `--grep <title>` selects by name. `webServer` in `playwright.config.ts` starts the preview on the resolved port with reuse off in managed mode, so a stale server from another run is never silently tested; it is pinned to `--host 127.0.0.1` because `localhost` resolves to `::1` first on Windows. Local retries are zero for every project, so a flaky first attempt fails instead of being hidden by a retry.

**Engine emulation is not physical-device validation.** WebKit is a Safari-engine proxy, not iOS Safari; mobile Chromium is an 844×390 touch emulation, not Android Chrome, Silk or a Fire tablet. The matrix does not establish a real HTTPS/home-screen install, OS landscape behavior, offline relaunch, audio output, first-tap latency, touch accuracy or hardware performance. Those checks remain manual release gates in the [device checklist](device-testing-checklist.md#current-automated-engine-evidence-policy-2026-11-25). No physical-device pass is claimed by the automated results.

**Phase 4 scope.** This documentation phase adds no dependency, lockfile, asset, runtime, save-schema, game-rule, content or network-behavior change. It records the existing matrix rather than altering the product. The earlier smoke-proven compatibility repairs were limited to silent degradation when `AudioContext` is absent and shared texture ownership; they are historical runtime changes, not new Phase 4 behavior.

**Running it against the image.** `webServer` is optional: with `E2E_BASE_URL` set, the config points `use.baseURL` at that origin and starts nothing of its own, so the full Chromium roster can be driven against the nginx container — the only server that sends the security policy, because `vite preview` sends none. The recipe is in [§11.6](#116-security-headers-and-the-serving-layer); with the variable unset every value is the preview default it was before the branch existed.

**Holds wait for real state; frames are diagnostic.** A press only becomes a hold when the game's own loop advances: the parental gate's three seconds are Phaser timer milliseconds, accumulated from a smoothed per-frame delta, so the same hold costs ~180 frames at 60 fps and about the same frames on a starved runner where it takes far longer in wall clock. The historical measurements are preserved: the gate opened in 3.2 s at 73 fps, 8.2 s at 17.5 fps and 10.9 s at 18.6 fps under CDP CPU throttling of 6x and 20x — 200 to 230 frames every time.

The old 20 s wall-clock deadline shrank exactly when the runner got busy and is how the backup journey failed on CI under three Playwright workers (2026-11-16, runs 43932079796, 43943297292, 43947422301). That incident is why CI runs two workers on its four-vCPU runner (`workers: isCI ? 2 : 3` in `playwright.config.ts`) and splits the roster across two runners with Playwright's own `--shard` partition; the historical halves took 2.5 and 3.7 min in run 43959534246, inside the then-applicable 5 min budget. Those measurements describe the superseded implementations and remain part of the incident record.

The current `holdCanvasUntil` in `e2e/fixtures/canvas.ts` waits until the supplied state predicate says the press has landed. Before the press and on every pass it probes `canvasTicks` — two consecutive `requestAnimationFrame` callbacks inside `FRAME_STALL_MS = 2_000` — so a canvas that stops rendering fails as `the canvas stopped ticking …` instead of pretending a slow runner lost the press. `HOLD_FRAME_BUDGET = 300` and the observed frame/fps count are diagnostics, not a deadline. The only time ceiling is `HOLD_CEILING_MS = 90_000`, a backstop for a pathological runner; reaching it fails with the frame and elapsed-time diagnostics rather than letting the journey time out underneath.

**Retries and strict evidence.** Local retries are zero for every project, so a flaky first attempt fails rather than passing on a second attempt. CI remains configured for two retries with a trace on the first retry. For each `e2e-matrix` engine job, `scripts/playwright-matrix-evidence.js` inspects the JSON report and fails on any retried attempt, retry-only pass, flaky, skipped or unexpected result, runner error, wrong project, missing report, invalid retry configuration, or missing/wrong bundled-version evidence. A green Playwright exit after a retry is therefore still a red matrix job. The Chromium shards retain the normal CI retry configuration; the track-PR CI run must record the complete first-attempt suite and matrix before it is accepted as clean evidence.

**Workers and budget.** The current configuration uses three workers locally and two in CI (`workers: isCI ? 2 : 3`). Locally they share one preview server; in CI each of the two Chromium shards has its own four-vCPU runner and preview, and runs 13 cases with two workers. `fullyParallel: false` makes the file the unit of parallelism: the cases inside a spec run in order in one worker, and every case still gets a fresh browser context, so no journey can see another's storage or service worker. The one exception is `launch-all`'s halves, which opt into `mode: "parallel"` so the roster is not a single serial chain.

The historical budget measurements are preserved. Serially the suite measured 4.9 min against the then-applicable 5 min ceiling, with `launch-all` alone at 2.6 min; two workers put the wall clock at 3.0-3.1 min over ten consecutive runs, because the wall clock shrinks and the work does not. On the 2026-11-16 host the same suite measured 4.6 min on two workers, then 5.0-5.1 min once the roster reached 24 games: at two workers the floor is total work divided by two, and the 24 launches are about 200 s of that work, so halving the launch file alone could not help. With the launches split and a third worker the same suite measured **3.8-4.3 min across two runs**, a minute inside that ceiling. Dated local verification on 2026-11-25 recorded the full Chromium roster at 3.8 min and each matrix smoke at 1.8-2.3 min, all first-attempt with zero retries. CI keeps a 15-minute job timeout; the budget is a ceiling, not a target: a new journey that pushes past it is a decision about the suite's shape, not a number to edit.

**The suite must be seen to fail.** A layer that has never gone red is not evidence. The proof is a surgical mutation — one tile's hit area shrunk to a 1x1 point — which must turn the launch journey red, after which the mutation is reverted and the suite must be green again.

---

## 11. Build, PWA and CI

### 11.1 Vite build

`vite.config.ts` defines `__APP_VERSION__` from `package.json` (the Settings footer's only source of truth) and configures `build.rolldownOptions.output.codeSplitting.groups` with one group for `/[\\/]node_modules[\\/]phaser[\\/]/` named `phaser`. Isolating the engine means the service worker caches it once and app updates download only the shell delta — and `validate-bundle.js` enforces both halves of that.

### 11.2 PWA configuration

```ts
VitePWA({
  registerType: "prompt",
  includeAssets: ["audio/bgm.mp3", "fonts/baloo2-latin.woff2"],
  workbox: { globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"] },
  manifest: {
    name: "Aby's Little Lab", short_name: "Aby Lab", start_url: "./index.html",
    display_override: ["fullscreen", "standalone"], display: "standalone",
    orientation: "landscape",
    background_color: "#FAF9F6", theme_color: "#2B6CB0",
    icons: [192, 512, maskable 512],
  },
})
```

`registerType: "prompt"` means a new service worker waits for the parent to accept the update toast; nothing reloads under a child mid-game. The manifest's `orientation: "landscape"` is the fallback for the runtime lock attempted in `BootScene`. Installation requires HTTPS (or localhost) on a private static host or a tunnel.

### 11.3 Validator scripts

| Script | Checks |
| --- | --- |
| `validate-bundle.js` | exactly one `phaser-*.js` vendor chunk; every `index-*.js` shell entry ≤ `200 * 1024` bytes |
| `validate-pwa.js` | 16 named checks over `dist/sw.js` and `dist/manifest.webmanifest`: files exist, manifest name/orientation/display/`display_override`, `precacheAndRoute` present, **every emitted `dist/assets/*.js` chunk present in the precache manifest** (so a lazily loaded game or art group is offline-capable, or the build fails), BGM precached, no `.ligne` or `ligne_wasm_bg` asset, `NavigationRoute` registered |
| `validate-boot.js` | drives the production build through `playwright-core`: three cold loads, samples Navigation Timing after canvas mount + 5 s settle, fails when the median exceeds 3000 ms |
| `validate-headers.js` | boots the built image (not the config text) on a fixed port — `HEADERS_IMAGE` names the image, `HEADERS_PORT` the port, and a busy port is a failure rather than a reason to pick another — and probes seven route classes: four security headers present on every one, the exact `Cache-Control` per class, and a 404 through the hashed-asset location that still carries the policy (`always`) |
| `validate-docs.js` | asserts the durable invariants between the documents and the code: every `docs/release-notes-v*.md` is linked from the README's Documentation index, every relative link resolves and every anchor matches a heading, the README, the PRD and the TDD describe exactly the games in `GAME_REGISTRY`, and no document points at a Conductor path that does not exist |
| `render-svg-contact-sheets.mjs` | developer tool, not a gate: renders per-category contact sheets from the SVG corpus (categories include `stories`) for art review |

`validate-boot.js` deliberately does not start its own server — spawning one destabilised CDP on Windows — so CI starts `vite preview` as a separate step. Measured medians at introduction were 0.63–1.75 s against a 2036 ms baseline; [`docs/perf-baseline.md`](./perf-baseline.md) keeps the per-run numbers.

`.opencode/agents/` is versioned on purpose: `conductor-phase.md` and `conductor-reviewer.md` define the subagents that the Conductor workflow launches, and `conductor-implement`'s preflight checks that `conductor-phase.md` is present, so untracking the directory would break a fresh clone. It is not scratch, and it carries no ignore rule.

### 11.4 GitHub Actions

`.github/workflows/ci.yml`, `permissions: contents: read`:

| Job | Runs on | Steps |
| --- | --- | --- |
| Quality Gates | `pull_request` (opened, synchronize, reopened) and `push` to `master` or a `v*.*.*` tag | checkout, `Classify the change` via the local `classify-change` composite action (`.github/actions/classify-change`, publishes `tier` as the `changes` step output), `pnpm/action-setup@v6` (reads `packageManager`: 12.16.1), `setup-node@v7` (reads `.node-version`: Node 24, pnpm store cached), `pnpm install --frozen-lockfile`, `node scripts/validate-docs.js`, then — `tier == 'code'` only — `pnpm run check`, `pnpm run typecheck`, `pnpm test:coverage` (the one coverage run; thresholds are enforced here), `pnpm run build`, `node scripts/validate-bundle.js`, `node scripts/validate-module-size.js`, `node scripts/validate-textures.js`, `node scripts/validate-pwa.js`, `vite preview` on port 4173 and `node scripts/validate-boot.js`, then `docker/setup-buildx-action@v3` and `docker buildx build --cache-from type=gha --cache-to type=gha,mode=max --tag aby-little-lab:headers --load .` (layers are reused from the gha cache while the image is still built and loaded locally) and `node scripts/validate-headers.js` (the step fails with `::error::Docker is required…` when the runner has no Docker rather than skipping, so the tier's claim stays true) |
| Browser Journeys (shard `${{ matrix.shard }}` of 2) | same triggers, job `e2e-shard`, no `needs` (starts in parallel with Quality Gates), `timeout-minutes: 15` | checkout, classifier, pnpm and Node from the declaration, then — `tier == 'code'` only — install dependencies, restore the Chromium browser cache (`actions/cache@v4` keyed by OS and lockfile hash; the system dependencies still install on every run), install Chromium on a cache miss, build `dist`, and run `pnpm exec playwright test --project=chromium --shard=<i>/2` (13 cases per shard, two workers); `test-results/` is uploaded on failure |
| Browser Journeys (engine `${{ matrix.engine }}`) | same triggers, job `e2e-matrix`, no `needs` (starts in parallel with Quality Gates), `timeout-minutes: 15`, `fail-fast: false` | checkout, classifier, pnpm and Node from the declaration, then — `tier == 'code'` only — install dependencies, restore the per-browser Playwright cache (`actions/cache@v4` keyed by OS, matrix browser and lockfile hash; the system dependencies still install on every run), install the selected bundled browser on a cache miss, build `dist`, probe exact version/profile, run the selected eight-case smoke with `--reporter=json,line`, enforce `scripts/playwright-matrix-evidence.js`, and upload the JSON report plus `test-results/`; the three entries are `webkit`, `firefox` and `mobile-chromium` |
| Browser Journeys | same triggers, job `e2e`, `needs: [quality-gates, e2e-shard, e2e-matrix]`, `if: always()`, `timeout-minutes: 5` | fails unless Quality Gates, both Chromium shards and all three engine jobs succeeded; a failed, cancelled or unstarted dependency makes the required rollup red |
| Deploy to Coolify | tag pushes only, `needs: quality-gates` | verifies the tag commit is an ancestor of `origin/master`, fails fast when `COOLIFY_DEPLOY_WEBHOOK` or `COOLIFY_TOKEN` is missing, then `curl --fail-with-body --request POST` with a Bearer token |

`paths-ignore` (`conductor/**`, `docs/**`, `README.md`, `**/*.md`) sits on the `push` trigger only: a master push that touches nothing but prose skips the pipeline, while every pull request runs Quality Gates, both Chromium shard entries, all three engine entries and the rollup regardless of what it touches. Each runner job's first step runs the shared `classify-change` composite action (`.github/actions/classify-change`), which classifies the diff against the pull request's base commit and publishes `code` or `doc`; the gates job keeps `validate-docs` ungated because that script is what reads `conductor/*.md`, so skipping it would let a dead track link merge green. The two tiers are `code` (the whole pipeline) and `doc` (install plus `validate-docs` in Quality Gates; checkout, classifier and toolchain setup only in the shard and engine jobs — no browser install, build or journey). The classifier falls back to `code` on an unknown base, an empty diff, a failed fetch or a `git diff` error, and it never exits non-zero.

The matrix evidence policy is deliberately stricter than Playwright's exit code. Each engine job records the exact bundled browser version, Playwright version, viewport/touch profile, duration, expected/unexpected/flaky/skipped counts, attempts and retries in its job summary. `scripts/playwright-matrix-evidence.js` rejects missing or malformed reports, runner errors, wrong projects, missing version evidence, invalid retry configuration, and any retried, flaky, skipped or unexpected result. The JSON report and `test-results/` are uploaded for every engine; the job log retains the evidence summary. The required `Browser Journeys` rollup runs with `if: always()` and fails unless Quality Gates, both shards and all three engines succeeded, so a failed, cancelled or unstarted dependency cannot be hidden by green siblings.

The required check names are load-bearing: branch protection matches `Quality Gates` and `Browser Journeys` as strings. `src/__tests__/guard/toolchain.test.ts` asserts both names, all three pnpm/Node setup occurrences, `node-version-file: .node-version` in each runner job, no `version:`/`node-version:` literal anywhere, the three-entry engine matrix, selected-project execution, JSON reporting, retry policy, timeouts and the rollup dependencies; it also asserts that every `uses:` stays inside the reviewed action set — now including `actions/cache@v4`, `docker/setup-buildx-action@v3` and the local `./.github/actions/classify-change` — and that the three classify call sites stay identical. The webhook moved from GET to POST after Coolify 1.18.0 began answering GET with `405 {"message":"This endpoint has changed to a POST request."}`.

Deploy is tag-gated; master pushes never deploy. The PRD's release path section describes the intent ([`docs/PRD.md#82-deploy-path`](./PRD.md#82-deploy-path)).

One-time setup spans Coolify and the repo settings: an API token with the `deploy` permission (Keys & Tokens → API Tokens), the application's Deploy Webhook URL (Webhooks), the `COOLIFY_DEPLOY_WEBHOOK` and `COOLIFY_TOKEN` repository secrets, and branch protection on `master` with "Require status checks" set to both `Quality Gates` and `Browser Journeys`. The workflow cannot enforce that last setting itself, so without it an ungated pull request can still merge.

### 11.5 Container and host

The `Dockerfile` is two stages: `node:24-alpine` with `corepack prepare pnpm@12.16.1` — the Node major the base image matches `.node-version`, the pnpm version `package.json` declares — then `pnpm install --frozen-lockfile` and `pnpm run build`; then `nginx:1.27-alpine` with `nginx.conf` and `dist/` copied in, port 80 exposed and a `wget --spider` healthcheck. The host is a private VPS running Coolify behind Nginx.

Locally the image builds with `docker build -t aby-little-lab .` and smoke-tests with `docker run --rm -p 8080:80 aby-little-lab`, which serves the app at `http://localhost:8080`. The container speaks plain HTTP on port 80, so production terminates TLS at the hosting provider or reverse proxy in front of it; installability and offline both depend on that.

### 11.6 Security headers and the serving layer

Every response the container emits carries four headers: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and a `Permissions-Policy` denying eleven browser features. They are declared once, in `nginx.security-headers.conf`, which the `Dockerfile` copies to `/etc/nginx/snippets/security-headers.conf` — the path every `include` names, so a forgotten copy breaks the container at startup instead of serving without a policy.

**The inheritance rule is what forced the snippet.** nginx inherits `add_header` from an enclosing block only into a location that declares none of its own. `nginx.conf` declares a `Cache-Control` in five locations — `/sw.js`, `/manifest.webmanifest`, `/index.html`, the hashed-asset regex and the `.mp3` regex — so a policy written once in the `server` block would be missing from exactly those five, which is nearly every request the app makes, while the config still read as correct. Each of the five includes the snippet, and so does the server block, which is what covers `location /` and the SPA fallback: both are resolved by `try_files`' internal redirect into `location = /index.html`, so they serve its `no-cache` and its headers. Every declaration carries `always`, because without it nginx drops `add_header` from 4xx and 5xx responses — including the 404 that a missing asset receives.

`src/__tests__/guard/securityHeaders.test.ts` reads the config text and fails, naming the location, when a location declares an `add_header` without the include, when a header leaves the snippet, when the CSP gains `unsafe-inline`, `unsafe-eval` or `*`, or when the deny set loses a feature. That is the unit half; the runtime half boots a container.

| Directive | Value | Why it is that value |
| --- | --- | --- |
| `default-src` | `'self'` | The floor: nothing loads from anywhere else. |
| `script-src` | `'self'` | The shell chunk, the Phaser vendor chunk and the lazy game chunks are same-origin files, and the service worker's `importScripts('/workbox-*.js')` is same-origin too. No `'unsafe-inline'` or `'unsafe-eval'` because neither is needed: `dist/index.html` holds one module script and nothing inline, and neither bundle contains `eval(`, `new Function(`, `createElement("style")` or `insertRule`. |
| `style-src` | `'self'` | One emitted stylesheet. Phaser assigns through the CSSOM (`element.style.*`), which CSP does not govern, and no bundle creates a `<style>` element. |
| `img-src` | `'self' data: blob:` | Both extra tokens are load-bearing and were measured, not assumed. Every generated artwork is a `data:image/svg+xml;base64,…` URI (`src/game/art/svgDataUri.ts`), so `data:` keeps the hub tiles drawn; Phaser uploads canvas textures through `blob:` object URLs, and under `'self' data:` alone a bare boot logged ten `blob:` refusals and 12 of 16 journeys failed. Neither token is a wildcard. |
| `font-src` | `'self'` | The bundled Baloo 2 WOFF2, nothing else. |
| `media-src` | `'self'` | The background music served from `/audio/`. |
| `connect-src` | `'self'` | Workbox precaches from same-origin URLs under the worker's own policy; the app makes no other network request. |
| `worker-src` | `'self'` | The service worker is classic and registered from `/sw.js`; no `blob:` worker is created. |
| `manifest-src` | `'self'` | `/manifest.webmanifest`. |
| `object-src` | `'none'` | No plugin content exists, so none may load. |
| `base-uri` | `'none'` | Nothing may retarget relative URLs at runtime. |
| `form-action` | `'none'` | The app submits no form to any origin. |
| `frame-ancestors` | `'none'` | The app may not be framed. A `<meta>` tag cannot express this at all, which is part of why the policy lives in nginx. |

No `unsafe-*` token appears anywhere in the policy, and both the guard test and the validator assert their absence rather than trusting the table.

| Header | Value | Why it is that value |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | A `.js` or `.mp3` response may not be sniffed into a different type and executed or rendered as something it is not. |
| `Referrer-Policy` | `no-referrer` | The default leaks the origin on cross-origin navigation. The app has no outbound link today, which is exactly why the value is fixed before one appears. |
| `Permissions-Policy` | `camera`, `microphone`, `geolocation`, `payment`, `usb`, `serial`, `midi`, `display-capture`, `accelerometer`, `gyroscope` and `magnetometer`, each `=()` | Nothing in the app asks for any of them, so a script that did would be refused. `fullscreen` is deliberately unmentioned: a feature named with `=()` is denied outright, and the installed PWA's `display_override` begins with `fullscreen`. |

**The validator.** `scripts/validate-headers.js` boots the image on `HEADERS_PORT` (default 8080), fails fast when that port is busy instead of picking another, polls readiness with a bounded wait and no fixed sleep, and removes the container on every path including failure — from the `finally` and from an `exit` hook, because `fatal` throws rather than calling `process.exit`, which would leave the container holding the port. It probes seven route classes — `/`, `/index.html`, `/sw.js`, `/manifest.webmanifest`, a hashed asset chosen from `dist/assets`, an unknown path through the SPA fallback and a missing hashed asset — asserting the four headers on each, the exact `Cache-Control` that class served before the policy existed, and the `Content-Type` it must keep. The missing asset is the row that proves `always`: its 404 still carries the policy. The image is kept, because the journey run below reuses it.

The content-type assertions exist because `nosniff` makes a wrong type fatal rather than cosmetic: a service worker served as `text/plain` is refused by the browser and the app cannot start offline, while a header-only check stays green. Adding them found one real defect — nginx's `mime.types` has no `webmanifest` entry, so the manifest shipped as `application/octet-stream` — fixed with `default_type application/manifest+json;` in that location rather than a `types { }` block, which would have replaced the inherited type table for everything else it serves.

```bash
docker build -t aby-little-lab:headers .
node scripts/validate-headers.js
```

**The journeys under the policy.** `vite preview` sends no security header, so only the container can prove the app runs under the policy rather than argue it:

```bash
docker build -t aby-little-lab:headers .
docker run --rm -d --name aby-edge-e2e -p 8080:80 aby-little-lab:headers
E2E_BASE_URL=http://127.0.0.1:8080 pnpm test:e2e
docker rm -f aby-edge-e2e
```

`E2E_BASE_URL` makes the suite target that origin and start no server of its own ([§10.5](#105-the-browser-journey-layer)); unset, every value is the preview default it was before. The journeys take about 3.6 min against the container, inside the 5-minute budget.

CI runs the validator in the gates job under the same `tier == 'code'` expression as the other steps, so a documentation-only change skips it: `docker build -t aby-little-lab:headers .` then `node scripts/validate-headers.js`. A runner without Docker fails the step with a `::error::` annotation rather than skipping it, because a skipped check would make the tier's guarantee vacuous.

**Deliberately absent.** HSTS is only meaningful behind Coolify's TLS terminator and pins a mistake; COOP protects cross-origin popups and OAuth flows the app does not have; CORP and COEP exist for cross-origin resources there are none of. Each was considered and omitted, not forgotten.

---

## 12. See also

- [`docs/PRD.md`](./PRD.md) — product definition, curriculum map, per-game rules, cross-game systems, performance targets.
- [`conductor/roadmap.md` §10](../conductor/roadmap.md#10-roadmap) - the roadmap: phases, gates and deliberate non-goals.
- [`conductor/tech-stack.md`](../conductor/tech-stack.md) — dated stack decisions and the history behind them.
- [`conductor/archive/uiux-hardening_20260805/`](../conductor/archive/uiux-hardening_20260805/) — the archived UI/UX hardening track behind the Baloo 2 typography, Hub tile icons and press-feedback pass.
- [`docs/release-checklist.md`](./release-checklist.md) — the manual device pass that complements the CI gates.
