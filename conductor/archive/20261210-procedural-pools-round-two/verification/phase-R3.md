# Phase R3 — Tower rework: Browser Journeys robot-path spec

Trigger: `CONDUCTOR_DECISION … action=rework` after the tower's verification
at archive head `b3ca742b` found the required check **Browser Journeys
(shard 2 of 2)** failed (run 48428941052, job 148749986672); shard 1 was
still in progress, Quality Gates and webkit/firefox/mobile-chromium passed.

## Diagnosis (real break, not a flake)

Check-run annotations showed the same assertion failing on all attempts
(initial + 2 retries):

```
[chromium] › e2e/journeys/robot-path.spec.ts:25:1 › Robot Path programs, repairs a stopped run and solves three rounds
Error: the strip holds six slots
Expected length: 6
Received length: 8
```

Phase 2 raised `MAX_COMMANDS` 6→8 and the strip always renders eight slots,
but the e2e journey (outside Phase 2's Touches, and not run by `pnpm verify`)
still asserted six. Deterministic failure, identical received array each
attempt — a stale expectation, not flakiness.

## Fix

`e2e/journeys/robot-path.spec.ts`:

- `expect(opening.slots, "the strip holds six slots").toHaveLength(6)` →
  `"the strip holds eight slots"` / `toHaveLength(8)`
- `RUN_TIMEOUT` comment "up to six commands" → "up to eight commands"

The sibling `toHaveLength(6)` in `fix-it-machine.spec.ts` counts the
adaptive answer window and is unrelated; untouched.

## Verification

- Local reproduction: `pnpm exec playwright test e2e/journeys/robot-path.spec.ts --project=chromium`
  → 1 passed (34.8s), exit 0.
- `pnpm typecheck` (includes `e2e/tsconfig.json`) → exit 0.
- CI re-watch on the new head is performed by the primary before the fresh
  `awaiting-merge` report to the tower.
