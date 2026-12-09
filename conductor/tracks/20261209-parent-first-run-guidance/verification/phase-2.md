# Phase 2 Verification — Hub + Settings first-run card and unset-voice notice

- Track: 20261209-parent-first-run-guidance — Add first-run parent guidance teaching the hold-to-open Settings gesture and checking the TTS voice
- Phase: 2 — Hub + Settings first-run card and unset-voice notice
- Date: 2026-12-09
- Branch: t3/conductor-parent-first-run-guidance
- Base commit: 0695a99a833d9e2cd069430f0205c72cf14fb8e7
- Head commit (code): 1cd86c365a0142d3490c13901a61d763133ef840 (this evidence file is committed on top)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Lint/format | `pnpm check` | 0 | Biome clean, 401 files checked, no fixes applied |
| Types | `pnpm typecheck` | 0 | `tsc --noEmit` (app + e2e projects) clean |
| Tests | `pnpm test -- --run src/__tests__/components/ParentGuideCard.test.ts src/__tests__/components/Hub.parentGuide.test.ts src/__tests__/components/Settings.parentGuide.test.ts` | 0 | 170 test files passed, 3609 tests passed. The `pnpm test --` passthrough runs the full suite (same quirk as Phase 1), so the three named files ran within it and the wider suite (incl. existing `hubScene`, `hubPlayTime`, `SettingsPanel` suites) is green too |

Verification was run exactly as written in the brief, synchronously in the foreground.
An earlier attempt failed only at Biome (formatting plus a duplicate `dismiss` class
member in `ParentGuideCard.ts`, renamed to `dismissCentre`) and then at three
`hubPlayTime` tests (see deviations); both were fixed within the retry budget and the
final run above is fully green.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | First-run card renders on Hub while the guide is unseen | `Hub.parentGuide.test.ts` (unseen shows card); final full-suite run green | Pass |
| AC-2 | Dismiss marks the guide seen and removes the card immediately, with no confirmation | `ParentGuideCard.test.ts` (dismiss fires callback, no confirm); `Hub.parentGuide.test.ts` (dismiss persists) | Pass |
| AC-3 | Live voice-state change swaps the card's voice line in place, without remount | `Hub.parentGuide.test.ts` (voice line updates live via `subscribeVoiceAvailability`) | Pass |
| AC-4 | Opening Settings via the hold gesture marks the guide seen | `Settings.parentGuide.test.ts` (open-via-hold marks seen); Hub card destroyed on Settings success in `HubScene.ts` | Pass |
| AC-5 | Settings shows the same card near the top with the selected-voice line | `Settings.parentGuide.test.ts` (voice line present); `SettingsPanel.createParentGuideCard()` | Pass |
| AC-8 | Card is absent once the guide has been seen | `Hub.parentGuide.test.ts` (seen hides); second Hub visit after seen in Settings flow | Pass |
| AC-10 | Dismiss is keyboard-focusable (Tab focus, Enter/Space activate, Esc unfocuses) and never steals or auto-animates focus; works with mouse/touch/keyboard | `ParentGuideCard.test.ts` (focusable dismiss control, initial focus false, keyboard activation) | Pass |

FR coverage: FR-1/FR-5/FR-6 by `ParentGuideCard` (gesture copy + current/unset voice
line) placed on Hub and in Settings; FR-2 by the hold-gesture teaching copy (three-second
hold, per spec and `ParentLock.DEFAULT_HOLD_DURATION`); FR-7 by the non-interactive Hub
panel overlay (taps pass through; large play controls uncovered).

## Evidence paths

- `conductor/tracks/20261209-parent-first-run-guidance/verification/phase-2.md` (this file)
- `src/__tests__/components/ParentGuideCard.test.ts`
- `src/__tests__/components/Hub.parentGuide.test.ts`
- `src/__tests__/components/Settings.parentGuide.test.ts`

## Deviations

- `src/scenes/HubScene.ts` (brief `Touches` names `src/components/Hub.ts`, which does not exist; HubScene is the real Hub) — Hub placement, unseen gate, live voice subscription, dismiss/open cleanup.
- `src/components/SettingsPanel.ts` (brief `Touches` names `src/components/Settings.ts`, which does not exist; SettingsPanel is the real Settings surface) — Settings placement, mark-seen-on-open, dismiss marks seen.
- `src/__tests__/scenes/hubPlayTime.test.ts` — tile filter narrowed from rectangle width `>= 140` to `=== 144` (the 144×116 game tiles) at 4 sites, because the 560px guide panel matched the old heuristic and was mistaken for a tile in the play-time lock assertions.
- Card copy says "Hold Settings for three seconds…" per spec/`ParentLock` (3000ms), not the brief's "~1s"/gear shorthand.

## Notes

- Storage read/write and corrupt-storage handling follow the spec: the Phase 1 storage
  helpers are total (unreadable storage yields in-memory defaults), Hub/Settings guard
  the seen-flag calls in try/catch so a failure hides the card rather than sticking or
  blocking play, and a dismiss write failure still removes the card locally.
- `pending` voice availability is shown as "checking for a voice", never as unset
  (NFR-1); only settled `unavailable` shows the unset-voice warning.
- No "Open parent guide" Help deep-link button was added in this phase: it is outside
  the brief's tasks/Touches (`HelpOverlay` untouched); spec FR-2's deep-link element and
  AC-6 are not in this phase's brief coverage.
- Commits: `3f616491` feat(components) ParentGuideCard, `78ffd0e6` feat(hub) Hub
  placement (+ hubPlayTime filter fix), `1cd86c36` feat(settings) Settings placement.
