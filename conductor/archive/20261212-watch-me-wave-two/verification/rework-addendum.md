# Rework addendum — Browser Journeys first-gesture consumption (PR #130)

Post-completion rework requested by the control tower after CI on head
`ab93e607` failed both Browser Journeys shards deterministically:

- `e2e/journeys/repeat-machine.spec.ts:49` — "the move card sets the program's
  move": expected `"wave"`, received `null`.
- `e2e/journeys/robot-path.spec.ts:53` — "every tapped arrow reaches the
  strip": one tapped arrow missing, varying per retry.

## Root cause

Proven by negative control (below): in a settled silent session the newly
wired RM-24 demo autoplays, and the journey's first gesture is legitimately
consumed as the demo-skip tap (FR-4: any tap ends the demo and is consumed).
Headless CI Chromium has no voices, so availability settles `unavailable`;
whether the demo is still playing when the first tap lands is a timing race,
which is why Robot Path's missing arrow varied per retry. The journeys were
written against voiced sessions (before this track those scenes had no demo),
so their no-consume assumption broke only where the demo now exists.

Production behaviour is correct and unchanged: silent autoplay stays, per
spec. The fix is in the journey harness conditions only.

## Negative control (local, deterministic reproduction)

Temporarily seeding robot-path with a settled-unavailable engine (empty
`getVoices()`, `voiceschanged` fired after the round was ready, tap ~250 ms
later) reproduced the exact CI signature: commands `["right"]` instead of
`["up", "right"]` — the first tap (`up`) was consumed by the demo. The
temporary seed was reverted; the shipped fix is the voiced seed below.

## Audit of wave-two journeys (same first-gesture exposure)

| Spec | First-gesture assertion at risk | Seeded |
|------|---------------------------------|--------|
| robot-path.spec.ts | first palette tap must reach the strip | yes |
| repeat-machine.spec.ts | first move-card tap must set `program.action` | yes |
| shape-sorter.spec.ts | first drag must place a shape (loop then marks it placed) | yes |
| animal-trace.spec.ts | first trace stroke must advance the path | yes |
| story-order.spec.ts | first panel drag must land in its slot | yes |
| memory-match.spec.ts | first card tap must flip as first pick | yes |
| fix-it-machine.spec.ts | innocent-card look must increment `wrongTaps` | yes |
| tap-to-place.spec.ts | Shape Sorter tap-select / Animal Trace first ring tap | yes (both tests) |

Number Order, Word Builder, Pattern Builder, Decode It, Musical Memory and
Pop Freeze have no dedicated journey specs (boot-only via `launch-all`), so
they have no first-gesture assertions to expose. Shard 1's failure on
`ab93e607` is covered by the same audit set; the CI re-run on the new head is
the proof.

## Fix

- `e2e/fixtures/game.ts`: new `seedVoicedEngine(page)` — init-script speech
  stub reporting one installed voice, so availability reads `available` from
  the first check and no demo autoplays in seeded journeys.
- The eight specs above call it before `openHub(page)`.
- No production code changed. Silent-session behaviour remains covered by
  the unit suites (`watchMeDemo.test.ts`, `watchMeDemoScenes.test.ts`).

## Verification (local, on the fix)

- Negative control: robot-path FAILS as in CI under a settled-unavailable
  seed (first arrow consumed), passes under the voiced seed.
- `pnpm exec playwright test --project=chromium` on the eight specs:
  **9 passed** (robot-path, repeat-machine, shape-sorter, animal-trace,
  story-order, memory-match, fix-it-machine, tap-to-place ×2).
- `biome check` on all touched files: clean. `tsc --noEmit -p
  e2e/tsconfig.json`: exit 0.
- Full-journey CI on the new PR head: pending at re-report time;
  Browser Journeys (both shards) must be green before any merge decision.
