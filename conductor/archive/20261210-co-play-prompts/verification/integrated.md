# Phase 3 (final) — integrated verification

Track: `20261210-co-play-prompts` · Phase base: `b16fd83c8e329eb83b40256dc143460196d407e3` ·
Branch: `feature/20261210-co-play-prompts` · Date: 2026-12-10

Phase 3 closes AC-5 (browser journeys prove a co-play prompt actually shows between
rounds, not merely that the games complete) and AC-6 (living docs describe the
feature and state the current suite truth), and finishes with a fully green
`pnpm verify`.

## Commits in this phase

| Commit | Subject |
|---|---|
| `8946a2bb` | test(e2e): expose co-play prompt strip on bridge (deviation) |
| `ea8d7608` | test(e2e): assert co-play prompt appears between rounds |
| `30bdbf39` | docs(co-play): sync living docs for grown-up prompts |
| `d7343b89` | style(e2e): biome-format coPlayPrompt bridge probe |

(The evidence file itself is committed on top of these; see branch log.)

## P3.T1 — Journey positive controls (AC-5)

Both journeys now assert the between-rounds prompt directly, so each fails if no
prompt is showing between rounds — mere completion is not sufficient:

- After each correct round, `waitForCoPlayPrompt(page)` must resolve a non-empty
  prompt (`"a grown-up co-play prompt shows between rounds"`): Story Order right
  after each round's drag completes and before `waitForRoundIndex(round + 1)`;
  Add It Up right after the correct tap and before waiting for the next round.
- At the start of every round after the first, the previous prompt must be gone
  (`"the previous co-play prompt clears before the next round plays"`), proving
  the strip also clears instead of lingering.

`waitForCoPlayPrompt` polls in-page per animation frame until the strip is
visible with non-empty text, because the strip lives only in the ~700 ms
celebration window and driver round-trips could straddle it on a loaded runner.

### TDD red → green record

1. **Red (before the probe existed):** journeys edited first, then
   `pnpm playwright test e2e/journeys/story-order.spec.ts e2e/journeys/add-it-up.spec.ts`
   failed, exit 1 — `SyntaxError: The requested module '../fixtures/game' does
   not provide an export named 'coPlayPrompt'` (no tests found). This is the
   recorded red run.
2. **Stale-dist attempt:** after the probe commit, the same command failed with
   `TypeError: bridge.coPlayPrompt is not a function` in both journeys because
   the managed preview served the previously built `dist` bundle. An explicit
   `pnpm build` followed by the same command passed: **2 passed (24.3s)**
   (Add It Up 10.8s, Story Order 20.4s). The bridge code ships in the built
   chunk, so the journeys exercise the shipped artifact.

### Deviation — minimal bridge probe (`8946a2bb`, separately flagged)

Observability required a bridge probe, mirroring the watch-me precedent
(`fad1c64a` / `8d75516e`) at the same minimal size. No scene changes were
needed: the probe reads each wired scene's existing runtime `promptStrip`
(`isVisible` / `prompt` getters) through the same cast `E2ESceneProbe` already
uses for `watchMeDemo`.

- `src/game/e2eBridgeTypes.ts` — new `E2ECoPlayPromptState`
  (`{ visible: boolean; prompt: string }`) and `E2EBridge.coPlayPrompt()`
  (hidden/empty in scenes with no strip and outside the celebration window).
- `src/game/e2eBridge.ts` — `promptStrip` probe field and the `coPlayPrompt`
  bridge method.
- `e2e/fixtures/game.ts` — `coPlayPrompt(page)` read and the rAF-polling
  `waitForCoPlayPrompt(page)` helper.
- `src/__tests__/game/e2eBridge.test.ts` — the exact sorted bridge-keys pin
  gains `"coPlayPrompt"` (smallest-necessary mechanical update outside the
  brief's Touches, flagged here as part of this deviation; same shape as the
  watch-me pin commit `8d75516e`). Unit run after the pin update:
  `pnpm exec vitest run src/__tests__/game/e2eBridge.test.ts` — 49 passed.

A later biome-format fix to the probe landed as its own commit (`d7343b89`);
history was not amended.

## P3.T2 — Living-docs sync (AC-6)

Docs describe the feature (six games; tap-to-hear only, never auto-spoken;
non-blocking; prompts-only — the grown-up never answers and scoring/narration
do not change; in-memory seeded rotation with no persisted state) and were
adjusted by this feature's delta only, leaving unrelated pre-existing figures
untouched:

- `docs/PRD.md` §4.2 — new "Co-play prompts" paragraph after Watch-me
  demonstrations (no new numbered subsection).
- `docs/TDD.md` — Contents + new §5.11 `CoPlayPromptStrip` (after §5.10, no
  renumbering); §4.3 "Co-play prompt hook" paragraph; §2.2 tree deltas
  (components 18→19 files with `CoPlayPromptStrip.ts`; game 73→74 files /
  43→44 modules with `coPlayPrompts.ts`); §5 intro twenty-five→twenty-six
  modules (top level twelve→thirteen); §7.1 `coPlayPrompts.ts` module row.
- `conductor/product.md` §3.2 — new "Co-Play Prompts for Grown-Ups" bullet
  after Watch-Me Demonstration.
- `README.md` — snapshot counts, components tree (25→26 files, strip named),
  `coPlayPrompts` named in the game-modules line, and a Motion & Feedback
  sentence for the between-rounds strip.
- `docs/perf-baseline.md` — the four current-living suite-count rows refreshed.

### Suite-truth derivation

Counts were refreshed to the truth derived by `node scripts/validate-docs.js`'s
own collect-only `vitest list` run — **186 test files / 3,941 tests** — not
copied from Phase 2 (Phase 3 added no vitest files or tests, and the full
`pnpm verify` coverage run independently reported 186 files / 3,941 tests).

Honest run record: the first `validate-docs` run in this phase failed at the
derivation step itself (repeated `[vitest-pool]` worker-start timeouts on a
loaded machine; no counts were checked and no doc was blamed). On the later
run the derivation succeeded and flagged only the `docs/perf-baseline.md`
header line (the dated v1.28.0 header still carried `184 test files` /
`3,912 tests`); per the brief's allowance for validator-flagged figures, only
that header's two count numbers were refreshed (186 / 3,941), its dated
framing otherwise untouched. The rerun then passed 5/5.

## P3.T3 — Verification commands (exact)

| Command | Result |
|---|---|
| `pnpm playwright test e2e/journeys/story-order.spec.ts e2e/journeys/add-it-up.spec.ts` | exit 0 — 2 passed (after `pnpm build`; see stale-dist note above) |
| `node scripts/validate-docs.js` | exit 0 — 5 passed, 0 failed (suite truth derived: 186 files / 3,941 tests) |
| `pnpm verify` | exit 0 — fully green (see below) |

`pnpm verify` attempts, honestly recorded:

1. Attempt 1 — exit 1 at `biome check`: formatter wanted the bridge ternary in
   `src/game/e2eBridge.ts` reformatted. Fixed and committed separately
   (`d7343b89`), no amend.
2. Attempt 2 — exit 1 in coverage only: 3,940/3,941 tests passed; the single
   failure was `src/__tests__/game/hub/artGroups.test.ts` timing out at its
   30 s limit under full-suite worker load (186 isolated workers), unrelated
   to this track's changes.
3. Attempt 3 — **exit 0, fully green**: biome check (430 files), typecheck
   (app + e2e), coverage suite **186 files / 3,941 tests passed** with
   Statements 96.61% (9619/9956), Branches 89.1% (3139/3523),
   Functions 95.82% (2112/2204), Lines 97.93% (8919/9107) — all above the
   90 / 85 / 88 / 95 thresholds; `vite build` (521 modules); bundle validation
   passed; module-size guard passed (9 pre-existing >400-line warnings, none
   in files this phase touched beyond the bridge types' pre-existing warning);
   texture guard passed; PWA validation 16 passed / 0 failed; document
   validation 5 passed / 0 failed.

## Scope compliance

- No gameplay, scoring, narration, or scene-wiring code changed in this phase;
  the only `src/` changes are the flagged bridge-probe deviation above.
- No `plan.md` / `spec.md` / `metadata.json` / `tracks.md` / `review.md` /
  `pr.md` / package / lockfile edits. Secret scans over every file committed
  in this phase found no credential material (generic pre-existing prose
  mentions of "secret"/"token" only).
- Local commits only; nothing pushed.

## Files changed in this phase

- `src/game/e2eBridge.ts`, `src/game/e2eBridgeTypes.ts` (deviation probe)
- `e2e/fixtures/game.ts` (deviation probe helpers)
- `src/__tests__/game/e2eBridge.test.ts` (deviation pin update)
- `e2e/journeys/story-order.spec.ts`, `e2e/journeys/add-it-up.spec.ts`
- `docs/PRD.md`, `docs/TDD.md`, `docs/perf-baseline.md`, `README.md`,
  `conductor/product.md`
- `conductor/tracks/20261210-co-play-prompts/verification/integrated.md` (this file)

## Primary verification

- Phase Guard reported `ok: false` on two artefacts of its own parsing, not
  on the diff: it flags `conductor/product.md` and this evidence file as
  forbidden conductor state because the plan's Phase 3 Touches line is
  brace/backtick-shaped (the brief explicitly authorised both files), and it
  expects `verification/phase-3.md` where the plan's P3.T3 names
  `verification/integrated.md`. Squash guard allowed; tree clean; no secret
  violations.
- Independent re-runs by the primary at head `c672b406`:
  `node scripts/validate-docs.js` exit 0 (5/5, truth 186 files / 3,941
  tests); `pnpm check` exit 0 (430 files); `pnpm typecheck` exit 0;
  `pnpm vitest run src/__tests__/game/e2eBridge.test.ts` exit 0 (49 passed);
  `pnpm playwright test e2e/journeys/story-order.spec.ts
  e2e/journeys/add-it-up.spec.ts` exit 0 (2 passed);
  `pnpm verify` attempt 1 exit 1 solely on the known environmental
  `artGroups.test.ts` 30s cold-cache timeout (3,940/3,941; the file passes
  warm in 10.78s), attempt 2 **exit 0 fully green** (186 files / 3,941
  tests; coverage Statements 96.6%, Branches 89.07%, Functions 95.82%,
  Lines 97.93%; build 521 modules; bundle/module-size/texture/PWA 16/0/docs
  5/0 validators all passed).
- Diff inspection: the bridge-probe deviation is minimal and mirrors the
  watch-me pattern exactly (probe shape + typed state + bridge key +
  fixture helper + sorted-key pin test); no scene files changed; journeys
  assert visibility in the between-rounds window (positive control), not
  mere completion. All five deviations in the executor's report are
  accepted.
- The five Phase 3 commits (`8946a2bb`, `ea8d7608`, `30bdbf39`, `d7343b89`,
  `c672b406`) are left unsquashed: they are already atomic and conventional
  (probe deviation isolated, journeys, docs sync, style fix, evidence) and
  this file references them by hash.
