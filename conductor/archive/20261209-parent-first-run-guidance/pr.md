## Summary

Adds first-run parent guidance: a Hub card (shown while a new device-level `parentGuideSeen` flag is unset) that teaches the 3-second hold-to-open Settings gesture, deep-links to the `parental-lock` Help topic, and is dismissible; plus live TTS voice-availability status derived from the existing synthesis enumeration — shown as a non-blocking notice on the card when settled voices are empty, and as a consistent status line in Settings. Opening Settings marks the guide seen; Reset clears the flag so guidance returns.

## Track

- **ID:** `20261209-parent-first-run-guidance`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261209-parent-first-run-guidance/spec.md`](conductor/archive/20261209-parent-first-run-guidance/spec.md)
- **Plan:** [`conductor/archive/20261209-parent-first-run-guidance/plan.md`](conductor/archive/20261209-parent-first-run-guidance/plan.md)
- **Review:** [`conductor/archive/20261209-parent-first-run-guidance/review.md`](conductor/archive/20261209-parent-first-run-guidance/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Seen-flag storage + voice availability | `parentGuideSeen` in the settings store with legacy backfill; settled/pending/live `voiceAvailability` module | verified | `8d34dc77` | `Settings` type + `profileLogic` defaults are the flag's home (smallest-necessary deviation recorded) |
| 2: Parent guide card + Hub wiring + Help deep-link | Card on Hub, `HelpOverlay.open(topicId?)`, guide button to `parental-lock`, e2e journeys AC-1/2/3/6/7 | verified | `07d3bbb6` | Real surfaces are `HubScene.ts`/`SettingsPanel.ts` (plan-named `Hub.ts`/`Settings.ts` do not exist); corrective round against the true plan text |
| 3: Settings seen-on-open + live voice line + Reset | Mark seen on Settings open, live FR-6 status line, Reset clears the flag, e2e AC-4/5/7/8 | verified | `cc4a6882` | Reset clear lives in `ResetModal.confirm()` after `resetProgress()`; card/Settings share `voiceLineFor` copy |

## Requirements

- [x] `FR-1` — Hub shows the parent card on launch when no seen-flag is stored (test: `e2e/journeys/parent-guide.spec.ts`, `src/__tests__/components/Hub.parentGuide.test.ts`)
- [x] `FR-2` — Card teaches the 3-second hold, "Open parent guide" deep-link, dismiss control (test: journey 4, `src/__tests__/components/ParentGuideCard.test.ts`)
- [x] `FR-3` — Flag persists across reload; set by dismiss or first Settings open; cleared by Reset (test: `src/__tests__/utils/storage.test.ts`, journeys 3/6/7)
- [x] `FR-4` — Voice availability from settled `getVoices` + live `voiceschanged`, at Hub load and Settings open (test: `src/__tests__/audio/voiceAvailability.test.ts`, journey 8)
- [x] `FR-5` — Settled-empty/absent synthesis shows a non-blocking card notice; a voice means no notice (test: journeys 5/8)
- [x] `FR-6` — Settings shows a live voice-availability status line consistent with the card (test: `src/__tests__/components/Settings.parentGuide.test.ts`, journey 8)
- [x] `FR-7` — Hub and games remain fully usable in every voice state (test: journey 5 tile launch)
- [x] `NFR-1` — No false "unavailable" flash while voices load (test: `voiceAvailability.test.ts` pending semantics)
- [x] `NFR-2` — No new dependencies; reuse store, `HELP_TOPICS`/`HelpOverlay`, voice enumeration (no `package.json` change)
- [x] `NFR-3` — Labelled, keyboard-dismissible controls; no focus steal (test: `ParentGuideCard.test.ts`)
- [x] `AC-1` — Fresh profile: first Hub launch shows the card (test: journey 1)
- [x] `AC-2` — Pre-existing save without the flag: card shows (test: journey 2)
- [x] `AC-3` — Dismiss → reload: card absent (test: journey 3)
- [x] `AC-4` — Open Settings once → reload: card absent (test: journey 6)
- [x] `AC-5` — Reset → Hub: card present again (test: journey 7, `ResetModal.test.ts`)
- [x] `AC-6` — "Open parent guide" lands Help on `parental-lock` (test: journey 4)
- [x] `AC-7` — Absent/settled-empty synthesis: notice + Settings line, tile still launches (test: journeys 5/8)
- [x] `AC-8` — `voiceschanged` arrival clears both surfaces without reload (test: journey 8)
- [x] `AC-9` — Transient empty list before settling: no unavailable notice anywhere (test: `voiceAvailability.test.ts`)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| lint | `pnpm check` | pass | `conductor/archive/20261209-parent-first-run-guidance/verification/integrated.md` (Biome 402 files) |
| typecheck | `pnpm typecheck` | pass | integrated verification |
| unit | `pnpm test -- --run` | pass | 170 files / 3628 tests |
| coverage | `pnpm test:coverage` | pass | 96.85 / 89.98 / 96 / 97.99 vs gates 90/85/88/95 |
| build | `pnpm build` | pass | Vite + PWA precache 67 entries |
| bundle/module-size/textures/pwa/docs | `node scripts/validate-*.js` | pass | shell entry 199.7 kB; module-size warnings only; tiered textures 76.42 MiB; PWA 16/0; docs 5/0 after suite-count refresh |
| e2e | `pnpm exec playwright test --project=chromium e2e/journeys/parent-guide.spec.ts` | pass | 8/8 journeys |

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 0 findings
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Plan-named `src/components/Hub.ts` / `Settings.ts` do not exist; the real surfaces are `src/scenes/HubScene.ts` and `src/components/SettingsPanel.ts`. The FM-3.2 e2e spec lives at `e2e/journeys/parent-guide.spec.ts` alongside the other journeys.
- Phase 1 also touched `src/types/index.ts` and `src/game/profileLogic.ts` (where the required `Settings.parentGuideSeen` field and its backfill must live) and two test fixtures.
- Reset clearing is implemented in `ResetModal.confirm()` (the real reset-confirmation home) as a second write after `resetProgress()`; e2e bridge plumbing (`voiceLine`/`resetRow`/`resetConfirm`) lets journeys tap published centres.
- `hubPlayTime.test.ts` tile filter narrowed to exact 144px width: the 560px guide panel otherwise matches the old ≥140 heuristic and breaks play-time lock assertions.
- Living-doc suite counts were refreshed pre-review (`d64788a4`) because `validate-docs.js` is in the `verify_phase` chain; post-review TDD prose sync followed (`0496e0dc`).
- No screenshots attached: recent visual tracks shipped without a Media section, and the journey-level e2e coverage exercises the card visually on every run.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

The storage change is additive: `parentGuideSeen` backfills to `false` on legacy saves and normalisation ignores unknown keys, so reverting leaves at worst a harmless stored boolean that older code never reads. No migration, feature flag, or data rollback notes beyond that.
