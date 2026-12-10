# Phase 1 Verification — Prompt pools and rotation logic

- Track: 20261210-co-play-prompts — Co-play prompts for grown-up and child
- Phase: 1 — Prompt pools and rotation logic (P1.T1 curated pools, P1.T2 seeded rotation)
- Date: 2026-12-10
- Branch: feature/20261210-co-play-prompts
- Base commit: 220ccf7e19d9bdca291157c140528f7f5570487d
- Head commit: ed6d81715c81524959c6f8117cd69951ba99c2df (`feat(game): add co-play prompt pools and seeded rotation`)
- Result: verified — the phase-contract verification passes; `pnpm verify` is red only at the living-docs validator (see Deviations), which is the primary's docs-sync step

## API delivered

`createCoPlayPromptDealer(rng = Math.random).next(gameId)` — one dealer per
playthrough (created per scene visit with the scene's seeded `Rng`), dealing
from a lazy per-game shuffled bag. The `rng` is drawn from only when a bag is
first shuffled or reshuffled after exhaustion, never on an ordinary deal.
Nothing is persisted. Rationale and copy principles are documented in the
`src/game/coPlayPrompts.ts` module header for Phase 2.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| TDD red | `pnpm vitest run src/__tests__/game/coPlayPrompts.test.ts` | 1 | Expected red before implementation: failed to resolve `../../game/coPlayPrompts` (module absent), 0 tests run |
| Phase verification | `pnpm vitest run src/__tests__/game/coPlayPrompts.test.ts` | 0 | 1 file, 12 tests passed (1.61s; re-run after the format fix also 0, 12 passed in 2.39s) |
| Full gate, attempt 1 | `pnpm verify` | 1 | Stopped at `biome check`: one format line in the new test (line 213). Fixed to Biome's formatting |
| Full gate, attempt 2 | `pnpm verify` | 1 | Biome + typecheck passed; coverage run 3923/3924 tests — one unrelated 30s timeout in `hubScene.test.ts` "resolves every art key of every game to its group's markup". Stopped before build/docs layers |
| Full gate, attempt 3 | `pnpm verify` | 1 | Biome, typecheck, coverage (185 files, 3924 tests, all passed), build, bundle, module-size, texture, and PWA validators passed; final `validate-docs` step failed with 16 failures — living docs state the old suite counts (184 files / 3,912 tests), derived truth is now 185 files / 3,924 tests (this phase added 1 test file / 12 tests) |

Commands were run synchronously in the foreground. Subsequent `pnpm verify`
attempts stopped at the first failing layer of the `&&` chain, which is why
attempts 1–2 did not reach the docs validator far enough to surface it.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-1 | A curated prompt is dealt per in-scope game in seeded no-repeat rotation: no repeat within a full pool cycle, reshuffle only on exhaustion, deterministic for a seed | `createCoPlayPromptDealer` tests: full-cycle no-repeat per game through one dealer instance, interleaved per-game bags, reshuffle-after-exhaustion over two cycles, determinism (`mulberry32(42)`), rng drawn only on (re)shuffle | Pass |
| FR-5 | Coverage is exactly the six enumerated games (`feelings-faces`, `story-order`, `how-many`, `add-it-up`, `pattern-builder`, `odd-one-out`), guarded against `GAME_REGISTRY` | Coverage-guard test compares `CO_PLAY_GAME_IDS` and pool keys against the spelled-out six and against the 25-entry `GAME_REGISTRY`; `Record<CoPlayGameId, …>` also enforces key-exactness at typecheck | Pass |
| AC-1 | Pools hold 6–8 copy-screened prompts per game: short, non-empty, unique, adult-facing second person, never corrective, no round-state knowledge | Copy-screen tests: 7 lines/game, ≤60 chars, trimmed, unique, imperative openers (Ask/Count/…), no corrective phrasing (`wrong`, `try again`, …); full-cycle tests prove every deal comes from the pool | Pass |

## Evidence paths

- `src/game/coPlayPrompts.ts` — pools, `CO_PLAY_GAME_IDS` / `CoPlayGameId`, `createCoPlayPromptDealer`
- `src/__tests__/game/coPlayPrompts.test.ts` — 12 tests (coverage guard, copy screen, rotation)
- `conductor/tracks/20261210-co-play-prompts/verification/phase-1.md` — this report

## Deviations

- No files outside `Touches` were changed by the executor.
- Deferred to the primary (product docs are outside this phase's `Touches`
  and forbidden to the executor): `pnpm verify`'s `validate-docs` step needs
  the living-docs suite counts refreshed to the derived truth created by this
  phase — 185 test files / 3,924 tests — in `README.md` (line 55),
  `docs/TDD.md` (lines 1390, 1396), and `docs/perf-baseline.md` (lines 3,
  643, 982, 1015, 1076). Until that sync lands, `pnpm verify` will exit 1 at
  the docs step even though every code layer passes.

## Notes

- Design choice recorded for Phase 2: the dealer/factory API was chosen over
  a stateless `nextPrompt(gameId, rng)`, because repeated stateless calls
  with an advancing rng cannot guarantee no-repeat within a playthrough.
  Tests prove the no-repeat and reshuffle guarantees through the dealer
  instance over full cycles, per the brief's test-design trap.
- The hub-scene timeout in full-gate attempt 2 did not recur in attempt 3
  (all 3924 tests passed); it is recorded here as observed, not investigated,
  as it is unrelated to this phase's pure-logic module (nothing imports it
  yet outside its test).
- The first targeted run triggered a one-off `pnpm` install (382 packages)
  in this worktree; no lockfile or manifest changed (`git status` clean
  outside the two `Touches` files before committing).

## Primary verification

- Phase Guard (summaries compressed): `ok: true`, no blockers, clean tree,
  changed set = the two `Touches` files + this evidence file, no state or
  secret violations, squash guard allowed.
- Independent re-runs by the primary: targeted suite exit 0 (1 file, 12
  tests passed, 14.79s); `pnpm check` exit 0 (428 files, no fixes);
  `pnpm typecheck` exit 0.
- Accepted records: `ed6d8171 feat(game): add co-play prompt pools and seeded
  rotation` (work) + `e1322dd8 docs(conductor): record phase 1 verification
  evidence`, squash-folded into the single feat commit for this phase.
- Living-docs count sync (185 files / 3,924 tests) is carried to Phase 3
  docs sync, where counts change again; the executor's final `pnpm verify`
  attempt is documented above as failing only at `validate-docs` on those
  stale counts, with every code layer green.
