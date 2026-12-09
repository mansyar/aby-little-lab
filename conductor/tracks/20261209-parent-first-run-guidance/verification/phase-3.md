# Phase 3 Verification — Settings status line, seen-on-open, Reset clears

- Track: 20261209-parent-first-run-guidance — Add first-run parent guidance teaching the hold-to-open Settings gesture and checking the TTS voice
- Phase: 3 — Settings status line, seen-on-open, Reset clears
- Date: 2026-12-09
- Branch: t3/conductor-parent-first-run-guidance
- Base commit: d6301b2239a00c136dcabc807edca26d8c7f9225
- Head commit (code): d1710000 (this evidence file is committed on top)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Unit (red, test-first) | `pnpm test -- --run src/__tests__/components/Settings.parentGuide.test.ts src/__tests__/components/settings/ResetModal.test.ts` | 1 | Exactly the 6 new tests failed (no `e2eVoiceLine`/`resetRowPoint`, flag not cleared, no standalone line); 3622 others passed. The `pnpm test --` passthrough runs the full suite (same quirk as Phases 1–2) |
| Unit (green) | `pnpm test -- --run src/__tests__/components/Settings.parentGuide.test.ts src/__tests__/components/settings/ResetModal.test.ts src/__tests__/game/e2eBridge.test.ts src/__tests__/scenes/hubScene.test.ts` | 0 | 170 test files passed, 3628 tests passed |
| Brief verification (exact) | `pnpm check && pnpm typecheck && pnpm build && pnpm exec playwright test --project=chromium e2e/journeys/parent-guide.spec.ts` | 0 | Biome clean (402 files); `tsc --noEmit` (app + e2e) clean; Vite build green (504 modules, PWA precache 67 entries); Playwright Chromium 8/8 journeys passed in 1.5 min on the exact-command rerun (AC-1, 2, 3, 6, 7 from Phase 2 plus new AC-4, AC-5, AC-7-Settings/AC-8) |

All commands were run synchronously in the foreground. One Biome format diff in the
new e2e helper was fixed before the final run; no retry of a failing check was needed
beyond that formatting pass.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-4 | Open Settings once → reload: card absent | e2e "opening Settings once marks the guide seen across a reload" (real 3 s hold on the published gate, then reload, `parentGuideState` null); pre-existing unit `Settings.parentGuide.test.ts` "marks the guide seen on open" (P3.T1 verified existing Phase 2 wiring, no change needed) | Pass |
| AC-5 | Settings → Reset → Hub: card present again | e2e "Reset in Settings clears the seen flag so guidance returns on the hub" (taps published `resetRow`/`resetConfirm` centres, reload, card with hold instruction back); units `ResetModal.test.ts` confirm clears `parentGuideSeen`, cancel keeps it | Pass |
| AC-7 | Stubbed settled-empty synthesis: notice on card + unavailable status in Settings; tile still launches | Phase 2 journey 5 (card notice + launch) plus new journey 8: Settings `voiceLine` settles to the unavailable line on first open and, after reload (seen state, no card), on the standalone line | Pass |
| AC-8 | Voices arrive via `voiceschanged` after an empty read: notice and Settings line clear without reload | Journey 8 flips a mutable stubbed engine empty→voice→empty→voice: hub card notice, first-open Settings line, and seen-state standalone line each clear to `Voice: Default (device)` live, no reload between flips | Pass |
| AC-9 (semantics) | Transient empty list before settling: no unavailable notice anywhere | Unit "shows a neutral pending voice line without the card when already seen": `pending` draws "Checking for a voice…" and never the unavailable copy, in both card and standalone line (shared `voiceLineFor`) | Pass |

FR coverage: FR-3 reset-clear half by `ResetModal.confirm()` calling
`clearParentGuideSeen()` after `resetProgress()`; FR-6 by the always-present Settings
voice line (exactly one at a time: the first-open card's line while the card is up —
including after dismiss the standalone takes over — else the standalone line in the
header band), fed by one panel-lifetime `subscribeVoiceAvailability` subscription.

## Evidence paths

- `conductor/tracks/20261209-parent-first-run-guidance/verification/phase-3.md` (this file)
- `e2e/journeys/parent-guide.spec.ts` (8 journeys; new AC-4/AC-5/AC-8 journeys 6–8)
- `src/__tests__/components/Settings.parentGuide.test.ts` (standalone line: pending-neutral, unavailable→available live flip, survives dismiss, null after close)
- `src/__tests__/components/settings/ResetModal.test.ts` (confirm clears flag, cancel keeps it, published row/confirm centres)

## Deviations

Outside the brief's `Touches` (`src/components/SettingsPanel.ts`,
`e2e/journeys/parent-guide.spec.ts`), each smallest necessary for the goal:

- `src/components/settings/ResetModal.ts` — the Reset confirmation lives here, not in
  `SettingsPanel`: `clearParentGuideSeen()` in `confirm()` directly after
  `resetProgress()`, plus `resetRowPoint()`/`resetConfirmPoint()` layout captures.
- `src/components/settings/SettingsRows.ts` — delegates the two reset points
  (`e2eResetRow`/`e2eResetConfirm`), following the existing `progressRow`/`pace` pattern.
- `src/components/ParentGuideCard.ts` — exports `voiceLineFor` so the Settings line and
  the card notice can never drift apart in copy.
- `src/game/e2eBridgeTypes.ts`, `src/game/hub/hubE2E.ts`, `src/game/e2eBridge.ts` —
  publishes `voiceLine`, `resetRow`, `resetConfirm` on `E2ESettingsState` (gated on the
  panel being open, like `degraded`), so journeys read/tap the app's own published
  centres instead of copied coordinates.
- Consequential updates for the new required bridge fields: `e2e/fixtures/game.ts`
  (fallback state), `src/__tests__/game/e2eBridge.test.ts` and
  `src/__tests__/scenes/hubScene.test.ts` (exact-shape literals),
  `src/__tests__/helpers/sceneFlowHarness.ts` (`MockSettingsPanel` new getters).
- Unit tests added alongside the existing Settings parent-guide tests (brief welcomed
  this as a recorded deviation): standalone-line coverage in
  `Settings.parentGuide.test.ts`, reset-clearing in `ResetModal.test.ts`.

## Notes

- P3.T1 required no code change: Phase 2's `SettingsPanel.createParentGuideCard()`
  already marks seen on open (and unit + new e2e AC-4 prove it persists). The gap was
  FR-6 after seen: no Settings line existed once the card was gone — now the standalone
  line covers seen opens and the post-dismiss state, with one subscription for the
  panel's lifetime (unsubscribed in `destroy()`).
- Reset ordering: `resetProgress()` persists with settings preserved (flag still
  `true`), then `clearParentGuideSeen()` persists `parentGuideSeen: false` as a second
  write — no fight with the existing flow; cancelling the modal clears nothing.
- The standalone line sits in the header band between the page-switch card and the
  degraded notice and wraps within the panel width; it persists across the page
  switch as panel chrome.
- Commits: `b888b2ba` feat(settings): show live voice status line and clear parent
  guide on reset (code + units + bridge), `d1710000` test(e2e): cover seen-on-open,
  reset restores, and live voice line clearing.
