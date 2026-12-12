# Aby's Little Lab

An ad-free, distraction-free developmental game suite for preschoolers aged 3-5. Twenty-five mini-games targeting cognitive, motor, literacy, numeracy, reasoning, social-emotional, and narrative-sequencing milestones, built with Phaser 4 + TypeScript + Vite as an installable PWA.

## Tech Stack

| Component | Technology |
|---|---|
| Game Engine | Phaser 4 |
| Language | TypeScript 7 |
| Build Tool | Vite 8 |
| PWA | vite-plugin-pwa |
| Testing | Vitest + @vitest/coverage-v8 |
| Test DOM | happy-dom |
| Linting/Formatting | Biome |
| Package Manager | pnpm |

## Prerequisites

- Node.js 24+
- pnpm 12.16.1

## Getting Started

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Build for production
pnpm build

# Preview production build
pnpm preview
```

## Testing

```bash
# Run tests in watch mode
pnpm test

# Run tests with coverage report
pnpm test:coverage

# Unified gate: check, typecheck, one coverage run, build and all validators
pnpm verify

# Inner loop: check, typecheck and tests related to changed files (needs a fetched origin/master)
pnpm verify:quick
```

Coverage thresholds are set to 95% lines, 88% functions, 85% branches, and 90% statements in `vite.config.ts`; `pnpm verify` runs that coverage suite once locally and CI Quality Gates run the same `pnpm test:coverage`, so the thresholds fail both — CI and those thresholds are the source of truth, and the counts here are a snapshot. Current state: **3,970 tests across 187 files**, all green (verified 2026-12-11).

Above the unit layer sits the browser journey suite. `pnpm test:e2e` builds `dist` and drives the full Chromium roster: 29 cases across 21 specs, including boot, all 25 launches, the mechanic families, sticker and persistence flows, the parental gate, backup/restore, offline relaunch and storage-failure recovery. It sees real hit areas on a letterboxed canvas, real storage and service-worker behaviour, and frame timing that happy-dom cannot model. Chromium deliberately ignores `e2e/smoke/**`, so smoke-only checks cannot silently enlarge the full suite.

The compatibility matrix keeps that full roster Chromium-only and gives the other engines a focused smoke:

| Project | Role | Selection | Profile |
| --- | --- | --- | --- |
| `chromium` | Full regression suite | 29 cases / 21 specs; ignores `e2e/smoke/**` | Desktop Chromium, 1280×720 |
| `webkit` | Safari-engine proxy | 10 cases / 7 specs | Desktop WebKit, 1280×720 |
| `firefox` | Firefox engine coverage | 10 cases / 7 specs | Desktop Firefox, 1280×720 |
| `mobile-chromium` | Phone-shaped Chromium/touch proxy | 10 cases / 7 specs | 844×390, `isMobile: true`, `hasTouch: true` |

The seven smoke files are `boot`, `launch-all`, `first-sounds`, `shape-sorter`, `offline`, `help` and `sticker-persistence`. Together they prove boot, the registry partition and all 25 launches/returns, three speech rounds, three drag rounds, an earned sticker surviving reload, offline Hub/game relaunch, and the parent Help walk. The 2026-11-27 Help journey passed 8/8 — both Help cases on Chromium, WebKit, Firefox and mobile Chromium — with unchanged save snapshots and zero retries. Dated local verification on 2026-11-25 recorded Playwright 1.65.1 with bundled Chromium 159.0.8154.6, Firefox 159.0 and WebKit 27.2. First-attempt results were Chromium 26/26 (3.8 min), WebKit 8/8 (1.8 min), Firefox 8/8 (2.1 min) and mobile Chromium 8/8 (2.3 min), all with zero retries. The track-PR CI run remains the authoritative release evidence.

Run a project locally with:

```bash
pnpm test:e2e                    # full Chromium suite
pnpm test:e2e:run                # Chromium roster against an existing dist, no build
pnpm test:e2e:webkit             # WebKit core smoke
pnpm test:e2e:firefox            # Firefox core smoke
pnpm test:e2e:mobile-chromium    # mobile Chromium touch smoke
pnpm test:e2e:matrix             # all three matrix engines
```

Every `test:e2e*` command except `test:e2e:run` builds `dist`; managed runs auto-select a free preview port and never reuse a foreign server, so runs in separate worktrees do not collide on a fixed port. Local retries are zero. One Chromium journey can be selected with `pnpm exec playwright test --project=chromium e2e/journeys/<name>.spec.ts`. These runs validate bundled engines and emulated touch, not iOS Safari, Android Chrome, Silk/Fire tablet or physical hardware; the real HTTPS install, landscape, offline, audio and first-tap checks remain the manual release gate in the [device checklist](docs/device-testing-checklist.md). Details and historical measurements: [TDD §10.5](docs/TDD.md#105-the-browser-journey-layer).

Phase 4 adds no dependency, lockfile, asset, runtime, save-schema, game-rule, content or network-behavior change; it documents the existing validation boundary. The earlier smoke-proven compatibility repairs were silent degradation when `AudioContext` is absent and shared texture ownership, not physical-device evidence.

## Code Quality

```bash
# Lint
pnpm lint

# Format
pnpm format

# Check (lint + format)
pnpm check

# Typecheck (tsc --noEmit, covers src/ and src/__tests__/)
pnpm typecheck
```

The project uses Biome with double quotes, 2-space indentation, and 100-character line width. `pnpm typecheck` runs the strict TypeScript compiler over the whole `src` tree, test files included, so mocks and fixtures stay type-safe; CI runs it as its own step before the test suite.

## Project Structure

```
public/
├── audio/                 # BGM served at /audio/bgm.mp3 and precached for offline play
├── fonts/                 # Bundled Baloo 2 variable font (WOFF2, precached)
└── icons/                 # PWA icons
src/
├── main.ts                # Phaser game config & shell scene register (game scenes lazy-loaded)
├── scenes/                # BootScene, PreloadScene, HubScene (shell) + 25 lazy-loaded game scenes on three shared bases (each extends the one after it) — GroupMathScene (Add It Up, Take Away) → ChoiceRoundScene (15 games) → GameSceneBase (8 games extend it directly) + sceneRegistry (dynamic-import loaders)
├── components/            # Shell UI (26 files): Mascot (Professor Hoot, tween-only reactions), RoundNarrator (the single prompt narrator: caption line + shared speaker glyph), SpeakerButton (shared replay control), WatchMeDemo (the textless ghost-hand demonstration and its watch-again glyph), CoPlayPromptStrip (the grown-up's between-rounds prompt line and its tap-to-hear glyph), ParentLock, ChildStickerAlbum (the kid's sticker album), PlayTimeIndicator (budget arc/nudge), PwaToasts (update/offline), PwaToast, ArtLoadingCue (the brief cue shown while a game's lazy art loads), GameLoadCue (the textless retry cue for a game chunk that failed to load — a ring with a circular arrow over the tapped tile); settings/ holds the parental panel decomposed into SettingsPanel (composition) + primitives (rows/buttons/constants) + ProfilesOverlay, ProgressOverlay, ResetModal, VoiceRow, InstallRow, SettingsRows, BackupPanel, progressBand, progressActivity and the read-only HelpButton, helpContent, HelpOverlay
├── audio/                 # AudioManager (BGM/SFX + frog note & gameplay SFX synthesis + the app-wide audio-focus policy: narration duck, hidden-tab pause)
├── game/                  # Pure game logic (74 files = 44 modules + art/ 16 + hub/ 14). gameRegistry declares the 25 games once, from which hub tiles, progress rows, paging counts, group membership and the shell asset table derive; 24 per-game logic modules (shapeSorterLogic, animalTraceLogic, popFreezeLogic, shadowMatchLogic, musicalMemoryLogic, bigSmallLogic, patternBuilderLogic, alphabetLogic, wordLogic, countLogic, firstSoundsLogic, moreLessLogic, oddOneOutLogic, colorMatchLogic, addItUpLogic, takeAwayLogic, memoryMatchLogic, decodeLogic, numberOrderLogic, feelingsFacesLogic, robotPathLogic, storyOrderLogic, fixItMachineLogic, repeatMachineLogic: round generation, sequence memory, command programs and band ladders with ±1 adaptive shifts) plus adaptiveLogic, profileLogic, playTimeLogic, progressLogic, replayVariety (the pure per-visit state and no-repeat suggestion selector), random.ts (the shared Fisher–Yates shuffle + Rng type every logic module and scene draws from), voiceLogic, audioIdentity (the per-game sound identity), coPlayPrompts (the six co-play games' grown-up prompt pools and seeded rotation dealer), dragBoard (the shared ordered-drag shell), storyOrderArt, robotPathArt and fixItMachineArt; art/ holds the 12 lazy art groups (16 files) each game loads in its own chunk; hub/ holds the Hub's modules (gridBuilder, gridLayout, groupChips, groupLayout, hubGridConstants, pageBoard, stickerShelf, replayCue (the in-memory visit, suggestion cue, idle-target picking and sticker-spotlight cursors) and the paging, time-up and shelf concerns) behind the hubGrid orchestrator, with hubGroups (the five learning-domain groups, their chip words and spoken names) alongside hubTiles (derived tile metadata) and hubPaging (page math)
├── types/                 # Shared interfaces (GameId, StickerData, Settings, PlayTime, AppStorage, Profile, ProfileV2)
├── utils/                 # Motion & feedback (motion, sceneTransitions, completionEffect, pressFeedback, dragJuice) + typography (typography.ts) + settings pinch-zoom (viewportZoom.ts) + localStorage CRUD (storage.ts) + letter/word TTS (speech.ts)
├── assets/                # SVG assets bundled into the game (incl. ui/tiles/ tile icons, icon_speaker, icon_hand, sleep_zzz)
├── styles/                # Global CSS (@font-face for Baloo 2)
└── __tests__/             # Unit tests (audio, components, game, scenes, utils) + helpers/ (shared Phaser scene mock, matchMedia stub, press feedback & hit-test doubles)
```

## Mini-Games

Twenty-five mini-games in hub order; each links to its spec in [PRD §3](docs/PRD.md#3-game-specifications).

- [Shape Sorter](docs/PRD.md#31-shape-sorter) — cognitive reasoning and categorisation
- [Animal Trace](docs/PRD.md#32-animal-trace) — fine motor precision and pre-writing
- [Pop & Freeze](docs/PRD.md#33-pop--freeze) — reflexes and inhibitory control
- [Shadow Match](docs/PRD.md#34-shadow-match) — visual discrimination and spatial awareness
- [Musical Memory](docs/PRD.md#35-musical-memory) — working memory and auditory recall
- [Big & Small](docs/PRD.md#36-big--small) — scale and quantitative reasoning
- [Pattern Builder](docs/PRD.md#37-pattern-builder) — sequential pattern recognition
- [Find the Letter](docs/PRD.md#38-find-the-letter) — early literacy, letter recognition
- [Find the Word](docs/PRD.md#39-find-the-word) — early literacy, sight words
- [Build the Word](docs/PRD.md#310-build-the-word) — early literacy, spelling
- [How Many?](docs/PRD.md#311-how-many) — early numeracy, counting and number recognition
- [First Sounds](docs/PRD.md#312-first-sounds) — early literacy, phonemic awareness
- [More or Less](docs/PRD.md#313-more-or-less) — early numeracy, quantity comparison
- [Odd One Out](docs/PRD.md#314-odd-one-out) — visual discrimination and categorisation
- [Color Match](docs/PRD.md#315-color-match) — color recognition
- [Add It Up](docs/PRD.md#316-add-it-up) — early numeracy, early addition
- [Take Away](docs/PRD.md#317-take-away) — early numeracy, early subtraction
- [Memory Match](docs/PRD.md#318-memory-match) — working memory and visual discrimination
- [Decode It](docs/PRD.md#319-decode-it) — early decoding and word recognition
- [Number Order](docs/PRD.md#320-number-order) — numeral sequencing and ordinality
- [Feelings Faces](docs/PRD.md#321-feelings-faces) — social-emotional learning, emotion recognition
- [Story Order](docs/PRD.md#322-story-order) — narrative sequencing and temporal order
- [Robot Path](docs/PRD.md#323-robot-path) — early programming, sequencing absolute steps
- [Fix-It Machine](docs/PRD.md#324-fix-it-machine) — debugging a sequence and repairing it
- [Repeat Machine](docs/PRD.md#325-repeat-machine) — repeating a move exactly N times

## Parental Lock & Touch UX

Settings access and every game's Back button are gated by a **hold-for-3-seconds** parental lock: a continuous press on a 96×96px target, a green ring filling from twelve o'clock, one hold at a time, and release, pointer-out or pointer-cancel leaving no partial state. The same 96px targets cover the replay glyph in all twenty-five games. Behind that hold sit the version footer, Reset Progress, Install, the profile manager and the play-time limits.

The parental **Learning Progress** panel opens on an Overview page rather than a game list: three plain sentences — how many games and days this week with the lifetime completion count, the overall accuracy with the strongest and hardest game, and the current streak with how often the daily cap was reached — above the seven-day activity strip. The per-game pages (plays, accuracy, looks — for a game that records search taps —, last played, mastery stars) sit one page behind, and everything is derived from the save file on the device, so no reading leaves it.

The same panel's second page carries the save itself: a parent taps **Save a backup** to download one dated JSON file, and **Restore from a file** on another device to put it back. A picked file is checked before anything is written and then offered as **Merge** (this device's settings kept, the best of each record combined) or **Replace**; a damaged or foreign file is refused in one sentence and the save on the device is left exactly as it was. Nothing leaves the device unless a parent downloads it, and nothing is uploaded anywhere. Implementation: [TDD §6.7](docs/TDD.md#67-backup-and-restore).

That page's third row, **Save diagnostics**, is the other half of the same promise: it downloads a plain text file, `diagnostics-<date>.txt`, holding the app version, the device and browser, and the last twenty uncaught errors with each message and the top of its stack, newest first. If nothing has crashed it writes no file at all and says so. The app also catches its own crashes now: instead of a dead screen, a child sees a card with the mascot and one arrow, and tapping the arrow starts the app again — the tap is always allowed, because a button that works once per tab is a button that strands a child on the tab's second crash. (The once-per-session limit belongs to the automatic reload a crash *before* the first frame asks for, where no card can be shown and a loop is the only danger.) The log stays on the device; it leaves only as the file a parent chose to download. Implementation: [TDD §6.8](docs/TDD.md#68-the-crash-log-and-the-recovery-card).

A persistent **Help** button sits beside the ✕ in Settings on both pages. It inherits the parental gate (no second hold) and opens read-only guidance in the same 480×760 panel: a 2×4 menu of eight topics — parental lock, profiles and play time, progress and adaptive difficulty, privacy and local data, backup and restore, diagnostics, install and offline, and updates. Each topic has a short intro and at most four bullets with Back, Previous, Next and ✕ controls; Help closes on ✕ or a backdrop tap, and closing Settings closes Help too. The copy is static and bundled offline. It changes nothing: no setting, save, profile, download, upload, audio, network call or external link is reachable from Help, and it makes no hardware-validation, retention or longitudinal-measurement claim. Product rules: [PRD §4.12](docs/PRD.md#412-parent-help).

Product rules: [PRD §5.2](docs/PRD.md#52-touch-targets), [PRD §5.3](docs/PRD.md#53-the-parental-lock). Implementation: [TDD §5.3](docs/TDD.md#53-parentlock), [TDD §5.5](docs/TDD.md#55-settingspanel-and-the-settings-group).

## Accessibility

Aby's Little Lab is a touch-only, sighted, textless, landscape, canvas-based app
for children aged 3–5. It has no keyboard or switch input, no accessibility tree,
and no OS zoom — the viewport disables browser zoom. These are a documented
product stance, not an unfinished feature: the games are built for a pre-reading
child on a tablet held in landscape, and the app is not intended for anyone who
needs non-touch access or text alternatives. The decision record is
[docs/product-intent.md](docs/product-intent.md).

## Motion & Feedback

One motion system drives the app: a 300ms crossfade into a 180ms fade-in on every navigation, the same ten-ray celebration in all twenty-five games with the sticker reveal ~400ms later, a 95% press squish with a `Back.out` settle, and reduced motion that shortens durations, drops particles and disables press feedback while gameplay stays whole. Twelve games also share the textless Watch Me ghost-hand demonstration ([PRD §4.2](docs/PRD.md#42-one-narrator-spoken-rules-and-prompts)): the hand glides to the correct answer, presses and fades — appearing at the target with a gentle pulse under reduced motion — autoplaying only on a silent first round and replaying from a persistent top-right hand glyph. Six games (Feelings Faces, Story Order, How Many, Add It Up, Pattern Builder, Odd One Out) also show the grown-up a short co-play prompt line between rounds in the celebration window ([PRD §4.2](docs/PRD.md#42-one-narrator-spoken-rules-and-prompts)): text with a tap-to-hear speaker glyph that is never auto-spoken, rotating without repeats from a per-visit seeded pool, and clearing as the next round renders so it never blocks play. Narration owns the foreground: music ducks to 8% over a 120ms ramp, a 15s watchdog restores it, and a hidden document pauses music, speech and the play clock.

Product rules: [PRD §5.6](docs/PRD.md#56-motion-and-feedback), [PRD §5.7](docs/PRD.md#57-reduced-motion), [PRD §6.4](docs/PRD.md#64-audio-focus). Implementation: [TDD §8.3](docs/TDD.md#83-background-music-ducking-and-the-watchdog), [TDD §9](docs/TDD.md#9-motion-and-feedback).

## Per-Game Juice

Every game shares one feedback language: a 95% press squish, the correct chime with a progress-dot pop, a ±4° three-repeat wiggle and a Hoot nod for a wrong answer, and the ten-ray celebration with the sticker reveal ~400ms later on a win; the drag games add a lift, a pulsing drop zone and a snap into the slot. Reduced motion shortens every duration and amplitude, drops particles and ambient loops and no-ops press feedback, while gameplay stays whole. Per-game reactions are recorded with each game in [PRD §3](docs/PRD.md#3-game-specifications); the implementation is [TDD §9](docs/TDD.md#9-motion-and-feedback).

## Hub Experience

The Hub is twenty-five storybook tiles, each a 64px icon above a small text label with a sticker shelf beneath, entering in a 40ms stagger and breathing while idle (a gentle 2.5% scale pulse, not a vertical bob); after ~25s without input two tiles wiggle to a two-note chime that repeats every ~10s. The top-left tile opens the child's sticker album — earned stickers in colour with tier stars, the rest silhouettes, and tapping an earned sticker launches its game — while the play-time arc, hourglass nudge and moon badge follow the active profile's limit.

Each new visit gives Professor Hoot a textless suggestion — a gentle ring pointing at one game — and spotlights one already-earned sticker on the shelf; the suggestion and the two idle-wiggling tiles avoid the games just played or suggested and reset when the child switches profile, while the spotlight advances one earned sticker per visit in registry order with wrap-around — re-derived per profile, with its cursor resuming for that profile — and falls back to one empty slot when none are earned.

Six chips in the top band — All, Letters, Numbers, Thinking, Play and Stories — filter that board: a chip tap redraws it as that group's own games at 176×196 (three columns, every row centred), tapping All restores the 25-tile board byte-for-byte, and each tap also speaks the group's name. Choosing a group is a layout filter and nothing else: every game keeps its registry entry, sticker and place on the All board, the selection resets to All on the next visit and is never stored, so a child always lands on the familiar grid and reaches any game in at most two taps — the chip, then the game.

Product rules: [PRD §1.5](docs/PRD.md#15-session-flow), [PRD §4.4](docs/PRD.md#44-stickers), [PRD §4.6](docs/PRD.md#46-play-time-limits), [PRD §5.6](docs/PRD.md#56-motion-and-feedback). Implementation: [TDD §5.6](docs/TDD.md#56-childstickeralbum-and-playtimeindicator), [TDD §7.1](docs/TDD.md#71-the-module-list).

## Professor Hoot Mascot

Professor Hoot is an owl in a lab coat drawn from two static SVG poses (`mascot_idle.svg`, `mascot_celebrate.svg`) and moved only by tweens. He waves on the Hub, cheers correct answers in every game, nods at a wrong one (never in Animal Trace, which has no wrong answer), joins the win, and is destroyed with the scene; reduced motion leaves him still.

Product rules: [PRD §4.3](docs/PRD.md#43-the-mascot). Implementation: [TDD §5.2](docs/TDD.md#52-mascot).

## UI & Typography (2026-08-06)

One bundled face, Baloo 2, replaces Phaser's Courier everywhere: precached with the shell, declared in `src/styles/style.css`, and applied through `textStyle()` from `src/utils/typography.ts`. Find the Letter draws its target and cards from the `letter_*` SVGs at 256/128px, Pop & Freeze uses the `sleep_zzz` glyph, the loading screen carries the brand lockup, and the win sticker lands ~400ms after the celebration.

Product rules: [PRD §5.1](docs/PRD.md#51-visual-language), [PRD §3.8](docs/PRD.md#38-find-the-letter). Implementation: [TDD §5.8](docs/TDD.md#58-typography-and-fonts), [TDD §3.2](docs/TDD.md#32-bootscene).

## PWA Release Readiness

`pnpm run build` writes `dist/manifest.webmanifest` and the service worker that precaches the shell, every game chunk, the icons, the font and `/audio/bgm.mp3`, so the installed app launches and plays offline after one online load. `node scripts/validate-pwa.js` fails the build when a game chunk is missing from that precache. Installation and offline both need HTTPS, or localhost for a same-device smoke test.

Product rules: [PRD §1.4](docs/PRD.md#14-platforms-install-and-offline), [PRD §4.10](docs/PRD.md#410-install-and-update). Implementation: [TDD §11.2](docs/TDD.md#112-pwa-configuration), [TDD §11.3](docs/TDD.md#113-validator-scripts).

## Bundle Code Splitting (2026-08-02)

Only Boot, Preload and Hub load at startup; the other twenty-five scenes arrive through `ensureSceneLoaded()` on a tile tap, ahead of the crossfade, and each game's art rides its own chunk. Build output (shell and chunk figures re-measured 2026-11-27): a 190.97 kB `index-BXMw_AwN.js` shell entry as Vite prints it (48.43 kB gzip; 186.5 kB via `validate-bundle`) against the 200 kB gate and 54 JavaScript chunks from 496 modules, including the `parent-help-CO1457oM.js` Help chunk (19.38 kB / 7.35 kB gzip); the service worker precaches 66 entries (1890.52 KiB). Cold boot was 419.5 ms on 2026-10-20 against the 3 s gate; the 2026-10-22 re-measurement returned medians of 1392 / 1132 / 1115 ms, and this track's boot smoke check the same day returned a 1.25 s median — every run inside the gate, on a host roughly 3× slower than the 2026-10-20 one. Cold first tap: the 82 ms recorded on 2026-10-20 is the increment the lazy-art change added over a built pre-track baseline (`f377bf8`) — the quantity the 400 ms budget was set against, and met on that basis — not an absolute cost. The absolute cold-first-tap measurement on 2026-10-22 put the median across five games at 351–392 ms and the worst game at 462–640 ms on this host, so the 400 ms budget is not demonstrated by that measurement; [`docs/perf-baseline.md`](docs/perf-baseline.md) keeps the per-run numbers.

Product rules: [PRD §4.1](docs/PRD.md#41-shared-scene-bases-and-lazy-loading), [PRD §7](docs/PRD.md#7-performance-and-asset-budget). Implementation, measurements and art ownership: [TDD §3.5](docs/TDD.md#35-in-chunk-art), [TDD §3.6](docs/TDD.md#36-what-the-budget-costs).

The error-capture track cost the shell **168.3 kB → 172.7 kB** as `node scripts/validate-bundle.js` reports it (176.80 kB as Vite prints the same chunk), still well inside the 200 kB gate and 45.23 kB gzipped. Most of the 4.4 kB is the recovery card: `RecoverScene` is registered eagerly because Phaser 4 cannot add a scene to the array lazily, and the one scene you cannot afford to load on demand is the one that runs when loading is what broke.

## Docker Deployment

The image builds the Vite app in a `node:24-alpine` stage with the pnpm version `package.json` declares, and serves `dist/` from `nginx:1.27-alpine`:

```bash
docker build -t aby-little-lab .
docker run --rm -p 8080:80 aby-little-lab
```

Then open `http://localhost:8080`; production terminates TLS in front of the container. See [TDD §11.5](docs/TDD.md#115-container-and-host).

Every response it serves also carries four security headers: a strict `Content-Security-Policy` with no `unsafe-inline` and no `unsafe-eval`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a `Permissions-Policy` denying camera, microphone, location and eight other features the app never asks for. They are declared once in `nginx.security-headers.conf` and included by every location that sets its own `Cache-Control`, because nginx otherwise drops inherited `add_header` there. Two proofs: `node scripts/validate-headers.js` asserts all four on every route class against the built image, and `E2E_BASE_URL=http://127.0.0.1:8080 pnpm test:e2e` plays the journeys against that image — `vite preview` sends no headers, so only the container can prove the app runs under the policy. Details: [TDD §11.6](docs/TDD.md#116-security-headers-and-the-serving-layer).

## CI/CD

`.github/workflows/ci.yml` runs `Quality Gates` on every pull request and on `master`/tag pushes: check, typecheck, `pnpm test:coverage`, build, then `validate-bundle`, `validate-module-size`, `validate-textures`, `validate-pwa`, `validate-docs`, `validate-boot` against a preview server, and `validate-headers` against the image built from the `Dockerfile` with Buildx's gha layer cache. For code changes, two `Browser Journeys` shard jobs and the three-engine `e2e-matrix` (WebKit, Firefox and mobile Chromium) start in parallel with Quality Gates instead of waiting for it — none of the e2e jobs needs Quality Gates — while the required `Browser Journeys` rollup still needs the gate and every e2e entry. The shard jobs run the full Chromium roster as 13 cases per shard on separate four-vCPU runners with two workers each, and Playwright browsers are cached in the e2e jobs by OS and lockfile hash (system dependencies still install on every run). Each matrix job probes the exact bundled browser version and viewport/touch profile, runs only its eight-case smoke, and publishes first-attempt counts, retries and duration. `scripts/playwright-matrix-evidence.js` then rejects any retried, flaky, skipped, unexpected or wrong-project result, or missing/wrong version evidence; a green Playwright exit after a retry is still a red matrix job. JSON reports and failure artifacts are uploaded, and the track-PR CI run remains authoritative.

The required `Browser Journeys` rollup runs with `if: always()` and needs Quality Gates, both Chromium shards and the complete engine matrix. It fails if any dependency failed, was cancelled or did not start, so one red engine cannot hide behind green siblings. Every runner job runs the shared `classify-change` composite action (`.github/actions/classify-change`) to classify the PR against its base commit: a diff outside `conductor/`, `docs/`, `README.md` and `**/*.md` publishes `code`; anything else publishes `doc`. Documentation-only PRs still report all required checks, but install no browser, build no artifact and run no journey — Quality Gates still installs dependencies and runs `validate-docs`. The classifier falls back to `code` whenever it cannot tell, because a wasted run costs minutes while a merge waved through is not recoverable. Runner versions come from `packageManager` and `.node-version`, guarded by `src/__tests__/guard/toolchain.test.ts`. Deploy remains tag-gated: `Deploy to Coolify` runs only for a `v*.*.*` tag whose commit is on `master`.

One-time setup: a Coolify API token with the `deploy` permission, the app's Deploy Webhook URL, the `COOLIFY_DEPLOY_WEBHOOK` and `COOLIFY_TOKEN` secrets, and branch protection requiring both `Quality Gates` and `Browser Journeys`. Intent: [PRD §8.2](docs/PRD.md#82-deploy-path); implementation and setup steps: [TDD §11.4](docs/TDD.md#114-github-actions), [TDD §11.5](docs/TDD.md#115-container-and-host).

## Releases

| Version | Date | Highlights | Tag |
|---|---|---|---|
| **v1.29.0** | 2026-12-12 | Sixteen PRs since v1.28.0: #113 finalized the v1.28.0 ship record (documentation only), #114 a parent sticker album in Progress, #116 one gentle suggestion in Learning Progress, #115 first-run guidance for grown-ups, #117 tap-to-place input for drag and trace games, #118 a parallel-safe test workflow (developer-only), #119 tiered mastery goals beyond the first sticker, #120 fresh question pools generated at play time, #121 Today's picks on the Hub, #122 procedural round two for the programming games and fuller pools, #123 parent Help counts derived from the game registry, #124 a watch-me demonstration for silent or first-round play, #125 co-play prompts for grown-up and child, #126 a sticker album children can open themselves, #127 a Thinking hub board overlap fix, and #128 hub card tap-through, album contrast and blank Go button fixes. DRAFT — candidate gate PASS; CI, tag, deploy and live verification pending; physical-device smoke remains `SKIPPED — accepted gap`. [Release notes](docs/release-notes-v1.29.0.md) | `v1.29.0` (pending) |
| **v1.28.0** | 2026-11-30 | Three PRs since v1.27.0: #109 Repeat Machine (a loop-authoring 25th game in the Thinking group), #110 a wide hub grid/tap fix so the 25th tile stays visible and tappable, and #111 a per-profile narration pace control in Settings. FINAL — tag CI, Coolify deploy and live build verified; physical-device smoke remains `SKIPPED — accepted gap`. [Release notes](docs/release-notes-v1.28.0.md) | `v1.28.0` |
| **v1.27.0** | 2026-11-27 | Four PRs since v1.26.1: #104 signature content variants reach Word Match, Story Order, Shape Sorter and Feelings Faces playthroughs with full-pool fallbacks, and #105 the Progress Overview shows the current adaptive-band spread (a snapshot, not longitudinal movement). Also two internal, unexecuted documentation PRs: #102 retention validation protocol and #103 blank retention pilot pack. Tag, deploy and live build verified; physical-device smoke remains an accepted gap. [Release notes](docs/release-notes-v1.27.0.md) | `v1.27.0` |
| **v1.26.1** | 2026-11-26 | One PR since v1.26.0: #100 browser compatibility matrix - WebKit, Firefox and mobile Chromium/touch smoke on each code PR, a blocking `Browser Journeys` rollup so one red engine cannot hide behind green siblings, and a strict evidence helper that rejects retried, flaky, skipped, unexpected or wrong-project reports; plus three smoke-proven portability fixes (guarded `AudioContext` for WebKit, shared texture reservation/release for Firefox, and a state-based long-hold wait for high-refresh devices). Emulated CI engines, not physical-device coverage. [Release notes](docs/release-notes-v1.26.1.md) | `v1.26.1` |
| **v1.26.0** | 2026-11-25 | Five PRs since v1.25.0: #94 replay novelty (textless Hub suggestions, idle wiggles and a per-visit earned-sticker spotlight), #95 adaptive-difficulty retuning with a parent band readout, #96 November dependency maintenance, #97 Find the Word cold first-tap fix, and #98 headed first-tap p95 evidence with a per-release refresh procedure. [Release notes](docs/release-notes-v1.26.0.md) | `v1.26.0` |
| **v1.25.0** | 2026-11-23 | One feature track merged since v1.24.0: Content Depth doubles the core learning pools (60 words, 30 stories / 90 panels, 48 scenarios, 24 shapes + cut-outs, two variants each, no repeats per play) with a texture budget guard, plus the strict 400-line module-size guard and a single verbatim changelog. [Release notes](docs/release-notes-v1.25.0.md) | `v1.25.0` |
| **v1.24.0** | 2026-11-21 | Fourteen tracks merged since v1.23.0: two new games - Robot Path (23rd) and Fix-It Machine (24th, looks-not-scores debugging) - plus a parent Overview, backup/restore, crash cards, Hub Game Groups, a strict CSP, a hardened save layer and test suite, pinned toolchain, and the product-intent/legal decisions with CC0 BGM and MIT license. [Release notes](docs/release-notes-v1.24.0.md) | `v1.24.0` |
| **v1.23.0** | 2026-10-27 | One track merged since v1.22.0: the content expansion - ten new early words (MAP/FOX/CUP/BOX/BED/KITE/SOCK/BOOT/RING/PLUS), four new three-panel stories (snowman, block tower, caterpillar, tadpole) and eight new feelings moments, all riding unchanged mechanics. [Release notes](docs/release-notes-v1.23.0.md) | `v1.23.0` |
| **v1.22.0** | 2026-10-27 | Seven tracks merged since v1.21.7: Hub idle game-chunk prewarm plus cold-tap art preload (taps stay instant warm or cold), one shared shuffle and seeded RNG seam across all 22 scenes and game-logic helpers, docs truth pass with a count-drift guard, property-test deflake timeouts, and the dependency majors. [Release notes](docs/release-notes-v1.22.0.md) | `v1.22.0` |
| **v1.21.0** | 2026-10-23 | Eight tracks merged since v1.20.0: per-game lazy art (a shell diet that roughly halves the boot), one registry for all 22 games, a shared drag board, the decomposed Hub grid, a sound identity per game, the session-lifecycle fixes and two documentation passes. [Release notes](docs/release-notes-v1.21.0.md) | `v1.21.0` |
| **v1.20.0** | 2026-10-20 | Game 22 - Story Order (3-panel story sequencing, 8-story pool, retry in place, ordinal pips) + game art moved into the game's own chunk so the boot shell stayed inside its 200 kB gate | `v1.20.0` |
| **v1.19.0** | 2026-10-20 | Game 21 - Feelings Faces (social-emotional learning, 16-scenario pool, contrast ladder, heart sticker) + shared choice-round shell for 13 games, one narrator for every prompt, BGM ducking under narration, backgrounded play clock paused | `v1.19.0` |
| **v1.18.0** | 2026-10-16 | Adaptive Difficulty complete across 15 games + docs aligned with the 20-game suite | `v1.18.0` |
| **v1.17.0** | 2026-10-16 | Adaptive difficulty for the final nine games (literacy/memory batch + remaining three) | `v1.17.0` |
| **v1.16.0** | 2026-08-27 | UI/UX Cohesion (shared press feedback, speaker states, Settings/Learning Progress affordances, Hub hierarchy + active-profile rings) + Ligne Offline-First Hoot (engine precached - animated Hoot on first offline visit) | `v1.16.0` |
| **v1.15.0** | 2026-08-24 | A redesigned Professor Hoot (warmer owl silhouette, amber eyes, spectacles, lab coat) and seven character animations from the Ligne runtime, with the lightweight mascot kept as a fallback | `v1.15.0` |
| **v1.14.2** | 2026-08-22 | Hub tiles no longer go dead after completing a game (a stale navigation lock), plus Game 18 - Memory Match and consistent Baloo 2 letter and numeral artwork | `v1.14.2` |
| **v1.14.1** | 2026-08-10 | Learning Progress row-collision fix - the parent report's rows are pitched 56px apart and pages show 6 rows, so no stats line runs into the next game name | `v1.14.1` |
| **v1.14.0** | 2026-08-10 | Game 17 - Take Away (early subtraction: two prompt cards, four answer cards, easy-first from minuends of 4 up to 10) | `v1.14.0` |
| **v1.13.0** | 2026-08-09 | Games 15 & 16 - Color Match and Add It Up (the suite reaches 16), the parent's Learning Progress report, and the Phaser engine split into its own cached vendor chunk | `v1.13.0` |
| **v1.12.0** | 2026-08-08 | A Voice row in Settings - parents pick the device voice that speaks the learning prompts and hear a sample before choosing | `v1.12.0` |
| **v1.11.0** | 2026-08-08 | Game 14 - Odd One Out (a 2x2 grid with three alike and one different, easy-first from cross-category pairs to near-identical frogs) | `v1.11.0` |
| **v1.10.0** | 2026-08-08 | Game 13 - More or Less (a big up-or-down arrow and two groups to compare, three "more" rounds and three "less" rounds per play) | `v1.10.0` |
| **v1.8.0** | 2026-08-08 | Game 12 - First Sounds (Professor Hoot speaks a word, the child taps the letter it starts with) - the 12-game suite | `v1.8.0` |
| **v1.7.0** | 2026-08-07 | Animal Trace's next waypoint rings and visited dots light up, fairer Musical Memory and word-game ordering, and six replay and session bug fixes | `v1.7.0` |
| **v1.6.0** | 2026-08-06 | Shape Sorter grows to 3 rounds of 18 shapes, and all 142 game visuals are redrawn in the Storybook Flat style | `v1.6.0` |
| **v1.5.0** | 2026-08-05 | Game 11 - How Many? (early numeracy: a spoken numeral and the matching group of objects) + per-profile daily play-time limits | `v1.5.0` |
| **v1.4.0** | 2026-08-04 | Multi-Kid Profiles — up to 4 kid profiles with own sticker collections, 6 textless animal avatars, parental-gated profile management, automatic v1 migration | `v1.4.0` |
| **v1.3.0** | 2026-08-04 | First Words word pool expansion (9→18 words, no shared first letters) + replay reliability fix | `v1.3.0` |
| **v1.2.1** | 2026-08-03 | Build the Word slot letter size fix; deployed via the automated pipeline (CI run `30800890115`, Quality Gates + Coolify) | `v1.2.1` |
| **v1.2.0** | 2026-08-03 | Games 9 & 10 — Find the Word + Build the Word (first words literacy); 5×2 hub grid; deployed via the automated pipeline (CI run `30797682029`, Quality Gates + Coolify) | `v1.2.0` |
| **v1.1.0** | 2026-08-02 | Game 8 — Find the Letter (letter recognition + TTS); deployed via the automated pipeline (CI run `30745388316`, Quality Gates + Coolify) | `v1.1.0` |
| **v1.0.0** | 2026-08-02 | Full 8-game suite, PWA install/update UX, parental settings, motion & juice, mascot | `v1.0.0` |

Release mechanics: bump `package.json` → tag `vX.Y.Z` → push to `master` (CI gates → Coolify deploy) → verify the live entry hash matches the local build. Full process and records in [release-checklist.md](docs/release-checklist.md).

## Documentation

- [PRD.md](docs/PRD.md) - Product Requirements Document
- [TDD.md](docs/TDD.md) - Technical Design Document
- [product-intent.md](docs/product-intent.md) - The recorded decisions on audience, accessibility, language and legal posture
- [audio-attribution.md](docs/audio-attribution.md) - Shipped audio inventory and the BGM rights resolution
- [third-party-notices.md](docs/third-party-notices.md) - Licenses of the bundled libraries, font and assets
- [child-privacy.md](docs/child-privacy.md) - What data the app handles and how it stays on the device
- [store-privacy-labels.md](docs/store-privacy-labels.md) - Prepared store privacy labels, not a submission
- [retention-validation.md](docs/retention-validation.md) - Consented protocol, local proxy definition and privacy rules for confirming the retention proxy; recruitment not executed
- [retention-pilot-pack.md](docs/retention-pilot-pack.md) - Blank, not-yet-run recruitment note, consent form, evidence layout, checklist and proxy worksheet derived from the protocol
- [device-testing-checklist.md](docs/device-testing-checklist.md) - HTTPS device and offline validation checklist
- [release-checklist.md](docs/release-checklist.md) - Production build, PWA, deployment, and rollback checklist
- [perf-baseline.md](docs/perf-baseline.md) - The measured boot, bundle and first-tap budgets
- [changelog.md](docs/changelog.md) - Dated changelog entries moved verbatim from the Conductor docs
- [SVG_STYLE.md](docs/SVG_STYLE.md) - The art style every SVG asset is drawn in
- [release-notes-v1.29.0.md](docs/release-notes-v1.29.0.md) - DRAFT v1.29.0 release notes (December wave since v1.28.0: sticker albums for parents and children, first-run parent guidance, progress interpretation, tap-to-place input, tiered mastery, procedural pools and round two, Today's picks, Help truth fix, watch-me demonstration, co-play prompts, and two hub bug fixes; candidate gate passed 2026-12-12; CI, tag, deploy and live verification pending; physical-device smoke recorded as an accepted gap)
- [release-notes-v1.28.0.md](docs/release-notes-v1.28.0.md) - FINAL v1.28.0 release notes (Repeat Machine game 25, wide hub grid fix and per-profile narration pace; tag CI, Coolify deploy and live build verified; physical-device smoke recorded as an accepted gap)
- [release-notes-v1.27.0.md](docs/release-notes-v1.27.0.md) - FINAL v1.27.0 release notes (content variants in play and the current adaptive-band spread; CI, deploy and live build verified; physical-device smoke recorded as an accepted gap; retention protocol/pilot pack unexecuted)
- [release-notes-v1.26.1.md](docs/release-notes-v1.26.1.md) - v1.26.1 release notes (browser compatibility matrix and three portability fixes; CI, deploy and live build verified; physical-device smoke recorded as an accepted gap)
- [release-notes-v1.26.0.md](docs/release-notes-v1.26.0.md) - v1.26.0 release notes (five shipped PRs; release CI and deployment verified; physical-device smoke recorded as an accepted gap)
- [release-notes-v1.25.0.md](docs/release-notes-v1.25.0.md) - v1.25.0 release notes (Content Depth plus the two P6 housekeeping items)
- [release-notes-v1.24.0.md](docs/release-notes-v1.24.0.md) - v1.24.0 release notes (the fourteen tracks merged after v1.23.0)
- [release-notes-v1.23.0.md](docs/release-notes-v1.23.0.md) - v1.23.0 release notes (the content-expansion track merged after v1.22.0)
- [release-notes-v1.22.0.md](docs/release-notes-v1.22.0.md) - v1.22.0 release notes (the seven tracks merged after v1.21.7)
- [release-notes-v1.21.0.md](docs/release-notes-v1.21.0.md) - v1.21.0 release notes (the eight tracks merged after v1.20.0)
- [release-notes-v1.20.0.md](docs/release-notes-v1.20.0.md) - v1.20.0 release notes (Story Order + in-chunk game art, released)
- [release-notes-v1.19.0.md](docs/release-notes-v1.19.0.md) - v1.19.0 release notes (Feelings Faces + shared shell and audio focus, released)
- [release-notes-v1.18.0.md](docs/release-notes-v1.18.0.md) - v1.18.0 release notes (adaptive-complete suite, released)
- [release-notes-v1.17.0.md](docs/release-notes-v1.17.0.md) - v1.17.0 release notes (adaptive difficulty for the final nine games, released)
- [release-notes-v1.16.0.md](docs/release-notes-v1.16.0.md) - v1.16.0 release notes (UI/UX cohesion + offline-first Hoot, released)
- [release-notes-v1.15.0.md](docs/release-notes-v1.15.0.md) - v1.15.0 release notes (redesigned Professor Hoot + Ligne animations, released)
- [release-notes-v1.14.2.md](docs/release-notes-v1.14.2.md) - v1.14.2 release notes (Hub lock fix + Memory Match + Baloo 2 glyphs, released)
- [release-notes-v1.14.1.md](docs/release-notes-v1.14.1.md) - v1.14.1 release notes (Learning Progress row-collision fix, released)
- [release-notes-v1.14.0.md](docs/release-notes-v1.14.0.md) - v1.14.0 release notes (Game 17 - Take Away, released)
- [release-notes-v1.13.0.md](docs/release-notes-v1.13.0.md) - v1.13.0 release notes (Color Match + Add It Up + Learning Progress, released)
- [release-notes-v1.12.0.md](docs/release-notes-v1.12.0.md) - v1.12.0 release notes (voice selection in Settings, released)
- [release-notes-v1.11.0.md](docs/release-notes-v1.11.0.md) - v1.11.0 release notes (Game 14 - Odd One Out, released)
- [release-notes-v1.10.0.md](docs/release-notes-v1.10.0.md) - v1.10.0 release notes (Game 13 - More or Less, released)
- [release-notes-v1.8.0.md](docs/release-notes-v1.8.0.md) - v1.8.0 release notes (Game 12 - First Sounds, released)
- [release-notes-v1.7.0.md](docs/release-notes-v1.7.0.md) - v1.7.0 release notes (guidance cues, fairer rounds, replay fixes, released)
- [release-notes-v1.6.0.md](docs/release-notes-v1.6.0.md) - v1.6.0 release notes (Shape Sorter rounds + the Storybook Flat art pass, released)
- [release-notes-v1.5.0.md](docs/release-notes-v1.5.0.md) - v1.5.0 release notes (How Many? + play-time limits, released)
- [release-notes-v1.4.0.md](docs/release-notes-v1.4.0.md) - v1.4.0 release notes (Multi-Kid Profiles, released)
- [release-notes-v1.3.0.md](docs/release-notes-v1.3.0.md) - v1.3.0 release notes (First Words word pool expansion, released)
- [release-notes-v1.2.1.md](docs/release-notes-v1.2.1.md) - v1.2.1 release notes (Build the Word slot letter fix, released)
- [release-notes-v1.2.0.md](docs/release-notes-v1.2.0.md) - v1.2.0 release notes (Games 9 & 10 — First Words, released)
- [release-notes-v1.1.0.md](docs/release-notes-v1.1.0.md) - v1.1.0 release notes (Game 8 — Find the Letter, released)
- [release-notes-v1.0.0.md](docs/release-notes-v1.0.0.md) - v1.0.0 release notes (the first 8-game suite, released)

## Known Issues

No shipped behaviour is known to be broken. The three items carried here until
2026-11-07 have all shipped: every drag game uses the shared `DragTarget`
capability set in `src/game/dragBoard.ts`, the stored payload is
schema-versioned with an unknown-version write guard in `src/utils/storage.ts`,
and a device that cannot persist no longer throws into a scene — the save layer
degrades to memory and the parental panel states the fact.

One limitation is tracked rather than fixed, because it is a scoped product
decision rather than a defect:

- **Canvas-only UI** - no keyboard input, no accessibility tree, and a viewport that disables browser zoom. Correct for a touch-only 3-5 app, disqualifying for schools or procurement; recorded on 2026-11-20 as a stated product stance rather than a gap to close ([docs/product-intent.md](docs/product-intent.md)).

Planned work lives in [conductor/roadmap.md §10](conductor/roadmap.md#10-roadmap).

## License

Aby's Little Lab is released under the MIT License — see [LICENSE](LICENSE).
Third-party components keep their own licenses, listed in [third-party notices](docs/third-party-notices.md).
The app is distributed by local sideload / private PWA; the artifacts for a full
public release are prepared, but no store listing exists. See
[docs/product-intent.md](docs/product-intent.md) for the recorded audience and
legal-posture decisions.
