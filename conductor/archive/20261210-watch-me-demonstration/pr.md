## Summary

Adds a "watch me" demonstration for silent or first-round play (RM-24): a shared ghost-hand component glides to the correct answer, presses it, and fades, handing control back to the child. It autoplays on the first round only when speech cannot be heard (sound effects off, or text-to-speech voices unavailable), and every wired scene gains a persistent, textless watch-again glyph that replays the demonstration on demand. Voiced play is unchanged.

## Track

- **ID:** `20261210-watch-me-demonstration`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261210-watch-me-demonstration/spec.md`](conductor/archive/20261210-watch-me-demonstration/spec.md)
- **Plan:** [`conductor/archive/20261210-watch-me-demonstration/plan.md`](conductor/archive/20261210-watch-me-demonstration/plan.md)
- **Review:** [`conductor/archive/20261210-watch-me-demonstration/review.md`](conductor/archive/20261210-watch-me-demonstration/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Shared demo component and hand art | `WatchMeDemo` ghost-hand (glide→press→fade, reduced-motion form, consumed taps) + `icon_hand` SVG registered in preload | verified | `8fae1d6a` | Shell asset count 64→65 / 217→218 updated in count-pinned suites |
| 2: Silent trigger and watch-again glyph | First-round silent autoplay gate (pending voice never fires) + persistent ≥44pt textless glyph | verified | `eb3937b1` | Subscription released on start/first-answer/destroy; glyph no-ops while transitioning |
| 3: Wire the twelve tap-choice scenes | Per-scene correct-target hooks, trigger+glyph adoption, coverage guard | verified | `484757d6` | Lifecycle implemented once in `ChoiceRoundScene` behind an opt-in hook (ShadowMatch/BigSmall wired individually); guard proves exactly the twelve ids wired and out-of-scope scenes unwired; drag scenes show a press (no drag) — recorded limitation |
| 4: Docs sync and integrated verification | Living docs describe the behaviour; full gates green | verified | `cde3d10f` | `pnpm verify` exit 0 incl. bundle budget (188.8 kB ≤ 200 kB) |

## Requirements

- [x] `FR-1` — Ghost hand performs one correct tap (glide→press→fade) then hands over (test: `src/__tests__/components/watchMeDemo.test.ts`)
- [x] `FR-2` — Autoplay iff first round, scene just entered, and speech cannot be heard (`!sfxEnabled` or voice `unavailable`; `pending` never triggers) (test: `src/__tests__/components/watchMeDemo.test.ts`, `src/__tests__/scenes/watchMeDemoScenes.test.ts`)
- [x] `FR-3` — Persistent textless ≥44pt watch-again glyph on wired scenes replays the current target (test: `watchMeDemoScenes.test.ts`)
- [x] `FR-4` — Any tap during the demo is consumed and never counts as an answer (test: `watchMeDemo.test.ts`, `watchMeDemoScenes.test.ts`)
- [x] `FR-5` — Exactly twelve games wired; the other thirteen unchanged (test: coverage guard in `watchMeDemoScenes.test.ts`)
- [x] `FR-6` — Reduced-motion form: appear-at-target + scale pulse, no travel (test: `watchMeDemo.test.ts`)
- [x] `NFR` — No persistent state/settings/storage change; first-round derived per visit; no input trap; bundle within budget (`pnpm verify`)
- [x] `AC-1`..`AC-6` — covered per `verification/integrated.md` per-AC evidence map

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit | `pnpm test:coverage` | pass — 184 files / 3,912 tests | `conductor/archive/20261210-watch-me-demonstration/verification/integrated.md` |
| lint | `pnpm check` | pass | `verification/integrated.md` |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md` |
| build | `pnpm build` + bundle/texture/PWA/docs validators | pass — shell 188.8 kB ≤ 200 kB | `verification/integrated.md` |

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 0 findings
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- `ChoiceRoundScene` opt-in hook instead of twelve duplicated scene wirings (default off; out-of-scope subclasses proven unwired). Lower drift risk than 12 copies.
- Drag scenes (ShadowMatch, BigSmall) demonstrate a press on the correct piece but cannot perform the drag gesture; recorded in phase-3 evidence.
- Media: no capture attached. The silent-autoplay flow needs a live browser session in a voiced/unvoiced state; no capture was taken rather than fabricating one (playwright/e2e coverage exercises the flow).

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration, settings, or storage changes to roll back; reverting restores prior play exactly.
