# Device Testing Checklist for Aby's Little Lab

## Overview

This checklist ensures comprehensive testing across target devices before release.

## Current automated-engine evidence policy (2026-11-25)

The required browser matrix uses Playwright 1.65.1 and its bundled Chromium 159.0.8154.6, Firefox 159.0 and WebKit 27.2. It is automated engine evidence, not physical-device validation.

| Project | Automated scope | Profile | Dated local first-attempt result |
| --- | --- | --- | --- |
| Chromium | Full regression: 26 cases / 19 specs; smoke-only files excluded | Desktop 1280×720 | 26/26 passed, 3.8 min, zero retries |
| WebKit | Core smoke: 8 cases / 6 specs | Desktop 1280×720 | 8/8 passed, 1.8 min, zero retries |
| Firefox | Core smoke: 8 cases / 6 specs | Desktop 1280×720 | 8/8 passed, 2.1 min, zero retries |
| Mobile Chromium | Core smoke: 8 cases / 6 specs | 844×390, `isMobile: true`, `hasTouch: true` | 8/8 passed, 2.3 min, zero retries |

The smoke covers boot, all 25 launches and returns, three speech rounds, three drag rounds, earned-sticker reload persistence and offline relaunch. Local retries are zero. CI configures two retries, but each engine job's `scripts/playwright-matrix-evidence.js` summary rejects any retried, flaky, skipped or unexpected test, wrong project, or missing/wrong bundled-version evidence. JSON reports and failure artifacts are uploaded, and the track-PR CI run remains authoritative.

**What this does not prove.** WebKit is a Safari-engine proxy, not iOS Safari. Mobile Chromium is emulated Chromium with touch, not Android Chrome or a Fire tablet/Silk device. Desktop Firefox is additional engine coverage. None of these runs proves real PWA installation, OS orientation locking, audio output, first-tap latency, touch accuracy or hardware performance.

### Manual release gate for the browser matrix

These checks remain required on real devices before release and are **not satisfied by the automated matrix**:

- [ ] Open the production build over real HTTPS on each target device and browser.
- [ ] Install to the home screen and relaunch in standalone mode.
- [ ] Confirm landscape orientation and the platform's orientation-lock behavior.
- [ ] Confirm offline launch, cached gameplay and offline relaunch.
- [ ] Confirm audio and speech after the first user tap, including volume, ducking and mute settings.
- [ ] Confirm first-tap game launch, touch accuracy, drag behavior and return-to-Hub on real glass.
- [ ] Record device model, OS/browser version, app version, date, tester and any limitations.

### Focused manual checks — Parent Help (2026-11-28)

These rows cover the read-only Help overlay added in this track. They are manual checks on top of the automated four-engine Help journey, not evidence of a hardware pass:

- [ ] Hold Settings on the Hub to open the panel, then tap **Help**; close Settings, hold Settings inside a game, and open **Help** there too. The same Help control is present on both Settings pages without a second parental-lock hold.
- [ ] Open each of the eight topics from the 2 × 4 menu — Parental lock, Profiles & play time, Progress & adaptive difficulty, Privacy & local data, Backup & restore, Diagnostics, Install & offline, Updates — and read the intro and every bullet. Text wraps inside the 480 × 760 panel, controls stay at least 96 × 96 px, and Previous/Next stop at the first and last topic.
- [ ] Close Help with ✕, with a backdrop tap and with **Back to topics**; confirm closing Settings while Help is open closes Help as well, and that a normal game tile tap works immediately afterwards.
- [ ] Compare the save before and after the walk (profiles, settings, play time, progress and stickers): Help changes nothing, performs no backup/restore/diagnostics/install/update, and opens no external page or download.

**Physical-device result for this track: PENDING — not run.** No hardware pass is claimed. Historical execution records below remain unchanged and apply only to the releases, devices and dates they name.

## Execution Record - v1.21.7 (2026-10-25)

- **Target:** tag `v1.21.7` pushed on 2026-10-25; Coolify deploy triggered by the tag. The smoke below ran against the live release at `https://aby-little-lab.ansyar-world.top/`.
- **Scope:** one track, `conductor/archive/20261025-storage-schema-version/` (PR #66) - the persisted v2 payload now carries a top-level `schemaVersion` field stamped by the single write path (`SCHEMA_VERSION = 1`), and the read path classifies every stored payload before normalising: missing version is served as implicit v1 and stamped on the next write, a non-number version takes the corrupt path, and an unknown version is write-protected (raw `localStorage` bytes never modified or removed, fresh defaults served from memory, session mutations kept in memory and discarded on reload). The legacy `load()`/`save()` pair is retired - `hasSticker`/`getSettings` read through the granular API - and `AppStorage` survives only as the one-time v1→v2 migration input type. The v1 key, `readV1()` and `migrateV1()` are untouched: existing installs keep every byte of data. Zero kid-visible behaviour change; the save shape gains one field only.
- **Checks:** the manual rows from the PR description - play a game, earn a sticker, close and relaunch: progress intact; DevTools: write a payload with `schemaVersion: 99` into `abby-little-lab:v2`, reload - the app opens with defaults, the tampered bytes stay byte-identical after any in-app action, and reload restores them; same with `schemaVersion: "1"` and `null` - fresh defaults (corrupt path); a normal session stamps `schemaVersion: 1` on its next write; footer `v1.21.7`.
- **Result:** **PASSED (desktop smoke) 2026-10-25** - `Quality Gates` succeeded on the tag, and the live `assets/index-B6qix_c7.js` (142004 bytes) is SHA-256 identical (`8d09f1fd876be4a3e0fdb58f61a5b973fd98073cffb1af550268ced93e4685bc`) to a local build of the release commit `ee6bb40f`; the served bundle carries the `1.21.7` version string. The edge served the stale v1.21.6 shell for about two minutes after the deploy before returning the new fingerprint (same cache lag seen at v1.21.5, absent at v1.21.6). Device-class execution of the manual rows is **PENDING**; the unknown-version write-protect (tampered bytes survive a play session untouched) is the part most worth a deliberate check on real hardware.
- **Issues found:** none reported

## Execution Record - v1.21.6 (2026-10-25)

- **Target:** tag `v1.21.6` pushed on 2026-10-25; Coolify deploy triggered by the tag. The smoke below ran against the live release at `https://aby-little-lab.ansyar-world.top/`.
- **Scope:** one track, `conductor/archive/20261025-drag-board-consolidation/` (PR #65) - the shared `DragBoard` shell (Number Order, Story Order) is generalized to accept plain `Image` pieces via the `BoardDraggable` capability contract and a `single|multi` slot capacity, and Shape Sorter, Shadow Match and Big & Small are routed through it; each scene's hand-rolled drag/drop wiring and duplicated bounce constants are deleted. Kid-visible behaviour is unchanged by design (internals-only refactor, spec scope guard): wrong answers still bounce home once from the drop point at the same 300/180 ms timings (the review caught and fixed a snap-then-bounce tween interplay), correct answers keep each scene's own reaction (splash/ray, shadow-stamp pulse, shrink/lid-wiggle/box bump), placed-correct pieces lock, and Number Order/Story Order are untouched. One latent fix: each adopting scene resets `inputLocked` at board construction so a relaunched session stays playable under the board's lock contract. No new game, asset, storage schema or dependency; the save shape is unchanged from v1.21.5.
- **Checks:** the manual rows from the PR description - Shape Sorter: a wrong drop bounces the shape home once, cleanly (no lunge toward the slot), a correct drop splashes with ray and locks; Shadow Match: same bounce behaviour, correct drop stamps with pulse and dim, locks; Big & Small: wrong drop bounces the toy home, correct drop shrinks into the box with lid wiggle and box bump, sorted toys never bounce and never get evicted by later drops; Number Order/Story Order unchanged for one spot-check round each; reduced-motion shorter forms in all three games; footer `v1.21.6`.
- **Result:** **PASSED (desktop smoke) 2026-10-25** - `Quality Gates` succeeded on the tag, and the live `assets/index-DeR7fFCv.js` (141675 bytes) is SHA-256 identical (`ba0d014ae522bd0d6775fc25fa75d0a61bbd69d224405e284ec27f740126dcd0`) to a local build of the release commit `fb651690`; the served bundle carries the `1.21.6` version string. Device-class execution of the manual rows is **PENDING**; the wrong-drop bounce (single clean bounce, no lunge) in all three games is the part most worth a finger on real glass.
- **Issues found:** none reported

## Execution Record - v1.21.5 (2026-10-25)

- **Target:** tag `v1.21.5` pushed on 2026-10-25; Coolify deploy triggered by the tag. The smoke below ran against the live release at `https://aby-little-lab.ansyar-world.top/`.
- **Scope:** one track, `conductor/archive/20261024-overlay-hit-areas/` (PR #64) - the six overlay controls that carried custom centre-negative hit rectangles Phaser never tests (`PointWithinHitArea` adds the object's `displayOrigin` to the tap before calling the callback, so every centred rectangle landed displaced by half its size) now route through the shared `centredHitArea()` helper from `src/components/settings/primitives.ts`: the toast's two buttons, Profiles' Delete button and play-time chip, and Progress' close X, avatar chip and pager chevrons. The avatar-chip rect is authored in the image's local units (`96 / chipScale`) because Phaser divides a tap by the drawn scale before the origin add. Every scene-level `(0,0)`-based rect elsewhere is correct by construction and untouched. No new game, asset, storage schema or dependency; the save shape is unchanged from v1.21.4.
- **Checks:** the manual rows from the PR description - every toast button responds anywhere across its drawn label, never only on its left half; Profiles' Delete responds anywhere across its own rect and the play-time chip's band selects its chip instead of closing the panel; a tap in the seam between two adjacent chips selects the later-drawn chip; Progress' close X, chevrons and avatar chip all respond across their visible faces; every site's regression test proves a red under the engine's centre-negative behaviour; footer `v1.21.5`.
- **Result:** **PASSED (desktop smoke) 2026-10-25** - `Quality Gates` and `Deploy to Coolify` both succeeded on the tag, and the live `assets/index-CbZAR4_R.js` (141712 bytes) is SHA-256 identical to a local build of the release commit. (The fingerprint differs from the pre-release local dist only because the bundle bakes the app version, 1.21.4 → 1.21.5; the first fetch minutes after the deploy still returned the v1.21.4 shell from the edge cache.) Device-class execution of the six manual rows is **PENDING**; the toast button and the chip seams are the parts most worth a finger on real glass.
- **Issues found:** none reported

## Execution Record - v1.21.4 (2026-10-24)

- **Target:** tag `v1.21.4` pushed on 2026-10-24; Coolify deploy triggered by the tag. The smoke below ran against the live release.
- **Scope:** one track, `conductor/archive/20261024-settings-row-targets/` (PR #63) - the eight Settings rows now share one 56 px pitch and one 400 px band, so neighbours abut instead of overlapping and no tap lands on the row below the finger. The band spans the whole row card, so the switch is live as well as the label, and every custom hit area goes through `centredHitArea()` to cancel the `displayOrigin` Phaser adds before it tests. The Voice row keeps both halves covering the whole word, including "Preview", which renders past the card edge. Rows moved at most 2 px and the modal buttons and overlays keep their old target sizes. No new game, asset, storage schema or dependency; the save shape is unchanged from v1.21.3.
- **Checks:** the manual rows from the PR description - each row responds anywhere across its card, including the switch; a tap just above or below a card boundary reaches the row under the finger, never its neighbour; BGM, SFX and Adaptive each flip exactly once with sound; the Voice chip's tail cycles the voice and the Preview label's tail speaks, neither closes the panel; Profiles, Progress, Reset and Install still open their own surfaces; footer `v1.21.4`.
- **Result:** **PASSED (desktop smoke) 2026-10-24** - `Quality Gates` and `Deploy to Coolify` both succeeded on the tag, and the live `assets/index-DGgXxoKe.js` (142182 bytes) is SHA-256 identical to the local `dist/` build. Device-class execution of the six manual rows is **PENDING**; the 56 px band and the Voice row's two halves are the parts most worth a finger on real glass.
- **Issues found:** none reported

## Execution Record - v1.21.3 (2026-10-24)

- **Target:** tag `v1.21.3` pushed on 2026-10-24; Coolify deploy triggered by the tag. The smoke below ran against the live release.
- **Scope:** one track, `conductor/archive/20261024-install-prompt-lifetime/` (PR #61) - the Settings install row now works on the platforms that offer a one-tap install. Capture starts at boot and lasts for the page, so a `beforeinstallprompt` that fired before Settings opened is still available; the panel borrows that tracker instead of building and destroying its own; and a prompt that has been used is no longer offered, so no tap lands on a button that cannot act. No new game, asset, storage schema or dependency; the save shape is unchanged from v1.21.2.
- **Checks:** the manual rows from the PR description - "Install App" appears on Chrome/Edge/Android after the prompt has fired; it disappears on the next Settings open after a dismissal; a prompt arriving while Settings is open appears on the next open, not immediately; iOS still reads "How to Install"; an installed app shows no row; footer `v1.21.3`.
- **Result:** **PASSED (desktop smoke) 2026-10-24** - `Quality Gates` and `Deploy to Coolify` both succeeded on the tag, and the live `assets/index-C99hcseA.js` (141547 bytes) is SHA-256 identical to the local `dist/` build. Device-class execution of the six manual rows is **PENDING**; the install row itself needs a real Chrome/Edge install prompt, which cannot be simulated locally.
- **Issues found:** none reported

## Execution Record - v1.21.2 (2026-10-24)

- **Target:** tag `v1.21.2` pushed on 2026-10-24; Coolify deploy triggered by the tag. The smoke below ran against the live release.
- **Scope:** one track, `conductor/archive/20261024-scene-load-failure/` (PR #60) - a game tile whose chunk cannot be fetched now retries once by itself, and when that retry also fails it shows a wordless retry ring on the tapped tile while the rest of the Hub stays usable, instead of swallowing the tap and leaving every tile dead. A game that never opens charges no play time and records no play. No new game, asset, storage schema or dependency; the save shape is unchanged from v1.21.1.
- **Checks:** the manual rows from the PR description - offline tap leaves no charge and no record with a retry ring on that tile; restoring the network and tapping the ring opens the game once with one play charged; a second tile tapped during the retry is refused; a failed tap at the cap opens nothing and leaves no cue; a failed tap followed by Settings or the profile picker leaves no ring; reduced motion shows the ring without the pulse; footer `v1.21.2`.
- **Result:** **PASSED (desktop smoke) 2026-10-24** - `Quality Gates` and `Deploy to Coolify` both succeeded on the tag, and the live `assets/index-DR4s70iB.js` (141146 bytes) is SHA-256 identical to the local `dist/` build. Device-class execution of the four manual rows is **PENDING**.
- **Issues found:** none reported

## Execution Record - v1.21.1 (2026-10-24)

- **Target:** tag `v1.21.1` pushed on 2026-10-24; Coolify deploy triggered by the tag. The smoke below ran against the live release.
- **Scope:** one track, `conductor/archive/20261024-playtime-integrity/` (PR #59) - the daily play-time budget, made honest: minutes round up, a session crossing local midnight charges the new day only its post-midnight part, every exit path banks (Hub return, page exit, new game start) through one injected sink, and the Hub re-reads the budget on `visibilitychange` instead of holding a stale arc. No new game, asset, storage schema or dependency; the save shape is unchanged from v1.20.0.
- **Checks:** the manual rows from the PR description - a sub-minute game banks 1 minute; a limit spent before midnight is available again on the first foreground return after midnight; hidden-tab minutes are not charged; the mascot waves once when the cap is hit, not on each return; footer `v1.21.1`.
- **Result:** **PASSED 2026-10-24** - desktop automated smoke (`HTTP 200`, title `Aby's Little Lab`, live `assets/index-DQWxjwLK.js` byte-identical to the local `dist/` build) **and device-class execution confirmed by the user on their devices** (the four manual rows above).
- **Issues found:** none reported

## Execution Record - the v1.21.0 batch (the eight tracks since v1.20.0, 2026-10-22)

- **Target:** tag `v1.21.0` pushed on 2026-10-23; deployed via Coolify on the tag push. The pass below ran on 2026-10-23 against the live release.
- **Scope:** the eight tracks merged since v1.20.0 (PRs #48–#55; the parent-facing notes are in `docs/release-notes-v1.21.0.md`):
  - **PR #48 — the PRD and the TDD, rewritten** (`conductor/archive/20261020-prd-tdd-truth-pass/`) — documentation only; nothing a child or a parent sees changes.
  - **PR #49 — the shell diet: every game brings its own art** (`conductor/archive/20261020-shell-diet-lazy-art/`) — the boot set is 53 keys and a game's own art arrives with its chunk, so the first tap on a game shows a brief loading cue (Professor Hoot with three pulsing dots) instead of a silent pause.
  - **PR #50 — the docs and the dead code, swept** (`conductor/archive/20261020-docs-truth-pass/`) — documentation only; nothing a child or a parent sees changes.
  - **PR #51 — the 22 games, declared once** (`conductor/archive/20261020-game-metadata-source/`) — the Hub, the Learning Progress rows and the sticker shelf read one list; nothing a child or a parent sees changes.
  - **PR #52 — one drag board for the two ordering games** (`conductor/archive/20261021-drag-board-shell/`) — Number Order and Story Order share a board: a placed card can be swapped with the card in another slot, and a tap withdraws it to its source.
  - **PR #53 — the Hub grid, taken apart** (`conductor/archive/20261021-hub-grid-decomposition/`) — six modules under `src/game/hub/`; the Hub renders and behaves exactly as before.
  - **PR #54 — every game gets its own voice** (`conductor/archive/20261021-audio-variety/`) — the correct, incorrect and win sounds differ from game to game.
  - **PR #55 — the session lifecycle, made whole** (`conductor/archive/20261022-session-lifecycle/`) — the progress dots fill again from the child's second playthrough, the not-quite cue plays after the game's own reaction, and backing out of a game still feeds the difficulty window.
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) - **verified by the user on their devices, 2026-10-23**
- **Checks:** the rows added for this batch below (Games 21 and 22, the per-game audio identity, the shared drag board, the three-page paged Hub, the cold first-tap art cue, the Learning Progress pagination, the sticker shelf, the per-round replay speaker, the mascot nod list) plus the A-G rows above, which still apply.
- **Result:** **PASSED 2026-10-23** - user-confirmed on their devices against the live release (the automated gates were already green; the device rows above are now covered by this confirmation, as in the v1.19.0 record).
- **Issues found:** none reported

## Execution Record — Hub Phone UX + Boot/Texture Perf device pass (2026-10-17/18)

- **Target:** LAN preview of the `feature/hub-phone-ux-and-boot-perf` branch build (`vite preview --host`, port 4173; latest dist incl. paged Hub, texture tiers, resize handling)
- **Scope:** track `conductor/archive/hub-phone-ux-perf_20261017/` — adaptive paged Hub on narrow viewports (5×2 tiles ×2 pages, swipe + textless dots, RM-aware slide, fixed furniture), per-use texture raster tiers, storage memoization, bgm re-encode, CI boot gate
- **Devices:** user-verified on personal phone and tablet via LAN URLs (device models not recorded); automated desktop Chromium checks (1024×768 + 844×390 + live resize both ways, zero console errors) run by the agent
- **Checks:** the "Adaptive Paged Grid" rows below plus tablet 5×4 regression, Games 11–20 lazy-load round-trip rows, audio + offline basics
- **Result:** **PASSED — user reported all rows pass** (2026-10-18); no Critical/High/Medium/Low findings reported
- **Issues found:** none reported

## Execution Record - v1.20.0 (2026-10-20)

- **Target:** live URL (v1.20.0 - Game 22 Story Order + in-chunk game art; tag `v1.20.0`; track archived under `conductor/archive/20261020-story-sequencing/`)
- **Scope:** Game 22 (new game, 26 new assets: 24 story panels + tile + sticker; preload 176 -> 178) plus art that loads with the game chunk instead of the boot shell. No storage migration: the save schema is unchanged from v1.19.0.
- **Checks:** install/update prompt, offline relaunch from precache, touch targets >= 96px on the three panels and three slots, landscape lock, reduced-motion spot (Story Order wrong-order wiggle 2deg/200ms), boot -> Hub 22 tiles (6/6/6/4) -> Story Order round-trip -> storybook sticker -> Hub shelf, footer `v1.20.0`, **drag feel** (a panel lifts, tilts and snaps; a slightly wobbly tap withdraws a placed panel instead of doing nothing), **retry in place** (wrong order leaves panels where the child put them), Settings -> Progress rows for 22 games, first-tap chunk load (Story Order chunk fetched from the service worker with the network off).
- **Result:** **PENDING** - desktop automated smoke (`HTTP 200`, title `Aby's Little Lab`, live entry hash == local build) at release; device-class execution pending by user decision. The single item worth a real finger is the drag/tap distinction.

## Execution Record - v1.19.0 (2026-10-20)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.19.0 - Game 21 Feelings Faces + Shared Choice-Round Shell + Audio Focus; tag `v1.19.0`; both tracks archived under `conductor/archive/20261020-feelings-faces/` and `conductor/archive/20261020-scene-audio-shell/`)
- **Scope:** Game 21 (new game, 5 new assets, preload 170 -> 176, Hub 6x4 at 144px) plus a behavioural refactor of all 13 choice games, one narrator for every prompt, BGM ducking under narration, and a backgrounded tab that no longer talks or accrues play time. No storage migration: the save schema is unchanged from v1.18.0.
- **Checks:** install/update prompt, offline relaunch from precache, touch targets >= 96px on the new game's three face cards, landscape lock, reduced-motion spot (Feelings Faces wiggle 2deg/200ms), boot -> Hub 21 tiles -> Feelings Faces round-trip -> heart sticker -> Hub shelf, footer `v1.19.0`, **narration over music** (listen for the prompt clearing the BGM), **background/foreground** (music stops, speech cuts, budget unchanged), Settings -> Progress rows for 21 games.
- **Result:** **PASSED 2026-10-20** - desktop automated smoke (`HTTP 200`, title `Aby's Little Lab`, live entry hash == local build) **and device-class execution confirmed by the user on their devices** (Hub 21 tiles, Feelings Faces round-trip, narration clearly over the music, background/foreground behavior). The per-device matrix above was not itemised in this record; the pass is the user's device confirmation.
## Execution Record - Ligne removal (post-v1.18.0, track `drop-ligne-mascot_20261016`)

- **Target:** local production build (tween/SVG-only Professor Hoot — Ligne engine deleted)
- **Scope:** mascot only — no gameplay, storage, or audio changes; the v1.16.0 Ligne offline-first rows below are historical (they describe the removed engine) and are superseded by these rows for all future releases
- **Checks:** Hub boots with the tween Hoot immediately (no engine load, no `ligne_wasm` request in the network panel); game entry plays the curious tilt-hop; Hub entrance plays the flap-greeting double-wave; win still cheers with sparkle; reduced-motion shows tilt-only reactions with no hop; offline relaunch boots a clean Hub from the precache (now ~1.6 MB / 42 entries)
- **Result:** **PENDING — to be executed against the next release candidate** (automated gates green: check, mascot/components/scenes suites, PWA 15/15, bundle shell ≤ 200 kB)
- **Issues found:** pending

## Execution Record - v1.18.0 (2026-10-16)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.18.0 — Adaptive-Complete Suite + Docs Alignment; tag `v1.18.0` → `582fd18`, release track `conductor/archive/release-1.18.0_20261016/`)
- **Scope:** release-only delta (version string + notes + Coolify POST webhook fix) over the v1.17.0 delta (adaptive-remaining batch + docs refresh) — no gameplay, asset, or storage changes; live entry-hash match + HTTP smoke verified at release time
- **Devices:** iPad (iPadOS 15+), iPhone (iOS 15+), Android tablet (Android 10+), Android phone (Android 10+) — **pending**
- **Checks:** install/update prompt, offline relaunch from precache, touch targets ≥ 44px, landscape lock, reduced-motion spot, boot → Hub 20 tiles → adaptive game round-trip → sticker shelf → footer `v1.18.0`
- **Result:** **desktop automated smoke PASSED 2026-10-16** (`HTTP 200`, title `Aby's Little Lab`, live `assets/index-BGGO8o19.js` == local `dist/` build, `v1.18.0` string in live bundle). **Device-class execution PENDING** (deferred by user decision — desktop smoke is green, release-only diff with zero `src/` changes, release not blocked; this record will be completed when the user runs the device checks)
- **Issues found:** none on the desktop smoke (no Critical/High/Medium/Low)

## Execution Record - UI/UX Cohesion pass (2026-08-27)

- **Target:** local `pnpm dev` build (pre-release v1.15.0+ — UI/UX Cohesion track `conductor/archive/ui-ux-cohesion_20260826/`)
- **Scope:** shared interaction grammar (press feedback on all child/parent controls), Hub & profile-picker hierarchy (tile strokes/labels, active-profile rings, daily-limit state, RM-gated slots), Settings/Progress affordances (row cards, switch toggles, ✕ close, chevron pager, viewed/active rings, stroked destructive modals), speaker/audio-visual states (speaking pulse, muted/unavailable dimming, Musical Memory replay pulse, interruption safety)
- **Devices:** desktop 1024×768, narrow landscape (~740×360), phone portrait, tablet (per user verification pass)
- **Checks:** all 18 Hub entries; profile switching incl. picker ring movement; sticker shelf earned vs dashed; play-time limit state + restore; parent lock hold-gate; Settings row cards + toggles + ✕; Profiles active-row ring + stroked-red Delete modal + Cancel; Progress viewed-profile ring (read-only — active profile never changes from the report) + ‹ › pager dimmed at bounds; BGM/SFX real audio response; speaker pulse during speech, dim when SFX off, dim when speech unsupported; Musical Memory replay pulse; interruption leaves no stale pulse; OS reduced-motion — static states, no breathing/pulse tweens, instant slots; offline relaunch from precache; sticker persistence across reload; no-fail feedback unchanged; textless child gameplay preserved
- **Result:** **PASSED 2026-08-27** — automated gates green (check, suite 64 files/1568, coverage thresholds met, build, PWA + bundle validators) plus user-confirmed manual pass; no Critical/High/Medium/Low findings
- **Issues found:** none

## Execution Record - v1.16.0 (release/v1.16.0, pending verification)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.16.0 — UI/UX Cohesion + Ligne Offline-First Hoot; base `v1.15.0`, release track `conductor/archive/release-1.16.0_20260827/`)
- **Scope:** shared press feedback on every child tap control, speaker visual states (active/muted/unavailable), Settings & Learning Progress affordances (row cards, switch toggles, ✕ close, chevron pager), Hub tile hierarchy (strokes/labels) + active-profile rings, and the **offline-first Ligne mascot fix** (engine precached — animated Hoot on first offline visit; tween Hoot under reduced motion)
- **Devices:** iPad (iPadOS 15+), iPhone (iOS 15+), Android tablet (Android 10+), Android phone (Android 10+) — **all four classes PENDING**
- **Checks:** (carried UI/UX Cohesion rows from the pass above) press feedback on all child controls; speaker pulse while speaking, dimmed when SFX off, dimmed when speech unsupported; Settings row cards + toggles + ✕ + chevron pager + viewed/active rings; Hub tile hierarchy + active-profile rings + daily-limit state; **offline-relaunch rows —** clear site data, go offline, relaunch → animated Hoot (Ligne) appears with **no network request fails** for engine or mascot (no `404`/`Failed to fetch`); re-launch after a first online load primed the precache → Hoot still available offline; **reduced-motion rows —** with OS `prefers-reduced-motion`, the tween (lightweight) Hoot appears and **no WASM fetch is made** (accepted behavior); hot/refresh reload boots a clean Hub from the precache; **console-health rows —** zero console errors across Hub, a game, Settings, and offline relaunch
- **Result:** **PENDING — to be executed against the live URL after deploy** (automated desktop smoke is green; device-class execution deferred per user schedule)
- **Issues found:** pending

## Execution Record - v1.14.1 (2026-08-10)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.14.1 — Bug fix: Learning Progress overlay row collision in parent Settings → Progress)
- **Scope:** Parent Settings → Learning Progress report — rows pitched 40px → 56px, page size 8 → 6 (pages 8+8+1 → 6+6+5, all 17 games still reachable with More/Back wrap-around). No gameplay, storage, audio, or kid-facing changes.
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) — **pending**
- **Checks:** Settings opens via the 3s parental hold; Progress page 1 shows 6 rows (Shape Sorter … Big & Small); page 2 shows 6 rows (Pattern Builder … First Sounds); page 3 shows 5 rows (More or Less … Take Away); no text collisions anywhere — row stats vs next row's game name, first row vs profile chip, last row vs "N / 3" footer, stats vs accuracy bars; More/Back wrap-around works; footer shows `v1.14.1`; glyph font consistency — Find the Letter / First Sounds / How Many? / Build the Word letters and numerals render in the rounded bundled Baloo 2 style, matching the app's UI text on every device class (glyph font fix, track baloo2-glyphs_20260811 — letterforms identical across devices, no Arial fallback visible)
- **Result:** **desktop automated smoke PASSED 2026-08-10** (headless Chromium 1024×768 vs the live URL via playwright-cli): Settings panel + `v1.14.1` footer verified; pages 6+6+5 with all 17 rows and zero collisions in all four check categories; footers 1/3 → 2/3 → 3/3; service worker activated + controlling; offline reload boots a clean Hub from the precache. **Device-class execution PENDING** (deferred by user decision — desktop smoke is green, no Critical/High findings, release not blocked; this record will be completed when the user runs the device checks)
- **Issues found:** none on the desktop smoke (no Critical/High/Medium/Low)

## Execution Record — v1.13.0 (2026-08-09)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.13.0 — Games 15 & 16 + Perf/Bundle Hardening + Parent Progress Insights)
- **Scope:** Game 15 (Color Match), Game 16 (Add It Up), Performance & Bundle Hardening spot-check (vendor code-split, coverage guardrail, boot profiling) — see `docs/perf-baseline.md`; Parent Progress Insights (per-profile Learning Progress report) — see the track archived at `conductor/archive/parent-progress-insights_20260809/` *(folded into v1.13.0 by user decision; the former v1.14.0 draft record below is superseded)*
- **Devices:** Android tablet (Android 10+, preferred), iPad (iPadOS 15+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** v1.13.0 perf rows — app reaches the Hub within 3 s of launch on a cold load (reference profile: 1080 ms desktop preview; raster pipeline 641 ms dev-measured); the shell (index-*.js ≤ 200 kB) and the Phaser vendor chunk (phaser-*.js) load as two separate requests with no monolithic entry chunk; a game tile launches and returns to the Hub normally (scene lazy-chunks intact after the split); the PWA update flow still works — when a new build is deployed the update prompt appears after reload and applying it serves the new version (registerType "prompt" path unchanged); offline re-play — after a full load with network on, switching to airplane mode and relaunching still boots the game from the service-worker precache (34 entries incl. phaser chunk). **v1.13.0 game rows — Color Match:** Hub shows 16 tiles in a 5×3 + 1 grid (rows 5/5/5/1 — row 4 holds 1 left-aligned Add It Up tile; no clipping; tile_color_match icon distinct: 2×2 swatch cards with a white star on the red card); Color Match starts with a spoken color name on the first tap of a fresh load (iOS TTS gesture unlock) + speaker replay button; 6 rounds per play; each round shows a large color swatch (rounded rect, thick dark outline) and exactly 4 cards in a 2×2 grid — 4 distinct colors, one matching the swatch (rounds 1–3 from the 4-color pool, rounds 4–6 from the 6-color pool); correct tap → chime + green card flash + mascot cheer + progress dot pop → next round in ~0.7s; wrong tap → gentle wiggle ±4° + mascot nod, no penalty; win after round 6 → confetti + rays + sticker (first completion only, `color-match`) + 3s auto-return with just-earned highlight; replay shows sticker already earned, no re-award; speaker replay never crashes during the 3s win celebration. **Add It Up:** tile_add_it_up icon distinct (two dot-cards + chunky plus, highlighted answer card); each round shows an equation row — two 180px dot-group cards joined by a big "+" cue with an "=" cue at the end (no speech, no speaker button); 4 interactive answer cards (~170px, ≥96px touch) with dot-groups of distinct candidate totals in [1..bandMax], exactly one equals the target; 6 rounds easy-first — rounds 1–2 sums ≤ 4, rounds 3–4 sums ≤ 6, rounds 5–6 sums ≤ 10; the two addend cards always use two distinct item types and the 4 answer cards share a single item type; addend pairs never repeat within a playthrough; correct tap → chime + green card flash + mascot cheer + progress dot pop → next round in ~0.7s; wrong tap → gentle wiggle + mascot nod, no penalty; win after round 6 → confetti + rays + sticker (first completion only, `add-it-up`) + 3s auto-return with just-earned highlight; replay shows sticker already earned, no re-award; Add It Up is fully playable with the SFX toggle off (purely visual). Carried rows per the v1.12.0 record — TTS Voice Selection (all 10 rows), 14-tile→16-tile hub layout, Odd One Out / More or Less / How Many? / First Sounds / Word games / Find the Letter / Pattern Builder / Musical Memory / Pop & Freeze / Big vs Small / Animal Trace / Shape Sorter spot checks, sticker persistence, play-time limits spot check, parental hold-3s Back, reduced-motion.
- **Result:** reference-profile executed 2026-08-09 (desktop Chromium, playwright-cli) — boot 1080.7 ms (< 3 s), shell + phaser chunks confirmed as separate requests, no console errors beyond pre-existing favicon 404; **device-class execution completed by user 2026-08-09 against the live URL — all items passed, no issues found**
- **Issues found:** none on reference profile (no Critical/High/Medium/Low)

## Execution Record — v1.14.0 (2026-08-10)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.14.0 — Game 17 Take Away, complete 17-game suite)
- **Scope:** Game 17 (Take Away) rows below, plus carried v1.13.0 rows (Color Match, Add It Up, Perf/Bundle spot-check, Parent Progress Insights — Progress shipped in v1.13.0)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** Hub shows 17 tiles in a 5×3 + 2 grid (row 4 holds 2 left-aligned tiles — Add It Up + Take Away — no clipping, tile_take_away icon distinct); Take Away loads from its lazy chunk with no spoken prompt (textless, no speaker button — fully playable without audio); 6 rounds per play; each round shows 2 prompt cards — the minuend group and the subtrahend group (always two different item types) joined by the take-away cue — and exactly 4 answer cards showing the possible differences as dot groups; easy-first bands — rounds 1–2 minuends ≤4, rounds 3–4 ≤6, rounds 5–6 ≤10; differences never reach 0 and no subtraction pair repeats within a playthrough; correct tap → chime + green card flash + mascot cheer + progress dot pop → next round in ~0.7s; wrong tap → gentle wiggle ±4° + mascot nod, no penalty, no progression loss; win after round 6 → confetti + rays + sticker (first completion only, `take-away`) + 3s auto-return with just-earned highlight; replay shows sticker already earned with no re-award; Learning Progress records Take Away plays/wins/accuracy per profile (report now covers all 17 games — rows page 8 + 8 + 1); old v1.13.0 saves load cleanly with no destructive migration; PWA update flow — when a new build is deployed the update prompt appears and applying it serves the new version; offline relaunch — after a full online load, switching to airplane mode and relaunching still boots the game from the service-worker precache
- **Result:** **all items passed on all 4 device classes** — iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) — executed 2026-08-10 by the user against the live URL: Take Away six easy-first rounds (incl. wrong-answer no-penalty), win celebration + first-completion sticker + 3s auto-return + replay without duplicate award, Learning Progress report showing all 17 games (pages 8 + 8 + 1, incl. Take Away with recorded stats), PWA install/update flow, offline relaunch from service-worker precache, old v1.13.0 save migration, per-profile sticker/progress persistence — all passed, no issues found
- **Issues found:** none
- **Automated smoke (2026-08-10, desktop Chromium via playwright-cli against the live URL):** boot to Hub with 17 tiles (5×3+2, no clipping); Take Away full six-round playthrough with correct answers — each round advanced (~0.7s), win celebration + sticker badge shown, 3s auto-return to Hub; storage assertions — sticker `take-away` earned once (earnedAt 2026-08-10T02:42:14Z), progress plays/wins/correct/wrong recorded (3 plays · 100% · Today displayed in the report); wrong-tap gentle-wiggle no-penalty verified; Settings panel footer `v1.14.0`; console clean (0 errors, 0 warnings)

## Execution Record — v1.12.0 (2026-08-08)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.12.0 — TTS Voice Selection)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** Carried rows — v1.11.0 record (Hub 14 tiles 5×3 row 3 = 4 left-aligned; Odd One Out 2×2 grid 3 identical + 1 distinct, spoken prompt + speaker replay, 6 rounds easy-first bands, correct flash/chime/dot-pop 700ms, wrong wiggle no penalty, sticker first-only + replay no re-award, SFX-off, reduced-motion; More or Less arrow renders after hotfix; plus prior carried rows per the v1.11.0/v1.8.0 records — Animal Trace relaunch freshness, Shape Sorter progress dots, Pattern Builder 6 rounds, Word Match easy-first, Find the Letter splash, Word Builder ghost tiles + duplicate letters, Musical Memory max-2-in-a-row, Pop & Freeze edge bounce, Big vs Small swapped sides, How Many distinct counts + centered partial rows, Back-hold during auto-return never double-navigates, sticker persistence, play-time limits spot check) and the 10 TTS Voice Selection rows below. v1.12.0 rows — Voice row shows "Voice: Default (device)" on a fresh install (no stored preference); tapping the voice chip cycles through installed voices (all languages listed, no en-US gate) and wraps back to "Default (device)"; long voice names are truncated in the chip (readable, no overflow); "Preview" button speaks "Hi! I can talk." with the currently selected voice when SFX is on; "Preview" is silent when the SFX toggle is off (parity with prompt speech); selected voice persists after app close/reopen (device-level, shared across profiles); choosing "Default (device)" restores the browser-default voice; all 7 speech games (Find the Letter, Find the Word, Build the Word, How Many?, First Sounds, More or Less, Odd One Out) use the selected voice; when the stored voice no longer exists on the device, speech falls back to the default silently (no error, no visual regression); voice chip + preview buttons are ≥64px touch targets
- **Result:** **all items passed on all 4 device classes** — iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) — executed 2026-08-08 against the live URL (all 10 TTS Voice Selection rows passed on all device classes)
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — v1.11.0 (2026-08-08)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.11.0 — Game 14 Odd One Out)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Hotfix (2026-08-08):** during the v1.11.0 live smoke, the More or Less comparison arrow rendered as a small square (texture-key mismatch — textures registered as `arrow_up`/`arrow_down` while the scene looks up `arrow_more`/`arrow_less`). Fixed in hotfix `828f9e0`, tag amended + redeployed, arrow verified rendering live. Include the arrow in the More or Less checks below.
- **Checks:** Carried rows — v1.10.0 record (Hub 13 tiles 5×3; More or Less storybook arrow UP=more/DOWN=less + spoken comparison word + easy-first bands 1–3/1–5/1–10 + exactly 3 "more" + 3 "less" prompts shuffled + distinct counts per round + correct-tap chain ~0.7s + wrong-tap wiggle no penalty + ~48px counting items with centered partial rows + speaker replay guard during win + win celebration + sticker first-only + replay no re-award) and v1.8.0 record (First Sounds 6 rounds × 4 letter cards, confusion guards, iOS TTS unlock, speaker replay guard, correct-tap chain, wrong-tap no penalty, sticker + auto-return, replay, parental hold-3s Back, SFX-off, reduced-motion; plus prior carried rows per the v1.8.0/v1.7.0 records — Animal Trace relaunch freshness, Shape Sorter progress dots, Pattern Builder 6 rounds, Word Match easy-first, Find the Letter splash, Word Builder ghost tiles + duplicate letters + ~132px tiles, Musical Memory max-2-in-a-row + 480ms notes + replay input reset, Pop & Freeze edge bounce, Big vs Small swapped sides, How Many distinct counts + centered partial rows, Back-hold during auto-return never double-navigates, sticker persistence after close/reopen, play-time limits spot check). v1.11.0 rows — Hub shows 14 tiles in a 5×3 grid (row 3: 4 tiles left-aligned — How Many?, First Sounds, More or Less, Odd One Out — no clipping, tile_odd_one_out icon distinct: 2×2 mini-cards with one orange triangle among blue circles); Odd One Out starts with a spoken prompt naming the odd item on the first tap of a fresh load (iOS TTS gesture unlock); 6 rounds per play; each round shows exactly 4 cards in a 2×2 grid — 3 identical + 1 distinct (~256px cards, all ≥96px touch targets); easy-first bands — rounds 1–2 cross-category (odd category ≠ group category), rounds 3–4 same-category different item (three cats + a dog, three stars + a circle), rounds 5–6 frog color variants (three green frogs + a blue frog); the odd item is unique across all 6 rounds of a play; speaker replay button (~96px hit area) re-speaks the odd item's name on demand and never crashes during the 3s win celebration; correct card tap → chime + green card flash + mascot cheer + progress dot pop → next round in ~0.7s; wrong card tap → gentle wiggle ±4° + mascot nod, no penalty, no progression loss; win after round 6 → confetti + rays + sticker (first completion only) + 3s auto-return with just-earned highlight; replay shows sticker already earned; SFX-off silences the spoken prompt with visual-only play; reduced-motion respected (gentler wiggle, shorter durations)
- **Result:** **all items passed on all 4 device classes** — iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) — executed 2026-08-08 against the live URL (includes the hotfixed More or Less arrow)
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — v1.10.0 (2026-08-08)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.10.0 — Game 13 More or Less)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** Carried v1.8.0 rows — Hub 12 tiles 5×3 (row 3: 2 tiles left-aligned, tile_first_sounds distinct); First Sounds spoken prompt + iOS TTS unlock; 6 rounds × 4 letter cards with confusion guards; correct-tap feedback chain; wrong-tap no penalty; speaker replay guard during win; win celebration + sticker + auto-return; replay no re-award; parental hold-3s Back; SFX-off visual-only; reduced-motion respected; Animal Trace relaunch freshness + waypoint ring; Shape Sorter relaunch progress dots; Pattern Builder 6 rounds + splash; Word Match easy-first; Find the Letter splash; Word Builder ghost tiles + duplicate letters + ~132px tiles; Musical Memory max-2-in-a-row + 480ms notes + replay input reset; Pop & Freeze edge bounce; speaker guarded during win (all speech games); Big vs Small swapped sides; How Many distinct counts + centered partial rows; Back-hold during auto-return never double-navigates; sticker persistence after close/reopen; play-time limits spot check. v1.10.0 rows — Hub shows 13 tiles in a 5×3 grid (row 3: 3 tiles left-aligned — How Many?, First Sounds, More or Less — no clipping, tile_more_less icon distinct); More or Less starts with a big storybook arrow (UP = more, DOWN = less) popping in on the first tap of a fresh load (iOS TTS gesture unlock) with the comparison word spoken; 6 rounds per play; each round shows exactly 2 group cards with different counts (easy-first bands 1–3 / 1–5 / 1–10); exactly 3 "more" + 3 "less" prompts per play, shuffled; correct group tap → chime + green card flash + mascot cheer + progress dot pop → next round in ~0.7s; wrong group tap → gentle wiggle ±4° + mascot nod, no penalty, no progression loss; counting items render at ~48px with partial last rows centered; speaker replay button (~96px hit area) re-speaks "more"/"less" and never crashes during the 3s win celebration; win after round 6 → confetti + rays + sticker (first completion only) + 3s auto-return with just-earned highlight; replay shows sticker already earned; parental hold-3s Back exits to Hub; SFX-off silences speech and SFX with visual-only play; reduced-motion respected
- **Result:** **pending — to be executed against the live URL after deploy**
- **Issues found:** pending

## Execution Record — v1.8.0 (2026-08-08)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.8.0 — Game 12 First Sounds)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** Carried v1.7.0 rows — Animal Trace relaunch freshness + waypoint ring, Shape Sorter relaunch progress dots, Pattern Builder 6 rounds + splash, Word Match easy-first 3-letter words, Find the Letter splash, Word Builder ghost tiles + duplicate letters (BALL) + ~132px tiles, Musical Memory max-2-in-a-row + 480ms notes + replay input reset, Pop & Freeze bounce at the visible edge, speaker guarded during the win celebration (all speech games), Big vs Small swapped sides, How Many distinct counts + centered partial rows, Back-hold during auto-return never double-navigates, sticker persistence after close/reopen, play-time limits spot check. v1.8.0 rows — Hub shows 12 tiles in a 5×3 grid (row 3: 2 tiles left-aligned, no clipping, tile_first_sounds icon distinct); First Sounds starts with a spoken word prompt on the first tap of a fresh load (iOS TTS gesture unlock); 6 rounds per play; each round shows exactly 4 letter cards with the target word spoken; correct letter tap → chime + letter pulse + spoken letter name + spoken word + progress dot; wrong letter tap → gentle bounce with no penalty and no progression loss; confusion guards hold in every round (no B/P or D/T pair together; no visually confusable family mix [C/G/O/Q, I/L/T, M/W] together); speaker replay button (~96px hit area) re-speaks the prompt and never crashes during the 3s win celebration; win after round 6 → confetti + rays + sticker (first completion only) + 3s auto-return with just-earned highlight; replay shows sticker already earned; parental hold-3s Back exits to Hub; SFX-off silences speech and SFX with visual-only play; reduced-motion respected
- **Result:** **all items passed on all 4 device classes** — iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) — executed 2026-08-08 against the live URL
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — v1.7.0 (2026-08-07)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.7.0 — replay/session bug fixes, gameplay depth, consistency pass)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** Carried v1.6.0 rows — Hub 11 tiles 5×3, sticker shelf + play-time arc, How Many? end-to-end, Play-Time Limits, sticker persistence, reduced-motion. v1.7.0 rows — Animal Trace: relaunch after a full session starts fresh at path 1 of 3 (no instant win), relaunch mid-session starts fresh with no crash, next waypoint pulses with a ring and visited dots light up green; Shape Sorter: after a completed 3-round session, relaunch fills progress dots again (no stale dots); Pattern Builder: 6 rounds per play (was 5), relaunch after win fills fresh progress dots, correct card bursts a splash at the gap; Word Match: playthrough leads with 3-letter words (easy first), correct card bursts a splash; Find the Letter: correct card bursts a splash; Word Builder: correct tile flies its letter into the slot and the tile dims into a ghost, duplicate-letter words (BALL) keep the tile tappable for the second use with a thunk, tiles render ~132px (above the 64px floor at phone FIT scale), speaker during the 3s win celebration doesn't crash; Musical Memory: no frog plays more than twice in a row, sequences of 5+ notes play at 480ms per note, replaying the sequence resets input so the first correct tap after a re-listen is judged right; Pop & Freeze: bubbles bounce at the visible edge (physics body matches the 96px bubble, no ~208px phantom wall), speaker during win celebration doesn't crash (all four speech games); Big vs Small: big/small boxes swap sides between plays; How Many: two rounds of each band show different target counts, partial last item rows are centered; Back-hold during auto-return never double-navigates (all games)
- **Result:** **all items passed on all 4 device classes** — iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) — executed 2026-08-07 against the live URL
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — v1.6.0 (2026-08-06)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.6.0 — Shape Sorter 18-shape multi-round, UI/UX hardening, TTS fixes, 142-asset SVG polish)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** Carried v1.5.0 rows — Hub shows 11 tiles in a 5×3 grid (no clipping, labels readable, sticker shelf + play-time arc fit); How Many? end-to-end — large spoken numeral at round start, 3 cards in rounds 1–2 and 4 cards (2×2) in rounds 3–6, correct tap flashes green with chime + cheer + progress dot and advances in ~0.7s, wrong tap wiggles with no penalty and no progression loss, win after 6 rounds → confetti + rays + sticker (first completion only) + 3s auto-return with just-earned highlight, replay shows sticker already earned, SFX-off silences the spoken number with visual-only play, parental hold-3s exits to Hub; Play-Time Limits — Settings → Profiles Play Time chip cycles Off/15/30/45/60, remaining-budget arc shows and turns warm at ≤5 min, 2s hourglass nudge before starting near the limit, Time's Up dims + locks tiles with moon badge and no mid-game cutoff, budget resets next day, per-profile isolation; sticker persistence after close/reopen; reduced-motion behavior. v1.6.0 rows — Shape Sorter: 18 distinct shapes with matching cutout slots, 3 rounds × 3 shapes per session, progress dots above the slots fill with a pop per round, round re-init after ~1.2s, win + sticker only after round 3, replay draws a fresh 9-shape session; Speaker replay buttons re-speak the prompt in Find the Letter / Find the Word / Build the Word / How Many? (Musical Memory replay shows the same icon); TTS speaks on the first tap of a fresh load (iOS unlock) with no dropped prompts; Visual pass — storybook tile icons are distinct per game, Baloo 2 rounded font renders everywhere, letters/numerals legible (system-font versions), stickers/tiles polished with no dashed placeholder artifacts; Settings readability (30–36px fonts, version footer under the title, pinch-zoom while open); PWA update path from v1.5.0 — update toast appears, Update now loads the new version, offline play still works after the update
- **Result:** **all items passed on all 4 device classes** — iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+) — executed 2026-08-06 against the live URL
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — UI/UX Hardening spot-check (2026-08-06)

- **Target:** local dev/build of the post-1.5.0 codebase (UI/UX Hardening track, archived at `conductor/archive/uiux-hardening_20260805/`)
- **Devices:** phone + tablet (landscape)
- **Checks:** all 11 Hub tiles show a distinct storybook icon (textless differentiators) with a smaller secondary label; Baloo 2 rounded font renders everywhere (no Courier); unearned sticker slots show dashed empty-slot outlines; Find the Letter target + cards render the letter SVG textures matching the Word games' letterforms; speaker replay buttons re-speak the prompt in Find the Letter / Find the Word / Build the Word / How Many? and Musical Memory's replay is the same icon; idle-attract chime is audible on a fresh load after any first touch; Settings fonts are larger (30–36px) with the version footer under the title (no install-row overlap) and pinch-zoom works while Settings is open; Preload shows the brand lockup; idle attract wiggles only two tiles; win sticker pops after the confetti; Shadow Match objects are slightly larger
- **Result:** all items passed
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — v1.5.0 (2026-08-05)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.5.0 — Play-Time Limits + Game 11 How Many?)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Checks:** Hub shows 11 tiles in a 5×3 grid (no clipping, labels readable, sticker shelf + play-time arc fit); How Many? end-to-end — large spoken numeral at round start, 3 cards in rounds 1–2 and 4 cards (2×2) in rounds 3–6, each card shows N copies of one item with distinct item types per round, correct tap flashes green with chime + cheer + progress dot and advances in ~0.7s, wrong tap wiggles with no penalty and no progression loss, win after 6 rounds → confetti + rays + sticker (first completion only) + 3s auto-return with just-earned highlight, replay shows sticker already earned, SFX-off silences the spoken number with visual-only play, parental hold-3s exits to Hub; Play-Time Limits — Settings → Profiles Play Time chip cycles Off/15/30/45/60, remaining-budget arc shows and turns warm at ≤5 min, 2s hourglass nudge before starting near the limit, Time's Up dims + locks tiles with moon badge and no mid-game cutoff, budget resets next day, per-profile isolation; sticker persistence after close/reopen; reduced-motion behavior
- **Result:** **covered by the v1.6.0 execution (2026-08-06)** — all carried rows passed on all 4 device classes against the live URL
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — v1.4.0 (2026-08-04)

- **Target:** local preview build of the v1.4.0 codebase (Multi-Kid Profiles, post-v1.3.0)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Result:** All Multi-Kid Profiles checks passed — Hub avatar chip top-left (≥96px touch target, textless), chip tap opens the profile picker without a parental hold, ≥96px avatar tiles with the active profile scaled up, switching profiles re-renders the sticker shelf instantly, overlay tap closes cleanly with no stale input lock, Settings → Profiles behind the 3-second hold, add profile from unused avatars only, "Profile limit reached" at 4 profiles, two-step delete confirmation (Cancel keeps, Delete removes with active-profile fallback), last profile deletion recreates the default, per-profile sticker isolation (each profile's shelf shows only its own stickers), persistence after close/reopen, automatic v1 → first-profile migration with no prompts, BGM/SFX settings shared device-level, all 10 games still play correctly
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — First Words (Games 9 & 10) (2026-08-03)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (First Words build, post-v1.1.0)
- **Devices:** tablet (iPadOS 15+) + phone (iOS 15+)
- **Result:** All First Words checks passed — Hub 10 tiles in 5×2 (no clipping, labels readable), Find the Word (2×2 word cards, picture + spoken prompt, correct chime/cheer/dot pop, gentle wrong-tap wiggle, no two cards share a first letter, 6 rounds → sticker + auto-return with just-earned highlight), Build the Word (slots + 6 letter tiles, left-to-right fill with settle pop + tick, wrong-tile wiggle, 3 words easy-first, word linger, 3 words → sticker + auto-return), SFX-off TTS silence + silent visual-only fallback, parental lock on both games' Back buttons, sticker persistence after close/reopen with no duplicates, reduced-motion behavior
- **Issues found:** none (no Critical/High/Medium/Low)

## Execution Record — v1.1.0 (2026-08-03)

- **Target:** live URL `https://aby-little-lab.ansyar-world.top/` (v1.1.0)
- **Devices:** iPad (iPadOS 15+), Android tablet (Android 10+), iPhone (iOS 15+), Android phone (Android 10+)
- **Result:** All sections A–G passed — PWA install (Android "Install App" + iOS "Add to Home Screen"), offline, TTS voice, settings & parental lock, mascot, performance targets (<3s boot, 60fps min 30, <150MB memory, <16ms touch, <50ms audio), accessibility (reduced motion), completion & audio regression
- **Issues found:** none (no Critical/High/Medium/Low)

## Target Devices

### Primary Target Devices
- **iPad** (any recent model, iPadOS 15+)
- **Android Tablet** (Samsung Galaxy Tab, Android 10+)
- **Fire tablet** (Amazon Fire OS with Silk; record the tested model and version)
- **iPhone** (any recent model, iOS 15+)
- **Android Phone** (any recent model, Android 10+)

### Secondary/Test Devices
- Older devices with limited resources
- Different screen sizes (7" to 12.9")
- Both WiFi and cellular connections

## Pre-Test Setup

### 1. Build and Deploy
```bash
# Build production version
pnpm run build

# Start a local server for same-device smoke tests
pnpm exec serve dist -l 3000
```

> **Secure-context requirement:** Use `http://localhost:3000` only for same-device smoke tests. For phone/tablet installation, service-worker, offline, and update checks, use an HTTPS private static host or HTTPS tunnel. A LAN `http://[your-ip]:3000` URL cannot register the service worker.

### 2. Device Preparation
- [ ] Clear browser cache and site data
- [ ] Ensure device is in landscape orientation
- [ ] Disable any ad blockers or content blockers
- [ ] Ensure stable internet connection for initial load

## Test Categories

### A. Installation and PWA Behavior

#### iOS (iPad/iPhone Safari)
- [ ] Open the HTTPS private-host or HTTPS-tunnel URL in Safari
- [ ] Open Settings (parental lock) and verify the install row shows "How to Install"
- [ ] Tap "How to Install" and verify the overlay shows Share → Add to Home Screen steps
- [ ] Follow the steps to add to home screen
- [ ] Verify app name appears as "Aby's Little Lab"
- [ ] Launch app from home screen
- [ ] Verify standalone mode (no browser UI)
- [ ] Verify fullscreen display where the platform supports it
- [ ] Record any remaining OS home/back/navigation bars as platform-controlled limitations
- [ ] Verify landscape orientation
- [ ] Close and reopen app
- [ ] Verify app loads from cache (offline ready)

#### Android/Chrome
- [ ] Open the HTTPS private-host or HTTPS-tunnel URL in Chrome
- [ ] Open Settings (parental lock) and verify the context-aware install row shows "Install App"
- [ ] Tap "Install App" and verify the browser install prompt appears
- [ ] Confirm the install and verify the app installs successfully
- [ ] After install, open Settings again and verify the install row is hidden (already installed)
- [ ] Launch app from home screen
- [ ] Verify standalone mode
- [ ] Verify fullscreen display where the platform supports it
- [ ] Record any remaining OS home/back/navigation bars as platform-controlled limitations
- [ ] Verify landscape orientation
- [ ] Close and reopen app
- [ ] Verify app loads from cache

### B. Core Functionality Testing

#### Boot Sequence
- [ ] App starts in landscape orientation
- [ ] Loading screen appears with progress bar
- [ ] Transitions smoothly to Hub screen
- [ ] No crashes or freezes during boot

#### Hub Screen
- [ ] All twenty-five game tiles are visible (7×4 grid) — each shows a distinct storybook icon above its label
- [ ] Tiles, labels, icons, and stickers enter with a staggered wave (40ms apart), not all at once
- [ ] Tiles gently breathe on an idle loop after entering (a 2.5% scale pulse)
- [ ] Sticker shelf shows all 25 stickers — 22px on a wide-grid tile, 30px on a paged tile: earned at full color with shimmer, unearned slots show dashed empty-slot outlines
- [ ] Just-earned sticker bounces in larger with a sparkle burst after auto-return; replaying an earned game shows no highlight
- [ ] Press and hold a game tile: it squishes and stays; release on the tile springs it back and starts the game; release off the tile does not navigate
- [ ] After ~25s idle, two tiles wiggle (rotating pick) and a soft two-tone chime plays, repeating every ~10s; any touch resets the timer
- [ ] Settings icon is accessible
- [ ] Touch targets are adequate (64×64px minimum)
- [ ] Protected controls (Settings, all twenty-five game Back buttons) plus the replay speaker glyph every game carries respond to taps near the visible control (96×96px hit areas — no precision tapping)
- [ ] The first tap on a game shows a brief loading cue (Professor Hoot with three pulsing dots) while that game's art chunk arrives, then the game opens — the tap is never a silent pause
- [ ] Professor Hoot mascot sits in the bottom-right corner: waves on load, cheers on a just-earned sticker, then bobs/blinks on the idle loop
- [ ] Mascot is touch-inert — tapping where Hoot stands still reaches the tile/control underneath

#### Hub Screen — Adaptive Paged Grid (narrow phones)
> **2026-10-22:** the rows in this block were verified on 2026-10-18 with 20 games, when the Hub paged to 2 pages. The Hub now holds 22 games, so it pages to 3 pages of 10 + 10 + 2; the rows that depend on the page count are unchecked and must be re-run.

- [ ] On narrow landscape phones the Hub pages to 3 pages of 10 tiles (10 + 10 + 5, the 25 games); effective tile touch targets stay ≥64px (after FIT scaling)
- [x] Textless page dots under the grid show the active page; dots are tappable
- [x] Horizontal swipe within the tile-grid region flips pages; touches outside the grid (mascot, settings hold-zone, profile chip, Back) never page
- [x] Fixed furniture (mascot, settings hold-zone, profile chip, play-time arc) occupies identical positions on every page; the sticker shelf stays attached to its tile
- [x] Idle attract wiggles only visible tiles; paging is kid-initiated
- [x] Page resets to page 1 on scene re-entry
- [x] Page-slide transition is reduced-motion-aware (instant/short under OS reduced motion)
- [x] On tablets/wide screens the Hub remains the single 7×4 grid with no paging UI (byte-identical behavior)

#### Game 1: Shape Sorter
- [ ] Game loads correctly
- [ ] Shapes are visible and recognizable
- [ ] Drag and drop works smoothly
- [ ] Matching detection works correctly
- [ ] Success feedback (chime + bounded splash/ray) works and disappears promptly
- [ ] Error feedback (gentle animation) works
- [ ] Juice: shape lifts (1.1× + slight tilt) on drag start and restores on release
- [ ] Juice: drop zone pulses a soft outline while dragging over it
- [ ] Juice: correct drop snaps to slot with a settle tween (no teleport)
- [ ] Juice: dropping on empty floor bounces back silently (no incorrect SFX)
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion

#### Game 2: Animal Trace-and-Connect
- [ ] Game loads correctly
- [ ] Dotted paths are visible
- [ ] Touch tracing works smoothly
- [ ] The next waypoint pulses with a ring (clear "where next?" cue) and visited dots light up in success green
- [ ] Connection detection works
- [ ] Success/error feedback works
- [ ] Juice: animal hops with a small arc between waypoints
- [ ] Juice: food wiggles when the path is completed
- [ ] Juice: progress dot pops with a scale bounce on completion
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion

#### Game 3: Pop & Freeze!
- [ ] Game loads correctly
- [ ] Bubbles appear and move
- [ ] Bubbles bounce at the visible screen edge (physics body matches the 96px bubble — no phantom wall ~208px short of the edge)
- [ ] Touch to pop works
- [ ] Sleeping animal bubbles cannot be popped
- [ ] Score tracking works
- [ ] Success/error feedback works
- [ ] Juice: popping emits small droplet circles that fade out and disappear
- [ ] Juice: sleeping-animal decoys breathe gently (scale pulse loop)
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion

#### Game 4: Shadow Match
- [ ] Game loads correctly
- [ ] Objects and shadows are visible
- [ ] Drag and drop works
- [ ] Matching detection works
- [ ] Success/error feedback works
- [ ] Juice: object lifts (1.1× + slight tilt) on drag start and restores on release
- [ ] Juice: shadow slot pulses while dragging over it
- [ ] Juice: on correct drop the silhouette stamps (pulse + brief flash) and the object dims
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion

#### Game 5: Musical Memory Simon
- [ ] Game loads correctly
- [ ] Frog notes are visible
- [ ] Sequence playback works
- [ ] No frog plays more than twice in a row; sequences of 5+ notes play at the faster 480ms per-note pace
- [ ] Replaying the sequence resets input — the first correct tap after a re-listen is judged right
- [ ] Touch input works
- [ ] Sequence length increases correctly
- [ ] Audio plays correctly
- [ ] Success/error feedback works
- [ ] Juice: tapped frog emits an expanding ripple ring that fades out
- [ ] Juice: lily pads drift gently up and down
- [ ] Juice: progress dot pops with a scale bounce on round success
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion

#### Game 6: Big & Small
- [ ] Game loads correctly
- [ ] Toys of different sizes appear
- [ ] Drag and drop works
- [ ] Size sorting works correctly
- [ ] Success/error feedback works
- [ ] Juice: toy lifts (1.1× + slight tilt) on drag start and restores on release
- [ ] Juice: box drop zone pulses while dragging over it
- [ ] Juice: on correct drop the toy shrinks into the box and the lid wiggles
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion

#### Game 7: Pattern Builder
- [ ] Game loads correctly
- [ ] 4 slots (3 filled shapes + clearly marked empty gap) and 3 answer cards are visible
- [ ] Pattern shapes are recognizable (reuses the Shape Sorter shape SVGs)
- [ ] Tapping the correct card snaps the shape into the gap with a settle tween + chime
- [ ] Progress dots fill one per round; 6 rounds complete the game (v1.7.0 — was 5)
- [ ] Tapping a wrong card wiggles it gently with no penalty and no progression loss
- [ ] Cards/slots exceed the 64px minimum touch target
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion (auto-return ~3s)

#### Game 8: Find the Letter (Alphabet Recognition)
- [ ] Game loads correctly
- [ ] A large target letter (rendered from the letter SVG texture, ~200px glyph) appears top-center and its name is **spoken aloud** (device TTS voice present); the speaker button re-names it on demand
- [ ] 4 uppercase letter cards are visible (160px each, letter glyphs from the letter SVG textures — exceed the 96px ideal touch target)
- [ ] Letters are distinguished by shape only (identical fill/stroke styling — no color-as-cue)
- [ ] Tapping the correct card plays the chime, Professor Hoot cheers, and the progress dot pops; next round starts in ~0.7s
- [ ] The correct card bursts a small splash at the tap point (v1.7.0)
- [ ] Tapping a wrong card wiggles it gently with no penalty and no progression loss
- [ ] TTS is silent when the SFX toggle is off; on devices with no speech voice the game plays fully visually with no error
- [ ] 6 rounds complete the game; sticker awarded on first completion
- [ ] Returns to Hub after completion (auto-return ~3s)

#### Game 9: Find the Word (Sight-Word Recognition)
- [ ] Game loads correctly
- [ ] A picture prompt (~180px) appears top-center and the word is **spoken aloud** (device TTS voice present)
- [ ] 4 word cards are visible in a 2×2 grid, each composed of the word's letters (~80px/letter, min 160px tall — exceed the 96px ideal touch target)
- [ ] Tapping the correct card plays the chime, Professor Hoot cheers, and the progress dot pops; next round starts in ~0.7s
- [ ] The playthrough leads with 3-letter words (easy first — five 3-letter rounds then one 4-letter round)
- [ ] The correct card bursts a small splash at the tap point (v1.7.0)
- [ ] Tapping a wrong card wiggles it gently with no penalty and no progression loss
- [ ] No two cards in a round start with the same letter (pre-reader first-letter matching works)
- [ ] TTS is silent when the SFX toggle is off; on devices with no speech voice the game plays fully visually with no error
- [ ] 6 rounds complete the game; sticker awarded on first completion
- [ ] Returns to Hub after completion (auto-return ~3s)
- [ ] New-pool words spot check: OWL (Hoot picture), SUN, HAT, BUG, DUCK appear across playthroughs with correct prompt art at ~180px (no missing-texture boxes)
- [ ] Replay check: after winning, re-entering the game keeps cards tappable (input-lock regression fixed)

#### Game 10: Build the Word (Spelling)
- [ ] Game loads correctly
- [ ] A picture prompt (~180px) appears top-center and the word is **spoken aloud** (device TTS voice present)
- [ ] One empty slot (120px) per letter of the word plus 6 letter tiles (~132px, above the 64px floor at phone scale) are visible
- [ ] Letter tiles include the word's letters plus 2–3 distractor letters not in the word
- [ ] Tapping the correct letter flies it into the next empty slot (left-to-right) with a soft tick; the tile dims into a ghost (v1.7.0)
- [ ] Duplicate-letter words (BALL) keep the tile tappable for the second use — a fresh copy settles into the slot and the tile thunks instead of ghosting early
- [ ] Tapping a wrong letter wiggles it gently with no penalty and no progression loss
- [ ] A finished word plays the chime + Hoot cheer, lingers ~1.2s, then the next word appears (3 words per playthrough, easy-first)
- [ ] TTS is silent when the SFX toggle is off; on devices with no speech voice the game plays fully visually with no error
- [ ] Sticker awarded on first completion
- [ ] Returns to Hub after completion (auto-return ~3s)
- [ ] New-pool words spot check: DUCK/BEAR/BONE/STAR/DRUM render with correct prompt art at ~180px and spell with the usual 6 tiles
- [ ] Replay check: after winning, re-entering the game keeps tiles tappable (input-lock regression fixed)

#### Games 11–20: How Many?, First Sounds, More or Less, Odd One Out, Color Match, Add It Up, Take Away, Memory Match, Decode It, Number Order
- [ ] Each game loads correctly from its lazy chunk with no console errors
- [ ] Each game completes a full 6-round playthrough with correct-answer feedback (chime + flash + mascot cheer + progress dot pop)
- [ ] Wrong taps give gentle no-penalty feedback (wiggle/nod) in every game
- [ ] First-completion sticker awarded once per game; replay shows no duplicate award
- [ ] Each game returns to the Hub after completion (~3s auto-return)
- [ ] All card/answer touch targets stay ≥64px on the narrow phone (after FIT scaling)
- [ ] Number Order's board behaves as the shared drag-board rows below describe

#### Game 21: Feelings Faces
- [ ] Game loads correctly from its lazy chunk with no console errors
- [ ] The rule line and its replay glyph are shown; the rule is spoken once, on the child's first interaction
- [ ] The three face cards for the round are visible and recognizable
- [ ] Tapping the face the rule asks for advances the round; a wrong face gives a gentle no-penalty wiggle and a nod
- [ ] A full 6-round playthrough completes with correct-answer feedback (chime + flash + mascot cheer + progress dot pop)
- [ ] The not-quite cue plays after the game's own reaction, not over it
- [ ] Sticker awarded on first completion; the Hub shelf shows the Feelings Faces sticker
- [ ] Returns to Hub after completion (auto-return ~3s)

#### Game 22: Story Order
- [ ] Game loads correctly from its lazy chunk with no console errors; the story-panel art arrives with the game chunk, not with the boot shell
- [ ] The three ordinal slots and the shuffled tray are visible; every panel is distinguishable
- [ ] A panel lifts and tilts on drag start and snaps into a slot on a correct drop
- [ ] A wrong order leaves every panel exactly where the child put it and re-opens the board for one more try — no bounce-home, no penalty
- [ ] The strip validates only when all three slots are filled
- [ ] A full 6-round playthrough completes with correct-answer feedback (chime + flash + mascot cheer + progress dot pop)
- [ ] Sticker awarded on first completion; the Hub shelf shows the storybook sticker
- [ ] Returns to Hub after completion (auto-return ~3s)

#### The shared drag board (Number Order and Story Order)
- [ ] A placed card can be swapped with the card in another slot — the occupant slides over and both cards stay tappable
- [ ] A tap on a placed card withdraws it back to its source row; a slightly wobbly tap still counts as a tap
- [ ] The two games keep their own wrong-answer behaviour: Number Order bounces the card home, Story Order leaves the strip where it is and re-opens it
- [ ] A drop on empty floor bounces silently (no incorrect SFX) in both games

### C. Cross-Game Features

#### Sticker System
- [ ] Stickers persist after app close/reopen
- [ ] Shelf shows all earned stickers at full color and dashed empty-slot outlines for unearned ones
- [ ] Shelf updates in real-time (just-earned highlight appears on the auto-return visit)
- [ ] No duplicate stickers awarded

#### Settings
- [ ] BGM toggle works (on/off)
- [ ] SFX toggle works (on/off)
- [ ] Settings persist after app close/reopen
- [ ] Settings affect audio playback
- [ ] Version footer shows the deployed version (e.g., `v1.0.0`) under the title (clear of the install row) and is not tappable
- [ ] Settings text is readable on a phone (30–36px fonts) and pinch-zoom works while the panel is open
- [ ] "Reset Progress" row opens the "Reset all stickers?" confirm modal; Cancel closes it without changes
- [ ] Reset clears every sticker (Hub shelf dims immediately), preserves BGM/SFX settings, and the row shows "Progress cleared"
- [ ] Reset persists after app close/reopen (stickers stay cleared, settings stay unchanged)
- [ ] Learning Progress lists all 25 games in five pages of 6 + 6 + 6 + 6 + 1, each row showing the game's own name and tile icon, its play count and its accuracy bar; the footer counts the pages (1 / 5 … 5 / 5) and the chevrons step one page at a time, dimming at the first and last page rather than wrapping

#### TTS Voice Selection (v1.12.0 candidate)
- [ ] Voice row shows "Voice: Default (device)" on a fresh install (no stored preference)
- [ ] Tapping the voice chip cycles through installed voices (all languages listed, no en-US gate) and wraps back to "Default (device)"
- [ ] Long voice names are truncated in the chip (readable, no overflow)
- [ ] "Preview" button speaks "Hi! I can talk." with the currently selected voice when SFX is on
- [ ] "Preview" is silent when the SFX toggle is off (parity with prompt speech)
- [ ] Selected voice persists after app close/reopen (device-level, shared across profiles)
- [ ] Choosing "Default (device)" restores the browser-default voice
- [ ] Games that speak (Find the Letter, Find the Word, Build the Word, How Many?, First Sounds, More or Less, Odd One Out) use the selected voice
- [ ] When the stored voice no longer exists on the device, speech falls back to the default silently (no error, no visual regression)
- [ ] Voice chip + preview buttons are ≥64px touch targets (panel is parental-gated; no accidental taps)

#### Parental Lock
- [ ] Hold-for-3-seconds mechanism works on Hub Settings and every game Back control
- [ ] Circular progress ring fills during the hold and disappears on release/cancel/completion
- [ ] Settings/exit menu appears exactly once after a completed hold (no duplicate triggers)
- [ ] Early release, pointer leaving the control, and pointer cancel never trigger the action
- [ ] No accidental triggers during gameplay
- [ ] No ring artifacts remain after a cancelled hold or after leaving the scene

#### Mascot Companion
- [ ] Hoot appears in the same bottom-right corner on the Hub and in all twenty-five games (consistent placement, behind gameplay z-order)
- [ ] Hoot cheers on correct actions in every game (pose swap + bounce; bigger cheer + sparkle ring on win)
- [ ] Hoot nods on incorrect actions (Shape Sorter, Pop & Freeze, Shadow Match, Musical Memory, Big & Small, Pattern Builder, Find the Letter, Find the Word, Build the Word, How Many?, First Sounds, More or Less, Odd One Out, Color Match, Add It Up, Take Away, Memory Match, Decode It, Number Order, Feelings Faces, Story Order, Robot Path, Fix-It Machine, Repeat Machine — every game except Animal Trace, which has no incorrect path)
- [ ] Rapid correct taps: Hoot finishes gracefully — no stuck pose, no runaway bounce (in-flight cheer retired)
- [ ] Hoot disappears when leaving a scene and never lingers into the next scene

### D. Offline Testing

#### After Initial Online Load
- [ ] Turn off WiFi and cellular data
- [ ] Relaunch app from home screen
- [ ] Verify app loads from cache
- [ ] Verify all games are playable
- [ ] Verify audio works offline
- [ ] Verify stickers persist offline
- [ ] Verify settings persist offline

#### Service Worker Updates
- [ ] Make a small code change
- [ ] Rebuild and redeploy
- [ ] Refresh the app while online
- [ ] On the Hub, verify the "New version ready!" toast appears
- [ ] Tap "Update now" and verify the new version loads
- [ ] Tap "Later" and verify the app keeps running on the old version
- [ ] Verify no data loss during update
- [ ] On first successful SW install, verify the "Ready to play offline!" toast appears

### E. Performance Testing

#### Boot Time
- [ ] Measure time from launch to Hub screen
- [ ] Target: < 3 seconds
- [ ] Note any delays or freezes

#### Frame Rate
- [ ] Play each game for 2 minutes
- [ ] Monitor frame rate (target: 60fps, min 30fps)
- [ ] Note any frame drops or stuttering

#### Memory Usage
- [ ] Monitor memory usage during gameplay
- [ ] Target: < 150MB
- [ ] Check for memory leaks after extended play

#### Touch Responsiveness
- [ ] Test touch latency during gameplay
- [ ] Target: < 16ms
- [ ] Note any delayed responses

#### Audio Latency
- [ ] Test audio response time
- [ ] Target: < 50ms
- [ ] Note any audio delays

### F. Accessibility Testing

#### Reduced Motion
- [ ] Enable "Reduce Motion" in device settings
- [ ] Scene transitions are shortened (~40%) with no harsh flashes
- [ ] Win celebration renders simplified (6 rays, no confetti) and completes normally
- [ ] Gameplay tweens (bounce-backs, bubble pop, wake wobble, frog bounce, sticker pops) are shorter and gentler
- [ ] Juice under reduced motion: drag lift is 1.05× with no tilt; snaps/bounces shorter; stamp/dim/box reactions gentler
- [ ] Juice under reduced motion: animal hops straight and faster; food wiggle and dot pops gentler
- [ ] Juice under reduced motion: pop droplets smaller/faster; sleeping-animal breathing loop is disabled
- [ ] Juice under reduced motion: ripple rings smaller/faster; lily pad drift is disabled
- [ ] Press feedback (squish) on Back/Replay/Settings/Hub tiles is disabled
- [ ] Hub entrances fade without scale; no bob, wiggle, sparkle, or burst; idle attract plays chime only
- [ ] Mascot under reduced motion: no idle bob/blink; reactions are pose swaps / gentle wave-nod without bounce or sparkle
- [ ] Game functionality remains intact — every game still reachable and completable
- [ ] Verify no flashing or excessive movement

#### Visual Clarity
- [ ] Test in bright sunlight conditions
- [ ] Test in low-light conditions
- [ ] Verify all elements are clearly visible
- [ ] Verify color contrast is adequate

### G. Completion and Audio Regression Checks
- [ ] On the first valid Hub interaction, BGM starts when enabled
- [ ] BGM continues when moving between Hub and games
- [ ] BGM and SFX settings persist after closing and reopening the app
- [ ] SFX feedback remains synthesized and no removed SFX MP3 URL is requested
- [ ] Two different games sound different: the correct, incorrect and win cues each carry their own game's identity (pitch, timbre, tempo), so a parent can tell the games apart with their eyes shut — and the win cue stays inside 300–800 ms
- [ ] The not-quite cue plays after the game's own reaction, not over it
- [ ] Every navigation path (boot → hub, hub → game, game → hub) plays the crossfade transition
- [ ] Each of the twenty-five games shows at most one short splash/ray for a success or completion action
- [ ] All twenty-five games play the shared win celebration (rays + confetti) on completion, which cleans itself up; the first-time sticker reveal pops after the confetti (~400ms), not on top of it
- [ ] Back, Replay, Settings, and Hub tile controls squish on press and spring back on release
- [ ] No completion effect remains on screen or obscures the next interaction
- [ ] Reduced-motion mode disables or simplifies the splash/ray

## Test Documentation

### For Each Device, Record:

1. **Device Information**
   - Device model
   - Operating system version
   - Browser version
   - Screen size

2. **Test Results**
   - Pass/Fail for each category
   - Any issues encountered
   - Workarounds applied

3. **Performance Metrics**
   - Boot time
   - Frame rate observations
   - Memory usage
   - Touch latency
   - Audio latency

4. **Issues Found**
   - Issue description
   - Steps to reproduce
   - Expected vs actual behavior
   - Severity (Critical/High/Medium/Low)

## Issue Severity Levels

### Critical
- App crashes or freezes
- Core functionality broken
- Data loss or corruption

### High
- Major feature malfunction
- Significant performance issues
- Accessibility barriers

### Medium
- Minor feature issues
- Cosmetic problems
- Non-critical performance issues

### Low
- Typos or minor UI issues
- Edge case problems
- Enhancement requests

## Sign-Off

After completing all tests:

- [x] All Critical issues resolved
- [x] All High issues resolved or documented
- [x] Medium issues documented for future release
- [x] Low issues documented for future release
- [x] Performance targets met
- [x] Accessibility requirements met
- [x] Release documentation complete

**Tester:** Ansyar (mansyar)
**Date:** 2026-08-04
**Device:** iPad, Android tablet, iPhone, Android phone (see Execution Record)
**Overall Status:** PASSED — all items verified
