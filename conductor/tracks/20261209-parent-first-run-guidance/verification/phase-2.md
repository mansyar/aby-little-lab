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

## Corrective round — plan Phase 2 contract (guide button, Help deep-link, e2e)

The round-1 brief paraphrased the plan away from three plan items; this round implements
only those missing pieces on top of the round-1 commits. It supersedes the last Notes
bullet above ("No 'Open parent guide' Help deep-link button…").

- P2.T1: `ParentGuideCard` now carries the three-second-hold instruction, an
  "Open parent guide" button, a dismiss button, and the no-voice notice slot bound to
  voice state. Both controls are labelled; keyboard TAB cycles guide→dismiss (or
  dismiss-only when no guide action exists), ENTER/SPACE activates the focused control,
  ESC unfocuses, and creation never focuses anything (NFR-3).
- P2.T2.1: `HelpOverlay.open(topicId?)` — optional initial topic; no argument keeps the
  previous behaviour (lands on the topics menu); an unknown id falls back to the menu.
- P2.T3.2: the Hub card's guide button opens Settings and lands Help directly on the
  `parental-lock` topic (`HubScene.openSettingsPanel("parental-lock")` →
  `SettingsPanel.openHelp(topicId)` → `helpOverlay.open(topicId)`), per spec AC-6.
- P2.T3.3: e2e journeys in `e2e/journeys/parent-guide.spec.ts` (see deviations for the
  path): AC-1 fresh profile shows the card, AC-2 legacy save (seen flag removed from the
  stored payload) shows the card after reload, AC-3 dismiss persists across reload,
  AC-6 guide button lands on `parental-lock`, AC-7 under a stubbed settled no-voice
  engine the notice is present and a tile still launches.

### Commands (corrective round)

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Lint/format | `pnpm check` | 0 | Biome clean, 402 files checked |
| Types | `pnpm typecheck` | 0 | `tsc --noEmit` (app + e2e projects) clean |
| Tests | `pnpm test -- --run src/__tests__/components/ParentGuideCard.test.ts src/__tests__/components/Hub.parentGuide.test.ts src/__tests__/components/Settings.parentGuide.test.ts` | 0 | 170 test files passed, 3621 tests passed (full suite via passthrough, as in round 1) |
| Build + e2e | `pnpm build && pnpm exec playwright test --project=chromium e2e/journeys/parent-guide.spec.ts` | 0 | 5/5 journeys passed (AC-1, AC-2, AC-3, AC-6, AC-7) |
| E2e sanity | `pnpm exec playwright test --project=chromium e2e/journeys/help.spec.ts e2e/journeys/parent-guide.spec.ts` | 0 | 7/7 passed (help.spec aligned, see deviations) |

All commands run synchronously in the foreground. Failures met on the way and fixed:
Biome formatting in `ParentGuideCard.ts`; a missing `e2eParentGuide` on the bridge test
double; `MockSettingsPanel`/`FakeScene` doubles missing new surface; and the guide
button overlapping Settings' Help control (see deviations).

### Acceptance criteria (spec numbering)

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Fresh profile shows the card with the hold instruction | e2e journey 1; `Hub.parentGuide.test.ts` | Pass |
| AC-2 | Legacy save without the seen flag shows the card | e2e journey 2 (flag deleted from stored payload, reload) | Pass |
| AC-3 | Dismiss persists — card absent after reload | e2e journey 3 | Pass |
| AC-6 | Guide button lands Help on the `parental-lock` topic | e2e journey 4; `Hub.parentGuide.test.ts` (openHelp spy); `HelpOverlay.test.ts` (`open("parental-lock")`, default, unknown-id fallback) | Pass |
| AC-7 | Stubbed absent/settled-empty voices: notice present, tile still launches | e2e journey 5 (init-script `speechSynthesis` stub, fired `voiceschanged`, launches `GAME_REGISTRY[0]`) | Pass |

AC-4/AC-5/AC-8/AC-9 remain covered by the round-1 unit evidence above (unchanged).

### Corrective-round deviations

- `e2e/journeys/parent-guide.spec.ts` instead of the plan's nominal
  `e2e/parent-guide.spec.ts` — sits alongside the existing journeys and is picked up by
  the chromium project the same way.
- E2e bridge plumbing for the card state: `src/game/e2eBridgeTypes.ts`,
  `src/game/e2eBridge.ts`, `src/game/hub/hubE2E.ts` (`parentGuide` publisher),
  `e2e/fixtures/game.ts` (`parentGuideState` helper), `src/__tests__/game/e2eBridge.test.ts`,
  `src/__tests__/helpers/sceneFlowHarness.ts` (`MockSettingsPanel.openHelp`).
- `src/components/SettingsPanel.ts`: the in-Settings card instance is dismiss-only (no
  guide button). An interactive guide button there sat over the header Help control and
  hijacked its taps in the help journey; the AC-6 entry point is the Hub card, and the
  Settings card keeps the dismiss + voice line. `SettingsPanel.openHelp(topicId?)` is the
  deep-link entry used by Hub.
- `e2e/journeys/help.spec.ts`: the "Help never writes the save" baseline is now captured
  after opening Settings, because opening Settings marks the guide seen (spec AC-4) —
  itself a save write. Help/page-switch writes are still asserted absent. A grep confirms
  no other journey compares a whole-save fingerprint across a Settings open.

### Corrective-round commits

- `2e0de55c` feat(components): add Open parent guide button to the parent guide card
- `e9cfaff3` feat(settings): deep-link HelpOverlay to an initial topic
- `ee140acc` feat(hub): open parental-lock help from the guide button
- `d38e9c44` test(e2e): add parent guide journeys and align help save baseline
