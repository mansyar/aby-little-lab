# Add first-run parent guidance teaching the hold-to-open Settings gesture and checking the TTS voice — Implementation Plan

> **Branch:** `feat/20261209-parent-first-run-guidance`
> **Base:** `master` @ `0ea602f914ef392f8c5cd0953d1888810dcaf670`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Seen-flag store + voice-availability state

- **Goal:** A persisted seen-flag API and a settled/live voice-availability source, unit-proven.
- **Depends on:** none
- **Covers:** FR-3 (store), FR-4, NFR-1, AC-9
- **Touches:** `src/utils/storageProfiles.ts`, `src/utils/storage.ts`, `src/audio/voiceAvailability.ts`, `src/__tests__/utils/storage.test.ts`, `src/__tests__/audio/voiceAvailability.test.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run src/__tests__/audio/voiceAvailability.test.ts src/__tests__/utils/storage.test.ts`
- **Status:** pending

- [ ] **P1.T1: Seen-flag in the settings store** — covers: FR-3
  - [x] **P1.T1.1: Add `parentGuideSeen` (default `false`) + `hasSeenParentGuide`/`markParentGuideSeen`/`clearParentGuideSeen`, re-exported via the façade; missing field in older saves reads `false`**
  - [x] **P1.T1.2: Unit tests — default false, mark persists across reload, clear resets, legacy-save migration**
- [ ] **P1.T2: Voice-availability module** — covers: FR-4, NFR-1
  - [x] **P1.T2.1: `src/audio/voiceAvailability.ts` with `RoundNarrator`-matching settled semantics: `pending` until voices settle, `available`/`unavailable` after; absent synthesis or missing/throwing `getVoices` → `unavailable`; subscribe API for live updates**
  - [x] **P1.T2.2: Unit tests with stubbed `speechSynthesis` — pending→available, voiceschanged-empty→unavailable with no premature notice (AC-9)**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261209-parent-first-run-guidance/verification/phase-1.md
-->

## Phase 2: Hub parent card + Help deep-link

- **Goal:** Flagless Hub launches show the card; the guide button opens Help at `parental-lock`; dismiss persists; settled-empty voice shows the card notice.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-2, FR-5 (card), AC-1, AC-2, AC-3, AC-6, AC-7 (card/launch part)
- **Touches:** `src/components/ParentGuideCard.ts`, `src/components/settings/HelpOverlay.ts`, `src/scenes/HubScene.ts`, `e2e/parent-guide.spec.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test -- --run src/__tests__/scenes/hubScene.test.ts && pnpm build && pnpm exec playwright test --project=chromium e2e/parent-guide.spec.ts`
- **Status:** pending

- [ ] **P2.T1: `ParentGuideCard` component** — covers: FR-2, FR-5
  - [ ] **P2.T1.1: Phaser card — 3-second-hold instruction, "Open parent guide" button, dismiss button, no-voice notice slot bound to voice state**
  - [ ] **P2.T1.2: Labelled, dismissible controls matching existing overlay accessibility patterns (NFR-3)**
- [ ] **P2.T2: HelpOverlay topic deep-link** — covers: FR-2
  - [ ] **P2.T2.1: `open(topicId?)` — optional initial topic, default behaviour unchanged**
- [ ] **P2.T3: HubScene wiring + e2e** — covers: FR-1, FR-3 (dismiss)
  - [ ] **P2.T3.1: Show card on Hub create when flag unset; dismiss → `markParentGuideSeen` + destroy**
  - [ ] **P2.T3.2: Guide button opens Settings → Help at `parental-lock` (AC-6)**
  - [ ] **P2.T3.3: e2e — AC-1 fresh profile, AC-2 legacy save, AC-3 dismiss persists, AC-7 card notice + tile still launches under stubbed no-voice**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261209-parent-first-run-guidance/verification/phase-2.md
-->

## Phase 3: Settings status line, seen-on-open, Reset clears

- **Goal:** Settings marks the guide seen on open, shows live voice status, and Reset restores guidance — full AC sweep green.
- **Depends on:** Phase 2 (shares the e2e spec)
- **Covers:** FR-3 (open-set, reset-clear), FR-6, AC-4, AC-5, AC-7 (Settings part), AC-8
- **Touches:** `src/components/SettingsPanel.ts`, `e2e/parent-guide.spec.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm build && pnpm exec playwright test --project=chromium e2e/parent-guide.spec.ts`
- **Status:** pending

- [ ] **P3.T1: Mark seen on Settings open** — covers: FR-3, AC-4
- [ ] **P3.T2: Live voice-availability status line in Settings** (pending = neutral, no false alarm) — covers: FR-6
- [ ] **P3.T3: Reset path clears the seen-flag** — covers: FR-3, AC-5
- [ ] **P3.T4: e2e completion — AC-4 seen-on-open, AC-5 reset restores, AC-7 Settings unavailable line, AC-8 voiceschanged clears both surfaces without reload**

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261209-parent-first-run-guidance/verification/phase-3.md
-->
