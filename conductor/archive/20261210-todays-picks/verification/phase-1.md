# Phase 1 Verification — Picks derivation logic

- Track: `20261210-todays-picks` — Add a 'Today's picks' session ritual to the Hub
- Phase: 1 — Picks derivation logic
- Date: 2026-12-10
- Branch: `feat/20261210-todays-picks`
- Base commit: `3e3e78df61d517015730448e9019b0a5e67e4c12`
- Head commit: `828f190ee97a6ff617c0f437297d6b1447a3284e` (code + tests; this evidence file is committed on top as a separate chore commit)
- Result: **verified**

## Summary

Pure deterministic derivation of 3 daily picks in `src/game/hub/todaysPicks.ts`, proven by 17 seeded, clock-independent tests in `src/__tests__/game/hub/todaysPicks.test.ts`. The function reads only the existing `wins`/`lastPlayedAt` signals (structural `PicksSignal`, so `getProgress()`'s full record is assignable for Phase 2), reuses `tierOf`/`MASTERY_TIER_THRESHOLDS` (1/5/15) and `todayKey`, stores nothing, and needs no new counters, schema change, or dependency (`SCHEMA_VERSION` untouched).

Ordering rule (documented in the module header): one untried game, one longest-not-played tried game, one nearest-next-tier-threshold game (tier < 3, wins-gap ascending, then longest-not-played), skipping picked games and empty buckets; remaining slots fill in bucket order (untried → longest-not-played → nearest-threshold → rotated games order). Exact ties resolve by a rotation of the caller's games order keyed to the local day number — the only place the date enters, so distinct-signal priorities never change with the day while tied profiles (brand-new, all-equal signals) advance one place per day.

API for Phase 2: `todaysPicks(progress, games, now?)`, `todaysPicksDayKey(now?)`, `TODAYS_PICKS_COUNT = 3`, `PicksSignal`/`PicksProgress` types.

## Commands

| Layer | Command | Exit | Summary |
|---|---|---|---|
| unit (test-first red) | `pnpm vitest run src/__tests__/game/hub/todaysPicks.test.ts` | 1 | Failed as expected before implementation: `Failed to resolve import "../../../game/hub/todaysPicks"` |
| unit + typecheck (first run) | `pnpm vitest run src/__tests__/game/hub/todaysPicks.test.ts && pnpm typecheck` | 1 | 17/17 tests passed; typecheck failed with TS2532/TS2493 on tuple indexing in `gapOf` |
| unit + typecheck (after fix) | `pnpm vitest run src/__tests__/game/hub/todaysPicks.test.ts && pnpm typecheck` | 0 | 17/17 tests passed; `tsc --noEmit` (app + e2e) clean |
| lint/format | `pnpm exec biome check src/game/hub/todaysPicks.ts src/__tests__/game/hub/todaysPicks.test.ts` | 1 | Formatting + import-order findings only |
| lint/format fix | `pnpm exec biome check --write src/game/hub/todaysPicks.ts src/__tests__/game/hub/todaysPicks.test.ts` | 0 | Biome applied safe fixes to both files |
| unit + typecheck (final) | `pnpm vitest run src/__tests__/game/hub/todaysPicks.test.ts && pnpm typecheck` | 0 | 17/17 tests passed; typecheck clean (re-run after formatting) |
| lint/format (final) | `pnpm exec biome check src/game/hub/todaysPicks.ts src/__tests__/game/hub/todaysPicks.test.ts` | 0 | No findings |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-1 | Picks derive deterministically from existing signals (`lastPlayedAt`, `wins`, `tierOf`): untried first, then longest-not-played, then nearest tier threshold (1/5/15); stable tie-breaks; balanced mix; no stored pick state | `src/__tests__/game/hub/todaysPicks.test.ts` — "balanced mix" tests assert exact `[A, B, C]` (untried + longest-not-played + nearest), `[B, A, C]` (empty-bucket fill), and `[A, B, E]` (nearest-threshold ahead of recency, tier-3 excluded); no persistence in `src/game/hub/todaysPicks.ts` | verified |
| FR-2 | Local-calendar-date key; no stored state, no new counters | `todaysPicksDayKey` tests (morning/evening same day → same key, next day → next key); implementation routes through existing `todayKey` | verified |
| AC-1 | Same date + signals → identical picks (stable within the day) | "same date + same signals → identical picks, morning or evening"; repeat-call identity; progress key-order independence; inputs not mutated | verified |
| AC-2 | Next-day re-derivation under an injected date | Tied-profile test: day-two picks equal day-one picks shifted by one rotated position; brand-new profile picks differ next day; distinct-signal priorities unchanged across days by design (see Notes) | verified |
| AC-4 | Brand-new and all-played-today profiles still yield exactly 3 unique picks; null/degenerate signals never throw and never duplicate | Brand-new (missing and explicit-null entries identical), all-played-today exact `[A, C, B]`, degenerate NaN/Infinity/negative/string/number-stamp/unparseable signals, null progress, invalid injected date, duplicate games-list ids, and `< 3` unique games cases | verified |

## Evidence paths

- `src/game/hub/todaysPicks.ts` — derivation module
- `src/__tests__/game/hub/todaysPicks.test.ts` — 17 seeded tests (all clocks injected; stamps derived from fixed local dates)
- `conductor/tracks/20261210-todays-picks/verification/phase-1.md` — this report

## Deviations

None. Only the two `Touches` files were changed; no file outside them was edited.

## Notes

- Design interpretation for the primary/reviewer: the local date rotates only exact tie-breaks. A profile with distinct signals therefore yields the same priority-ordered picks on consecutive days (proven by the "signal priority dominates the date" test), while tied profiles re-derive daily. This keeps FR-1's signal priority unconditional ("untried first, then longest-not-played, then nearest threshold") and guaranteed-sane (the date can never promote the most-recently-played game as "longest-not-played"); the next-day change AC-2 requires is proven on tied profiles, including the brand-new profile.
- Untried follows existing precedent (`prewarm.ts`, `replayVariety.ts`): missing/empty/unparseable `lastPlayedAt` counts as never played; non-finite/negative wins sanitize to 0.
- Tests avoid wall-clock dependence per typescript style guide §6: fixed local `Date` instants are injected and `lastPlayedAt` stamps are derived from those same local dates, so the suite is timezone-independent.
- One `gapOf` typecheck fix was needed (tuple index by `MasteryTier` union): resolved with literal threshold indexes per tier, no behavior change.

## Primary verification

- At: 2026-12-10 (primary, independent re-run after subagent report)
- Command: `pnpm vitest run src/__tests__/game/hub/todaysPicks.test.ts && pnpm typecheck`
- Result: exit 0 — 17/17 tests passed, `tsc --noEmit` (app + e2e) clean
- Guard: `phase_guard.py --track 20261210-todays-picks --phase 1` → ok:true, clean tree, no state/secret violations, changed files exactly the two Touches files plus evidence
- Head at verification: `940051981e2c3680fee4cb21102165620ebb50dd`; phase commits squashed by primary into `e97b9daa` ("feat(hub): derive today's picks deterministically from play signals (completed tasks P1.T1, P1.T2, P1.T3)"), tree content unchanged by the squash
