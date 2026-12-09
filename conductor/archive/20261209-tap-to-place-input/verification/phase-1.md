# Phase 1 verification — DragBoard tap-to-place shell

- **Result:** verified (orchestrator re-ran the combined chain; docs validator deferred to Phase 3)
- **Checkpoint:** `1c3e7c7f` feat(drag): add forgiving tap-select/tap-place to DragBoard games
- **Files:** `src/game/dragBoardEngine.ts`, `src/game/dragBoardTypes.ts`, `src/game/dragBoard.ts`, `src/__tests__/game/dragBoard.test.ts` (+18 tap tests, written first, red→green)

## Design evidence
- Selection state (`selected` + per-piece base scales) in `DragBoardEngine`; tap = piece `pointerup` no drag/drop claimed (`justDropped` false), existing `dragDistanceThreshold` unchanged.
- Re-tap deselects, tap another tray piece switches, placed-piece tap withdraw preserved (or tap-places onto occupant's slot while armed), slot taps via zone `pointerup`, empty taps via scene `pointerup` gated by `gestureWasDrag`.
- Tap-place clears selection then calls the exact drag path `handleDrop` + `tryAutoValidate` — identical validation/wrong-answer timing and audio. Lift reuses drag scale factors (1.1 / 1.05) with no tween (out-of-touches scene tests assert no tween on tray tap).
- Selection clears on lock, `clear()`, and shutdown (`releaseState` offs the scene listener). No new audio/assets/counters; schema unchanged.
- Deviation: `dragJuice.test.ts` untouched (no change needed; factors mirrored in engine).

## Verification (orchestrator, combined with Phase 2 tree)
`pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js` — EXIT=0: 171 files / 3,717 tests pass; coverage 96.82/89.64/95.96/98.01 vs gates 90/85/88/95; build OK; bundle PASS (shell 199.2/200 kB, close); module-size PASS (`dragBoardEngine.ts` 588 lines, warn >400, fail >600); textures PASS; PWA PASS 16/16. `validate-docs.js` deferred to Phase 3 (test-count drift only).
