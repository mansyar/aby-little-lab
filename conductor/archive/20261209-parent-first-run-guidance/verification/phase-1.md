# Phase 1 Verification — Seen-flag store + voice-availability state

- **Track:** 20261209-parent-first-run-guidance — Add first-run parent guidance teaching the hold-to-open Settings gesture and checking the TTS voice
- **Phase:** 1 — Seen-flag store + voice-availability state
- **Date:** 2026-12-09
- **Branch:** `t3/conductor-parent-first-run-guidance`
- **Base commit:** `4321386e474935ca9db40d0047020b77c807bd83`
- **Head commits:** `dd3aa504` (feat(storage): add persisted parent-guide seen flag), `3404b681` (feat(audio): add settled voice-availability state)
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| check + typecheck + test | `pnpm check && pnpm typecheck && pnpm test -- --run src/__tests__/audio/voiceAvailability.test.ts src/__tests__/utils/storage.test.ts` | 0 | `biome check`: 397 files, no errors. `tsc --noEmit` (app + e2e configs): clean. `vitest`: 167 test files, 3592 tests passed (the `pnpm test --` passthrough ran the full suite, including both Phase 1 test files). |

Earlier runs of the same command failed on (1) two Biome `noUselessUndefinedInitialization` infos treated as errors plus one format diff in the new test file, (2) two TS2698 spread errors in the new storage tests, and (3) one pre-existing schema-versioning expectation that did not yet account for the backfilled `parentGuideSeen: false` in the stored payload. Each was fixed directly (3 fix iterations) and the final run above exits 0.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-3 | Seen-flag persists, defaults unseen, clears, device-level across profiles, legacy save without the field reads `false` | `src/__tests__/utils/storage.test.ts` → "parent guide seen flag" describe: default false; mark persists across reload (`vi.resetModules` + fresh import and raw stored payload); clear resets; marking under one profile covers a switched profile; legacy payload with the field stripped reads false and stamps `true` on next write; hand-edited non-boolean reads false. Implementation: `parentGuideSeen` (default `false`) on `Settings`, backfilled/coerced in `src/game/profileLogic.ts` (`defaultSettings`, `normalizeParentGuideSeen` in `normalizeV2`/`migrateV1`), `hasSeenParentGuide`/`markParentGuideSeen`/`clearParentGuideSeen` in `src/utils/storageProfiles.ts`, re-exported via `src/utils/storage.ts`. | pass |
| FR-4 | Voice availability follows `RoundNarrator` settled semantics with live updates | `src/__tests__/audio/voiceAvailability.test.ts` (10 tests) against `src/audio/voiceAvailability.ts`: non-empty list → `available`; subscribe API notifies on flips only; live available→unavailable→available flow. | pass |
| NFR-1 | No false "unavailable" while voices are still loading (`pending` ≠ unavailable) | Tests: empty first read with a watchable engine stays `pending` with no listener call; engine that cannot fire `voiceschanged` decides immediately; absent synthesis, missing `getVoices`, and throwing `getVoices` all settle to `unavailable` without throwing. | pass |
| AC-9 | `voiceschanged` settling on an empty list reports `unavailable` with no premature notice | Test "reports unavailable only once voiceschanged settles on an empty list, with no premature notice (AC-9)" and "stays pending on a transient empty read, then reports available when voices arrive (AC-9)". | pass |

## Evidence paths

- `conductor/tracks/20261209-parent-first-run-guidance/verification/phase-1.md` (this file)
- `src/__tests__/utils/storage.test.ts` ("parent guide seen flag" describe)
- `src/__tests__/audio/voiceAvailability.test.ts`

## Deviations

Outside the brief's `Touches` list, required because `parentGuideSeen` is a new required `Settings` field:

- `src/types/index.ts` — added `parentGuideSeen: boolean` to the `Settings` interface (the flag cannot exist without its type).
- `src/game/profileLogic.ts` — included `parentGuideSeen: false` in `defaultSettings()` and coerced the flag in `normalizeV2`/`migrateV1` via `normalizeParentGuideSeen` (only explicit `true` counts), so legacy/corrupt saves read unseen; this is where all other settings backfills live.
- `src/__tests__/game/profileLogic.test.ts`, `src/__tests__/utils/backupFormat.test.ts` — fixtures/exact expectations gained `parentGuideSeen: false` to satisfy the new required field.

## Notes

- The seen-flag helpers fail open through the existing total `mutate`/`ensureV2` storage path: unreadable storage yields the in-memory defaults (`parentGuideSeen: false`) rather than blocking play, per spec Edge Cases.
- `voiceAvailability.ts` does not attach to the engine on a plain `getVoiceAvailability()` read; subscribing attaches the single `voiceschanged` handler and the last unsubscribe detaches it. Semantics intentionally mirror `RoundNarrator` (pending until settled, settled via `voiceschanged`, immediate verdict when the engine cannot be watched).
- This evidence file is committed separately after the two task commits.
