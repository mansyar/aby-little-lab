# Review — 20261212-watch-me-wave-two

- **Track:** `20261212-watch-me-wave-two` (Watch Me demo + caption fallback, wave two)
- **Diff reviewed:** `b5c3239c7eecb2f4de6420b14f3db92a40cddd93..HEAD` (HEAD `e1320f78` at review start)
- **Role:** Conductor reviewer (read-only; this file is the sole write)
- **Verdict:** **PASS-WITH-NOTES** — no blocking findings. One Medium accepted-deviation note (Musical Memory caption N/A) and four Low notes, none requiring code changes before merge.

## Reviewer checks run

`pnpm verify` at HEAD `e1320f78`: **exit 0**.

- Biome: clean (436 files).
- `tsc --noEmit` (app + e2e): clean.
- Tests: **188 files / 4094 tests passed** (matches the refreshed docs counts).
- Build + bundle guard: shell entry **191.8 kB ≤ 200 kB** (NFR-1 pass).
- Module-size guard: pass (13 warnings only; `WatchMeDemo.ts` 563 lines, under the 600 fail threshold after the glyph split).
- Texture, PWA, and docs validators: pass.

`git status` was clean before and after the verify run (build output is ignored).

## Requirements coverage

Spec numbering stands (captions FR-3, guard FR-4, AC-5 verifies FR-4). The plan/phase-5 numbering drift is flagged in `verification/integrated.md:47-49` and recorded as Low finding L-4 below; it does not affect traceability because integrated.md uses spec numbering throughout.

| ID | Requirement | Evidence | Status |
|----|-------------|----------|--------|
| FR-1 | All 25 demo-wired games keep RM-24 semantics: silent first-round autoplay only when sound-off or settled-unavailable (never voiced/pending), persistent textless glyph, any tap ends + is consumed, reduced-motion static form | `WatchMeDemo.ts` gate (below); per-scene behavioural cases in `watchMeDemoScenes.test.ts` for all 25 ids; three-way coverage guard at `watchMeDemoScenes.test.ts:1359-1372` | Pass |
| FR-2 | Each wave-two game demos its real gesture: drag/trace paths (ShapeSorter, AnimalTrace, Story, Number), next-correct-step taps (WordBuilder, MemoryMatch twin, RobotPath prefix, FixIt tray, Repeat dealt action), enable-only choice scans (PatternBuilder, DecodeIt), visual-only frog (MusicalMemory), first poppable (PopFreeze) | Phase 2–4 accessors audited in code (see Code audit); behaviour tests green in reviewer verify run | Pass |
| FR-3 | Caption in every narrator scene reusing the exact spoken string; voiced sessions unchanged | `GameSceneBase.ts` helper + 9 prompt-scene `captionGuidance()` overrides + WordBuilder; `captionFallbackScenes.test.ts` registry coverage over all 25 ids incl. explicit Musical Memory N/A (`:514`) | Pass, with Medium note M-1 (Musical Memory paints nothing by recorded design) |
| FR-4 | Guard proves 25/25 demo + caption wiring; no stale 12-game expectation | `watchMeDemoScenes.test.ts:1298-1372` three-way equality (behavioural ids == EXPECTED_WIRED == `WATCH_ME_DEMO_GAME_IDS` == registry, no duplicates, `noGlyphGameIds()` empty) | Pass (see Low L-3 on guard construction) |
| FR-5 | Original 12 unchanged; no narration, scoring, adaptive, or content change | Diff audit: original-12 scenes gain only caption overrides / boundary refresh calls; prompt strings reused verbatim; no logic, scoring, or content files touched | Pass |
| AC-1 | Gesture forms: tap, waypoint path (press-move-release), trace remainder | `WatchMeDemo.play` / `playPath`; `watchMeDemoGlyph.ts` path-preferred replay with point fallback | Pass |
| AC-2 | Per-scene silent/voiced/pending triggers for the 13 wave-two games | Behavioural tables in `watchMeDemoScenes.test.ts`, green in reviewer verify run | Pass |
| AC-3 | Glyph replays current target; no-op while playing/transitioning/destroyed | `watchMeDemoGlyph.ts:187-228` (`tryReplay`), attach-replaces at `:158-177` | Pass |
| AC-4 | Captions: silent paints exact guidance, cleared/flipped at round boundaries, voiced paints none | `GameSceneBase.ts:200-238`; `captionFallbackScenes.test.ts` silent/voiced/advance cases for prompt, static-rule, WordBuilder, Feelings Faces, and Musical Memory | Pass (M-1) |
| AC-5 | Coverage guard green at 25 under spec numbering | Guard above; integrated.md uses spec numbering | Pass |
| AC-6 | Reduced-motion forms per gesture | Static pulse branches in `WatchMeDemo` (tap form and path form final-point pulse, no x/y travel tweens); reduced-motion cases in demo tests | Pass |
| AC-7 | `pnpm verify` green | Reviewer-run at HEAD `e1320f78`: exit 0 (evidence above) | Pass |
| NFR-1 | Bundle ≤ 200 kB | Reviewer verify: shell entry 191.8 kB | Pass |
| NFR-2 | No persisted-state/settings change | Diff contains no storage-schema or settings changes | Pass |
| NFR-3 | Demo never traps input or points at destroyed objects on round change/shutdown; pending never silent | `stop()` at round teardown in audited scenes; consume-first handlers; pending handling in gate (below) | Pass |

## Code audit

### RM-24 silent-autoplay gate

- `isSpeechSilent()` (`WatchMeDemo.ts:93-95`) is true only when SFX is off or settled voice availability is `"unavailable"`; `"pending"` is never silent.
- `checkSilentAutoplay()` returns early on destroyed/fired/first-answer/playing/no-target/voiced-pending, and an unusable target leaves the gate armed (no latch) so a later check or voice flip can still fire.
- The voice-flip subscription only re-checks on an `"unavailable"` flip (`WatchMeDemo.ts:409-413`); `beginRun()` latches `silentAutoplayFired` and unsubscribes, so the demo cannot repeat or restart from a flip; `notifyFirstAnswerGiven()` closes the gate permanently for the entry.
- Path-vs-point preference is guarded both ways: usable path wins, null/throwing path falls through to the point tap; `resolveWatchMeDemoPoint`/`resolveWatchMeDemoPath` are fully defensive (try/catch, finite-coordinate checks, defensive copies).

### Tap consumption order

Every audited answer surface consumes first, then checks locks, then notifies:

- Shared base: `ChoiceRoundScene.handleChoice` (`:349`) and `resolveWholeRound` (`:372`) call `tryConsumeTap()` before the correctness test (whose per-scene implementations may have side effects) and before `notifyFirstAnswerGiven()`.
- Custom handlers verified individually: RobotPath `place`/`removeAt`/`run`, FixIt `tapCard`/`tapCandidate`/`run`, RepeatMachine `tapAction`/`tapCount`/`run`, MemoryMatch `handleTap`, MusicalMemory `handleFrogTap` (`:314`), PopFreeze `handleTap`, WordBuilder `handleTile`, ShapeSorter `handleBoardDrop`, AnimalTrace scene `pointerdown`.
- Guidance-only branches do not close the gate: RobotPath/FixIt empty-strip `Go` and RepeatMachine invalid-program `Go` speak the rule and return without `notifyFirstAnswerGiven()`, but `tryConsumeTap()` still runs first (FixIt `run()`, `FixItMachineScene.ts:337`, before the empty-tape branch at `:342-345`), so a demo-playing tap is consumed even there.
- Drag boards include `watchMeDemo.isPlaying` in `isLocked` (StoryOrder, NumberOrder, ShapeSorter), and validation entry points re-check `tryConsumeTap()` via `resolveWholeRound`/`handleBoardDrop`.
- AnimalTrace registers its scene `pointerdown` before the demo listener; a consumed press clears pointer state so move/up cannot trace or tap-advance. `checkProximity` notifies only when progress actually advances.

### Glyph exclusivity

- `WatchMeDemoGlyph.tryReplay()` (`watchMeDemoGlyph.ts:187-228`) is a strict no-op while a demo is playing, during a round transition, with no attached glyph, or after destroy; it never restarts a playing demo and never answers.
- `attach()` destroys any previous glyph before creating the new one; `WatchMeDemo.destroy()` destroys glyph and hand and unsubscribes voice flips.
- The glyph is an interactive image at the top-right inset (64 px), depth above the demo hand; in ChoiceRound scenes its `getTarget`/`getPath` reads are the same live providers used by autoplay, guarded by `watchMeDemoIsTransitioning()`.

### Reduced motion

- Tap form: static scale pulse at the point, no travel (`showTapAt` reduced branch).
- Path form: hand appears at the final waypoint with pulse + fade and **no x/y tweens** (`playPath` reduced branch). This matches the spec's "static pulse at target" for the path form; intermediate waypoints are intentionally collapsed under reduced motion.
- Scene-level motion (wrong-answer wiggles, tile tweens, flip tweens) is untouched by this track (FR-5).

### Caption paint/clear boundaries

- `GameSceneBase.createRoundNarrator()` (`:175-186`) injects the shared caption `onChange` **only when the caller omits `caption`**; Feelings Faces' custom scenario caption is preserved and never double-painted.
- `applyCaptionFallback()` clears first, then paints only when captioning and guidance text exists (`:200-218`); default `captionGuidance()` returns `null` (`:195-197`) so static-rule scenes never duplicate their always-written rule line.
- `refreshCaptionFallback()` (`:231-238`) re-reads the narrator decision at round boundaries and paints/clears to match; it is called before the round speaks in `ChoiceRoundScene.renderRound()` (after `clearRound()`, before `buildRoundContent()`), in standalone `initRound`/`renderPair`/`renderRound`/`playSequence` sites, and WordBuilder's `renderRound()`.
- Teardown clears: base and Story/Number `clearRound()` overrides call `clearCaptionFallback()` first; `createRoundNarrator` clears before replacing the narrator; `GameSceneBase.init()` registers a shutdown clear. `RoundNarrator.refreshCaptionFallback()` is deliberately silent (no re-entrant speak), and its `voiceschanged` flip path repaints via `onChange` reading the *current* round's guidance, so a mid-round settle cannot paint a stale string.
- Prompt-scene overrides return the exact spoken string from round data (target letter/word/number word/mode/color name/odd item), evaluated at paint time from `rounds[roundIndex]`/`words[wordIndex]`, so boundary flips show the new round's guidance — proven by the advance cases in `captionFallbackScenes.test.ts`.

### Style (conductor/code_styleguides/typescript.md)

Diff scan of production additions: no `var`, no `: any`/`as any`, no `#private`, no `namespace`, no default exports, no `public` modifiers; the only `as` in additions is `as const`. New identifiers follow CONSTANT_CASE/lowerCamelCase conventions; new public surface carries JSDoc. Biome is green over the whole tree in the reviewer verify run. No style findings.

## Findings

| Severity | File:line | Issue | Evidence | Fix |
|----------|-----------|-------|----------|-----|
| Medium (accepted deviation, non-blocking) | `src/scenes/MusicalMemoryScene.ts` (playSequence/caption path); `src/scenes/GameSceneBase.ts:195-197` | M-1: Musical Memory paints no caption in silent sessions. There is no spoken string to reuse (guidance is the played melody, itself inaudible with sound off), so FR-3 is satisfied only as tracked `isCaptioning` state with nothing painted; the silent demo shows the first frog only. | Recorded N/A at `captionFallbackScenes.test.ts:496-514`; phase-5 evidence; spec forbids inventing copy and anticipates the visual-only demo tap. | None this track (any written cue needs approved copy — future track if desired). |
| Low | `conductor/tracks/20261212-watch-me-wave-two/verification/phase-4.md:34` | Evidence misstates FixIt gate order: "(the run gate fires after the empty-tape branch)". | Code consumes first: `FixItMachineScene.ts:337` `tryConsumeTap()`, empty-tape branch at `:342-345`. Code is correct; prose is wrong. | Correct the sentence in a docs pass. |
| Low | `src/scenes/MusicalMemoryScene.ts:358-363` | `handleReplay()` has no `tryConsumeTap()` guard: a speaker tap while a demo plays both ends the demo (via `playSequence()` stop) and restarts the sequence, rather than being fully swallowed as FR-1's "any tap consumed" strictly reads. The answer surface (`handleFrogTap`, `:314`) is correctly gated and no score/answer can result. | `handleReplay` body at `:358-363`; frog tap gate at `:314`. | Optional: add `if (this.watchMeDemo?.tryConsumeTap()) return;` at the top of `handleReplay` for strict parity. |
| Low | `src/__tests__/scenes/watchMeDemoScenes.test.ts:1349-1351` | `wiredGameIds()` derives the "proven" set from the test tables' id lists rather than runtime observation, so the guard's set equalities are partly tautological; the real proof is that every table entry's behavioural tests pass. | `:1331-1351` construction; reviewer verify run green (188 files / 4094 tests). | None required; pattern inherited from RM-24. Note only. |
| Low | `conductor/tracks/20261212-watch-me-wave-two/verification/integrated.md:47-49` | FR-numbering drift flagged but unresolved: phase-5.md cites captions as "FR-4 / AC-5" and adds a nonexistent "C-3" row vs spec FR-3 captions / FR-4 guard. | integrated.md:47-49 (self-flagged). | Align phase-5/plan cross-references in a docs pass. |

No Critical or High findings. No `as`/`any`/`#private`/`public` style violations in production additions (see Style above).

## Deviations audit

| Deviation | Verdict | Rationale |
|-----------|---------|-----------|
| Settled-voice test stubs across phases (demo harness + per-scene flow tests stub voice `"available"`) | **Acceptable** | Production trigger paths (silent/voiced/pending) are proven by the dedicated demo harness (`watchMeDemoScenes.test.ts`, incl. pending-never-fires cases); stubs in pre-existing flow tests only preserve those tests' original intent under jsdom, where unset voice reads `"unavailable"` and the now-correct autoplay legitimately consumes first taps. The caption harness's hoisted mock (`captionFallbackScenes.test.ts:26-46`) models all three states explicitly. |
| `phaserMock` container position fix | **Acceptable** | Test-only; mirrors the existing image/circle `positionFromArgs` handling in `src/__tests__/helpers/phaserMock.ts`. Production Phaser containers always carry x/y, so no production behaviour is masked. |
| PopFreeze finite-position fallback | **Acceptable** | `PopFreezeScene.ts:208-209` falls back to spawn `config.x/y` only when the live object's x/y is non-finite (mock physics image in tests); real physics bodies are always finite. The demo point remains on-screen and the accessory is otherwise read-only. |
| Caption wiring shape: `GameSceneBase` helper injection + MusicalMemory N/A | **Acceptable, with Medium note M-1** | Injection only when the caller omits `caption` preserves Feelings Faces' custom caption with no double-paint; default-null guidance avoids duplicating always-written static rules while the narrator still tracks/suppresses announce correctly. MusicalMemory N/A is explicit and tested (`captionFallbackScenes.test.ts:496-514`); inventing copy was out of scope. |
| Module-size split (`watchMeDemoGlyph.ts` extracted from `WatchMeDemo.ts`) | **Acceptable** | Behaviour-preserving extraction: `WatchMeDemo` delegators/re-exports keep the public surface, `watchMeDemo.test.ts` untouched, glyph semantics read-verified. Reviewer verify: module guard passes (`WatchMeDemo.ts` 563 lines, warn-only). |
| Pre-review docs-count refresh (commit `303647d6`, 8 sites) | **Acceptable** | Counts (188 files / 4094 tests) match the reviewer-run `pnpm verify` at HEAD exactly; docs validator passes. |

## Required fixes

**None blocking.** Optional, non-blocking follow-ups:

1. Correct the FixIt gate-order sentence in `verification/phase-4.md:34`.
2. Optionally add the `tryConsumeTap()` guard to `MusicalMemoryScene.handleReplay()` (`MusicalMemoryScene.ts:358`) for strict FR-1 parity.
3. Align FR cross-references in plan/phase-5 docs with spec numbering (captions FR-3, guard FR-4).
4. If a future track approves written copy for Musical Memory, paint it via the existing `captionGuidance()` hook and remove the N/A exemption.

## Verdict

**PASS-WITH-NOTES.** FR-1…FR-5, AC-1…AC-7, and NFR-1…NFR-3 are covered by evidence independently re-verified at HEAD (`pnpm verify` exit 0: Biome, types, 188 files / 4094 tests, bundle 191.8 kB ≤ 200 kB, module-size/texture/PWA/docs guards). All six recorded deviations are acceptable as audited above; the Medium Musical Memory caption note is a by-design, explicitly recorded N/A forced by the no-new-copy scope, not an implementation defect.
