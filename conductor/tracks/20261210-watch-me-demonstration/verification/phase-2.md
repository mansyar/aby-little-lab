# Phase 2 Verification — Silent trigger + watch-again glyph

Track: `20261210-watch-me-demonstration` (branch `feature/20261210-watch-me-demonstration`)
Phase 1 base: `a26c621c` · Task 2.1 commit: `ec9a7d7ce8d9bf4936d6e0c77bf22e870649fb84` · Task 2.2 commit: `56172f91b8eece6645ab803cb7953ab677d85fc0`
Files: `src/components/WatchMeDemo.ts`, `src/__tests__/components/watchMeDemo.test.ts` (no scene wiring — that is Phase 3).

## Exact exported API Phase 3 wires against

All exports are from `src/components/WatchMeDemo.ts`. Phase 1 API is unchanged:
`class WatchMeDemo` with `readonly hand: Phaser.GameObjects.Image`, `get isPlaying(): boolean`,
`play(target: WatchMeDemoTarget): Promise<WatchMeDemoOutcome>`, `tryConsumeTap(): boolean`,
`stop(): void`, `destroy(): void`; `WATCH_ME_HAND_TEXTURE_KEY = "icon_hand"`.

### Silent trigger (task 2.1)

```ts
export function isSpeechSilent(): boolean
// = !getSettings().sfxEnabled || getVoiceAvailability() === "unavailable"
//   ("pending" is never silent and never triggers a demo)

armSilentAutoplay(target: WatchMeDemoTarget): void        // on WatchMeDemo
checkSilentAutoplay(): boolean                            // on WatchMeDemo; true iff it started a demo
notifyFirstAnswerGiven(): void                            // on WatchMeDemo
```

### Watch-again glyph (task 2.2)

```ts
export const WATCH_ME_WATCH_AGAIN_GLYPH_TEXTURE_KEY = WATCH_ME_HAND_TEXTURE_KEY; // "icon_hand"
export const WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE = 96;

export interface WatchMeWatchAgainGlyphOptions {
  readonly x: number;
  readonly y: number;
  readonly getTarget: () => WatchMeDemoPoint | null;
  readonly isRoundTransitioning?: () => boolean;
  readonly displaySize?: number;   // default WATCH_ME_WATCH_AGAIN_GLYPH_DISPLAY_SIZE (96)
  readonly depth?: number;         // default: demo depth + 1
}

attachWatchAgainGlyph(options: WatchMeWatchAgainGlyphOptions): Phaser.GameObjects.Image | null
get watchAgainGlyph(): Phaser.GameObjects.Image | null
tryReplayWatchAgain(): boolean                            // the glyph pointerdown handler's logic
```

## Subscription / teardown semantics (trigger)

- `armSilentAutoplay` stores the target (point targets defensively copied; providers kept live),
  subscribes at most once via `subscribeVoiceAvailability`, then checks immediately.
- The voice listener observes flips only (never the current status, per `voiceAvailability`)
  and re-checks only on an `"unavailable"` flip — so pending → unavailable settling before the
  first answer still autoplays mid-round, while `pending` itself never fires.
- The subscription is released on the first of: any demo actually starting (silent autoplay,
  manual `play`, or glyph replay all mark the entry's gate fired), `notifyFirstAnswerGiven()`,
  `destroy()`, or scene `shutdown` (which routes through `destroy()`).
- Gate invariant: at most one autoplay per scene entry, and only before the first answer.
  A fresh `WatchMeDemo` instance (new scene entry) has a fresh gate; nothing persists and
  nothing is written to storage/settings.
- Re-arming before the gate fires replaces the stored target and re-checks; arming after the
  gate fired, after the first answer, or after destroy is a no-op.
- `notifyFirstAnswerGiven()` closes the gate and unsubscribes immediately; it does not stop a
  demo already playing.
- No-target semantics: `checkSilentAutoplay()` with a missing/unusable target returns `false`
  and leaves the gate armed and subscribed, so a later `checkSilentAutoplay()` or voice flip
  can still fire once a valid target exists. An invalid-target `play()` resolves `"stopped"`
  quietly and does not consume the gate.

## Glyph tap semantics

- `attachWatchAgainGlyph` creates an always-visible, textless interactive image following the
  `SpeakerButton` pattern: `setInteractive()` with the engine default hit area over a 96px
  display size (≥44px touch floor), origin 0.5/0.5, plus `attachPressFeedback`. It reuses the
  `icon_hand` texture (the only non-speaker icon in the shell set; no new art). Re-attaching
  replaces (destroys) the previous glyph; attaching after destroy returns `null` and creates
  nothing. `destroy()` (including via scene shutdown) destroys the glyph.
- A glyph tap (`tryReplayWatchAgain`, also the `pointerdown` handler) replays the demo at
  `getTarget()` read at tap time and returns `true`. It is a complete no-op returning `false`
  when: destroyed, a demo is already playing (never a restart), `isRoundTransitioning()` is
  true, either callback throws, the target is `null`/non-finite, or no glyph is attached.
- The glyph never answers: it has no answer callback and its handler only offers a replay.
  (Precision note for Phase 3: a physical tap during play can still reach the Phase 1
  scene-input listener, which skips the demo via `tryConsumeTap` — scenes must keep gating
  answer handlers with `tryConsumeTap`, as in Phase 1. The glyph's own handler never
  invokes `tryConsumeTap` and never restarts the demo.)
- A successful glyph replay marks the silent-autoplay gate fired and unsubscribes, so a later
  pending → unavailable flip cannot double-start the demo.

## Phase 3 wiring sketch (for the next phase; not implemented here)

Per scene entry: construct one `WatchMeDemo`, `armSilentAutoplay(currentTargetProvider)`
before presenting round 1, call `notifyFirstAnswerGiven()` on the child's first answer, and
`attachWatchAgainGlyph({ x, y, getTarget, isRoundTransitioning })` once. Destroy on round
change/shutdown (the component also self-destructs on scene shutdown).

## Verification

- Command: `pnpm vitest run src/__tests__/components/watchMeDemo.test.ts`
- Exit code: 0 — 34 passed (11 Phase 1 + 12 silent-trigger + 11 glyph), 0 failed.
- Ancillary gates on the two touched files: `pnpm typecheck` clean;
  `pnpm exec biome check src/components/WatchMeDemo.ts src/__tests__/components/watchMeDemo.test.ts` clean.
- Covered: sfx-off autoplay once; unavailable autoplay once; pending never; pending→unavailable
  flip before first answer; voiced never; first answer before settle blocks + unsubscribes;
  fresh instance re-autoplays; destroy/shutdown unsubscribe; manual play suppresses flip
  autoplay; unusable armed target stays armed; glyph visible/textless/≥44px; tap replays at
  current target; tap during demo/transition/no-target/throwing-provider is a no-op; glyph tap
  never answers; glyph replay suppresses pending autoplay; re-attach replaces; destroy tears
  down glyph and blocks re-attach.

Deviations: none. The glyph reusing the `icon_hand` texture is the in-scope design (no new art
tasked in Phase 2); a Biome formatting pass on the task 2.1 lines landed in the 2.2 commit.

## Primary verification

Primary re-ran independently (2026-12-10):
- `pnpm vitest run src/__tests__/components/watchMeDemo.test.ts` → exit 0, 34/34 (11 Phase 1 + 12 trigger + 11 glyph).
- `pnpm typecheck` → exit 0. `pnpm check` (Biome) → exit 0 (425 files).
- Diff review: changes confined to `WatchMeDemo.ts`, its test, and this evidence file. Trigger semantics match FR-2 (`pending` never silent; flip-to-`unavailable` before first answer autoplays; gate closes on first answer/start/destroy; fresh instance = fresh gate; no persistence). Glyph matches FR-3 (textless, 96px ≥44pt, always-visible attach, no-op on transition/playing/no-target/throwing provider, never answers). Phase 3 contract recorded above is complete and stable.
