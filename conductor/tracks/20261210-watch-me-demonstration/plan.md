# Watch-me demonstration for silent or first-round play — Implementation Plan

> **Branch:** `feature/20261210-watch-me-demonstration`
> **Base:** `master` @ `6a85d19bcd52d9d93d17e26eee52be535d0eb918`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Shared demo component and hand art

- **Goal:** `WatchMeDemo` component performs one ghost-hand press and hands over; skip consumes the tap; reduced-motion form works.
- **Depends on:** none
- **Covers:** FR-1, FR-4, FR-6, AC-1, AC-5
- **Touches:** `src/components/WatchMeDemo.ts`, `src/assets/svg/` (new hand texture), `src/scenes/PreloadScene.ts`, `src/__tests__/components/watchMeDemo.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/components/watchMeDemo.test.ts`
- **Status:** verified

- [x] **P1.T1: Ghost-hand art and preload** — covers: FR-1
  - [x] **P1.T1.1: Author the pointing-hand SVG** in the shell/game asset set per `docs/SVG_STYLE.md`, export-sized
  - [x] **P1.T1.2: Register the texture** in `PreloadScene`'s preload table (no `GAME_REGISTRY` change)
- [x] **P1.T2: WatchMeDemo component** — covers: FR-1, FR-4, FR-6
  - [x] **P1.T2.1: `play(target)`** — glide to target, press dip, fade out, resolve; scene answer input inert during play
  - [x] **P1.T2.2: Skip semantics** — first pointer tap ends the demo and is consumed (no answer callback fires)
  - [x] **P1.T2.3: Teardown** — `destroy()` kills tweens/listeners; safe on shutdown and round change
  - [x] **P1.T2.4: Reduced-motion form** — appear-at-target + scale pulse, no position tween

## Phase 2: Silent trigger and watch-again glyph

- **Goal:** The silent-first-round trigger and persistent glyph exist as one reusable wiring unit scenes adopt.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-3, AC-2, AC-3
- **Touches:** `src/components/WatchMeDemo.ts` (trigger/glyph wiring), `src/__tests__/components/watchMeDemo.test.ts`
- **Verification:** `pnpm vitest run src/__tests__/components/watchMeDemo.test.ts`
- **Status:** verified

- [x] **P2.T1: Silent trigger helper** — covers: FR-2
  - [x] **P2.T1.1: `isSpeechSilent()`** — `!getSettings().sfxEnabled || getVoiceAvailability() === "unavailable"`; `pending` is not silent
  - [x] **P2.T1.2: First-round gate** — autoplay at most once per scene entry, and only before the child's first answer; subscribe to voice flips so settling to `unavailable` mid-round can start it
- [x] **P2.T2: Watch-again glyph** — covers: FR-3
  - [x] **P2.T2.1: Textless glyph button** (≥44pt), always visible on wired scenes, replays demo for the current round's target; no-op while transitioning

## Phase 3: Wire the twelve tap-choice scenes

- **Goal:** All twelve in-scope scenes expose their correct target, adopt the trigger/glyph, and pass per-scene wiring tests.
- **Depends on:** Phase 2
- **Covers:** FR-3, FR-5, AC-2, AC-3, AC-4
- **Touches:** `src/scenes/{ShadowMatch,BigSmall,Alphabet,WordMatch,HowMany,FirstSounds,MoreLess,OddOneOut,ColorMatch,AddItUp,TakeAway,FeelingsFaces}Scene.ts`, `src/__tests__/scenes/*`, `src/game/gameRegistry.ts` (only if a demo-wired marker proves necessary)
- **Verification:** `pnpm vitest run src/__tests__/scenes/` (in-scope suites) and `pnpm typecheck`
- **Status:** verified

- [x] **P3.T1: Per-scene target hooks** — covers: FR-5
  - [x] **P3.T1.1: Expose current correct-element position** per scene (minimal hook, no behavior change)
  - [x] **P3.T1.2: Adopt trigger + glyph** in `shadow-match`, `big-small`, `alphabet-match`, `word-match`, `how-many`, `first-sounds`
  - [x] **P3.T1.3: Adopt trigger + glyph** in `more-less`, `odd-one-out`, `color-match`, `add-it-up`, `take-away`, `feelings-faces`
- [x] **P3.T2: Wiring and coverage-guard tests** — covers: AC-4
  - [x] **P3.T2.1: Per-scene tests** — silent autoplays first round; voiced does not; glyph replays
  - [x] **P3.T2.2: Coverage guard** — demo-wired id set equals the twelve enumerated ids

## Phase 4: Docs sync and integrated verification

- **Goal:** Living docs describe the demonstration; full gates green on the branch.
- **Depends on:** Phase 3
- **Covers:** AC-6
- **Touches:** `docs/PRD.md`, `docs/TDD.md`, `conductor/product.md`, `README.md` (only where behavior is described), `conductor/tracks/20261210-watch-me-demonstration/verification/`
- **Verification:** `pnpm verify` and `node scripts/validate-docs.js`
- **Status:** in_progress

- [ ] **P4.T1: Doc sync** — covers: AC-6
  - [ ] **P4.T1.1: PRD/TDD/product.md** — watch-me behavior, triggers, coverage set, component contract
- [ ] **P4.T2: Integrated verification** — covers: AC-6
  - [ ] **P4.T2.1: `pnpm verify`** green incl. bundle budget; evidence recorded under `verification/integrated.md`
