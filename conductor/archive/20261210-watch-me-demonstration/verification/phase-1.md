# Phase 1 Verification — Shared demo component and hand art

Track: `20261210-watch-me-demonstration`
Branch: `feature/20261210-watch-me-demonstration`

## Exported component API (`src/components/WatchMeDemo.ts`)

Named exports only, no default export, no `any`:

- `WATCH_ME_HAND_TEXTURE_KEY: string` — const `"icon_hand"`, the shell texture key the hand image uses.
- `interface WatchMeDemoPoint { readonly x: number; readonly y: number }`
- `interface WatchMeDemoTargetProvider { readonly getWatchMeDemoPoint: () => WatchMeDemoPoint | null }`
- `type WatchMeDemoTarget = WatchMeDemoPoint | WatchMeDemoTargetProvider`
- `type WatchMeDemoOutcome = "completed" | "skipped" | "stopped"`
- `interface WatchMeDemoOptions { readonly onTapConsumed?: () => void; readonly onFinished?: (outcome: WatchMeDemoOutcome) => void; readonly displaySize?: number; readonly depth?: number }`
- `class WatchMeDemo`
  - `constructor(scene: Phaser.Scene, options?: WatchMeDemoOptions)`
  - `readonly hand: Phaser.GameObjects.Image` — created hidden at (0, 0), origin at the artwork's fingertip (0.49, 0.9), default depth 100, default display size 96×96, non-interactive.
  - `get isPlaying(): boolean`
  - `play(target: WatchMeDemoTarget): Promise<WatchMeDemoOutcome>` — never rejects/throws. Normal form: glide from a neutral lower-right offset (target +140/+160) to the target with fade-in (600ms), press scale dip to 0.85× base (160ms yoyo), fade out (220ms), resolve `"completed"`. Unusable target (provider `null`, non-finite coords, throwing provider) or destroyed component resolves `"stopped"` without playing. Calling `play` while playing stops the current run (resolves `"stopped"`, fires `onFinished`) and starts the new one. Target points are defensively copied at call time.
  - `tryConsumeTap(): boolean` — cooperative tap gate for scenes (see below).
  - `stop(): void` — ends a playing demo as `"stopped"` (fires `onFinished`, never `onTapConsumed`); no-op when idle.
  - `destroy(): void` — idempotent; removes tweens + input listener, unsubscribes scene `shutdown`, resolves any pending `play` as `"stopped"` **without** `onFinished`/`onTapConsumed`, destroys the hand image. The component also destroys itself on the scene's `shutdown` event.

## Hand SVG art and preload registration (task 1.2)

- File: `src/assets/svg/ui/icon_hand.svg` (repo `ui/` naming convention, cf. `icon_speaker.svg`).
- Registry key: `icon_hand`, exported as `WATCH_ME_HAND_TEXTURE_KEY`.
- Registered in `src/scenes/PreloadScene.ts` `SHELL_ASSETS` as an explicit row `{ key: "icon_hand", svg: iconHandSvg }` immediately after `icon_speaker`, with an explanatory comment; preload loop rasterizes it via `textureSizeFor("icon_hand")` (card tier fallback, 256px) before any scene loads. Component draws it at 96×96 via `displayScale("icon_hand", 96)`.
- Art follows `docs/SVG_STYLE.md`: 512×512 viewBox, flat fills only, `#2D3748` 12px rounded outline, ≤3 hues (white ghost hand + `#BEE3F8` cuff), safe margins respected, silhouette-first pointing-down hand with fingertip near bottom-center.

## Reduced-motion mechanism reused (FR-6)

`isReducedMotion()` from `src/utils/motion.ts` (the same mechanism `SpeakerButton` and `Mascot` use; reads `window.matchMedia("(prefers-reduced-motion: reduce)")`). `WatchMeDemo.play()` re-checks it live at play time. Reduced form: hand appears exactly at the target (`setPosition(point)`, alpha 1), gentle scale pulse to 1.12× base (260ms yoyo, no position tween is ever created — asserted in tests), then 180ms fade. No new mechanism invented.

## Consumed-tap mechanism (FR-4)

Two cooperating paths, both funnel into `tryConsumeTap()` and report identically (`onTapConsumed` fires exactly once, pending `play` resolves `"skipped"`, tweens/listener torn down):

1. `tryConsumeTap(): boolean` — scenes gate their answer handlers on this **first** during play (`if (demo.tryConsumeTap()) return;` / treat `true` as "not an answer"). Returns `false` when idle, so normal play is unaffected.
2. A scene-input `pointerdown` listener registered only while playing (removed in `endPlay`/`destroy`) — a safety net that ends the demo even if a scene has no scene-level `pointerdown` handler.

Contract note for Phase 3: gate tap handling (including any `pointerup` card handlers) on `tryConsumeTap()`/`isPlaying` at handler entry while a demo plays; the internal listener guarantees the demo ends but cannot retroactively un-fire a scene handler that already answered.

## Verification

Command (exact, foreground): `pnpm vitest run src/__tests__/components/watchMeDemo.test.ts`

- Run 1: exit 1 — 10/11 passed; `destroy mid-play` failed because `destroy()` fired `onFinished`. Fixed by making teardown settle silently (no `onFinished` on destroy).
- Run 2: **exit 0 — 11 passed (11)**. Re-run after Biome formatting fixes: **exit 0 — 11 passed (11)**.
- Also run: `pnpm typecheck` → exit 0; `pnpm check` (Biome) → exit 0 after formatting fixes.
- Tests cover: creation contract, glide→press→fade→completed sequence, provider target + defensive copy, unusable-target no-op, reduced-motion appear-at-target with no `x`/`y` tween, tap consumed via `tryConsumeTap` (answer handler never fires), tap consumed via internal listener, silent `stop()`, idempotent `destroy()` mid-play, self-destroy on scene `shutdown`, replay-while-playing.

## Follow-up outside Phase 1 allowed edits (for primary / Phase 4)

Registering `icon_hand` in `SHELL_ASSETS` (now 65 shell entries; canonical app total 218) will fail three count/list-pinned suites, which were outside this phase's allowed-edits whitelist and therefore not updated here:

- `src/__tests__/scenes/preloadScene.test.ts` — shell length 64→65, canonical total 217→218, `NON_GAME_KEYS` gains `icon_hand` after `icon_speaker`.
- `src/__tests__/utils/textureTiers.test.ts` — shell length 64→65, `APP_ASSET_COUNT` 217→218.
- `src/__tests__/game/art/shellOwnership.test.ts` — `SHELL_KEYS` gains `icon_hand`, length 64→65.

`docs/SVG_STYLE.md` asset inventory (219→220) is Phase 4 docs sync per plan. The Phase 1 gate command above is unaffected (scoped to the new component test).

## Primary verification

Primary re-ran independently (2026-12-10):
- `pnpm vitest run src/__tests__/components/watchMeDemo.test.ts` → exit 0, 11/11.
- `pnpm typecheck` → exit 0. `pnpm check` (Biome) → exit 0 (425 files).
- The three count-pinned suites initially failed 6 tests solely on the expected shell-count change (64→65, 217→218, missing `icon_hand` key). Primary applied the surgical count/key updates in `preloadScene.test.ts`, `textureTiers.test.ts`, and `shellOwnership.test.ts`; re-run of all four suites → exit 0, 44/44.
- Diff review: changes confined to `WatchMeDemo.ts`, its test, `icon_hand.svg`, `PreloadScene.ts` registration, the three count-pinned tests, and this evidence file. No settings/storage/scene changes. API matches the contract above (`play`/`tryConsumeTap`/`stop`/`destroy`/`isPlaying`/`hand`, provider targets defensively copied, reduced motion via `isReducedMotion()` with no travel tween).
