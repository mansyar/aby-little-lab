# Add first-run parent guidance teaching the hold-to-open Settings gesture and checking the TTS voice — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

On first Hub launch (once per device until dismissed or learned), parents see a parent-directed card teaching the three-second hold that opens Settings, with a deep-link into the existing Help topic on the parental lock, plus a live TTS voice-availability notice when the device has no usable voice.

## Problem / Motivation

Help explaining the hold lives *inside* Settings (`src/components/settings/helpContent.ts`, topic `parental-lock`), reachable only after performing the undiscovered hold — parents who never learn the gesture never find narration pace, voice, Reset, or diagnostics. Separately, narration silently does nothing when no voice is available: existing checks only test that `speechSynthesis` exists (`AudioManager.isSpeechAvailable`), so browsers with no loaded voices fail silently.

## Goals & Success Metrics

- **Goal:** A parent's first launch teaches the hold gesture and honestly reports voice availability, without ever blocking play.
- **Metric:** AC-1…AC-9 pass automatically; no analytics added (product is analytics-free by design).

## Scope

### In Scope

- First-launch parent card on the Hub for every profile/device state lacking the seen-flag — including families already playing.
- Seen-flag persisted in the existing local settings/profile store; set by dismissing the card **or** opening Settings once; cleared by Settings → Reset.
- "Open parent guide" action deep-linking to the existing Help `parental-lock` topic.
- Voice-availability detection reusing the existing enumeration (`getVoices`/`voiceschanged`, settled semantics in `RoundNarrator`), evaluated on Hub load and Settings open, updating live.
- Non-blocking no-voice notice on the card and a matching status line in Settings.
- Automated e2e/unit acceptance coverage for AC-1…AC-9.

### Out of Scope

- Changing the 3-second hold, its targets, or Settings placement.
- Voice picker / narration pace controls (existing `VoiceRow`/`SettingsPanel` behavior unchanged, apart from the status line).
- Any TTS engine, voice download, or fallback synthesiser.
- Kid-facing onboarding/tutorial flows.
- Analytics or telemetry on card impressions/dismissals.
- Blocking or gating play on voice availability.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Hub shows the parent card on launch when no seen-flag is stored (new and existing profiles alike) | must |
| FR-2 | Card teaches the 3-second hold-to-open Settings gesture, offers "Open parent guide" deep-linking Help to the `parental-lock` topic, and a dismiss control | must |
| FR-3 | Seen-flag persists across reload; set by card dismiss **or** first Settings open; cleared by Settings → Reset so guidance reappears | must |
| FR-4 | Voice availability derives from the existing synthesis enumeration (settled `getVoices`, live `voiceschanged` updates), evaluated at Hub load and at Settings open | must |
| FR-5 | When settled voices are empty or synthesis is absent, the card shows a non-blocking notice; when a voice exists, no notice | must |
| FR-6 | Settings shows a live voice-availability status line consistent with the card notice | must |
| FR-7 | The Hub and all games remain fully usable in every voice state; nothing blocks play because of voice status | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No false "unavailable" flash while voices are still loading (pending ≠ unavailable) |
| NFR-2 | No new dependencies; reuse the existing store, `HELP_TOPICS`/`HelpOverlay`, and voice enumeration; match `HubScene`/`SettingsPanel` patterns |
| NFR-3 | Card controls are labelled and dismissible following existing overlay accessibility patterns; copy is parent-directed plain language |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Fresh profile: first Hub launch shows the card with the hold instruction | FR-1, FR-2 |
| AC-2 | Pre-existing save without the flag: card shows on next Hub launch | FR-1 |
| AC-3 | Dismiss → reload: card absent | FR-2, FR-3 |
| AC-4 | Open Settings once → reload: card absent | FR-3 |
| AC-5 | Settings → Reset → Hub: card present again | FR-3 |
| AC-6 | "Open parent guide" lands Help on the `parental-lock` topic | FR-2 |
| AC-7 | Stubbed absent/settled-empty synthesis: notice on card + unavailable status in Settings; a Hub tile still launches its scene | FR-5, FR-6, FR-7 |
| AC-8 | Voices arrive via `voiceschanged` after an empty read: notice and Settings line clear without reload | FR-4, FR-5, FR-6 |
| AC-9 | Transient empty voice list before settling: no unavailable notice anywhere | FR-4, NFR-1 |

## Edge Cases

- `getVoices` missing or throwing: status reports unavailable; no crash (existing optional-call guards).
- Corrupt/unavailable local storage: fail open — app usable, card may reappear next launch.
- Profile switching after the flag is set: guidance does not reappear (device-level flag; same parent).
- Reset performed while card is up: Reset lives behind the hold in Settings; returning to Hub re-shows the card per FR-3.

## Dependencies

- **Tracks:** none
- **External:** Web Speech API (`speechSynthesis`) only; no network, credentials, or services

## Open Questions & Assumptions

- **Assumption:** Seen-flag is device-level in the existing settings store (shared across child profiles; cleared by Reset) — rationale: the "parent" is the same person across profiles.
- **Assumption:** "Usable voice" = settled voice list non-empty (any voice), matching existing narration behaviour; no language-specific filtering.
- **Assumption:** Deep-link reuses the existing Help overlay opening mechanism, targeted at topic `parental-lock`.
- **Question:** none blocking.

## References

- Roadmap item RM-13 (`conductor/roadmap.md`)
- `src/scenes/HubScene.ts`, `src/components/settings/helpContent.ts`, `src/components/SettingsPanel.ts`, `src/components/RoundNarrator.ts`, `src/audio/AudioManager.ts`, existing profile/settings storage
