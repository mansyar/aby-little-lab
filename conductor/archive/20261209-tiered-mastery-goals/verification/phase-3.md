# Phase 3 Verification — Seeded-Wins Journey, Docs, Full Gate

- Track: 20261209-tiered-mastery-goals — Add tiered mastery goals beyond the first-completion sticker
- Phase: 3 — Seeded-Wins Journey, Docs, Full Gate
- Date: 2026-12-09
- Branch: t3/conductor-track-20261209-tiered-mastery-goals
- Base: b1ef70ff
- Head: 60db0702 (evidence commit follows; see `git log --oneline b1ef70ff..HEAD`)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Browser (exact brief verification) | `pnpm build && pnpm exec playwright test e2e/journeys/mastery-tiers.spec.ts` | 0 | Vite build ok (506 modules; Phaser chunk-size advisory only). Chromium: 2 passed — "a win that reaches five wins replays the tier-2 celebration gold-framed" (25.9s), "a profile already past fifteen wins shelves tier 3 silently on hub load" (19.6s) |
| Full gate (P3.T3.1) | `pnpm verify` | 0 | biome check 418 files clean; `tsc --noEmit` (app + e2e) clean; `vitest run --coverage` 181 files / 3,772 tests passed, coverage 96.85% stmts / 89.7% branch / 95.97% funcs / 98.03% lines (thresholds met); build ok; bundle, module-size (7 pre-existing warnings, 0 failures), textures (76.42 MiB typical tier ≤ 80 MiB), PWA (16/16), validate-docs (5/5, incl. "living docs state the current test-suite truth") all passed |

Two gate defects were found and fixed during this phase (each within the
two-fix allowance): biome import sorting in the new spec (`2a84d18b`), and a
`Buffer.toString("base64")` call that the e2e tsconfig does not type — the
harness now passes screenshot bytes to the in-page sampler via a Blob URL
(`fe103228`, formatted by `60db0702`). The exact verification command was
re-run green after the fix.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-3 | Seeded-wins Chromium journey proves the tier-up moment and silent tier-3 derivation in the browser | `e2e/journeys/mastery-tiers.spec.ts`: seeds 4 wins for Animal Trace through the real `abby-little-lab:v2` payload (`seedWinsProfile` in `e2e/fixtures/game.ts`), completes one session, polls stored wins 4→5, polls gold celebration ring >0.5 while in scene (tier-2 treatment), waits unaided Hub return, asserts `stickerCount` stays 1 (replay earns no duplicate), polls tier-2 shelf gold >0.35. Second test seeds 20 wins, opens Hub, asserts wins still 20, tier-3 shelf gold >0.35 with side-dot gold >0.12, and centre celebration gold <0.25 (no celebration on load). 2 passed in Chromium (command row above) | PASS |
| NFR-4 | Living docs describe mastery tiers | `docs/TDD.md`: `masteryTiers.ts` tree/table rows, `completeGame` crossing language, "**Mastery tiers.**" paragraph (derivation-only tier, shelf floor, tints/frame/dots, session-end-only celebration, silent load/restore/reset, parent words). `docs/PRD.md`: §1.5 return flow, §4.4 tier paragraphs, §4.7 mastery-tier phrase. Commit `775e40fe` | PASS |
| AC-6 | Schema/backup behavior byte-for-byte unchanged; validators pass | No `src/` change in this phase (journey + docs only); journey seeds the unchanged v1-schema payload and the app reads it unmodified. `pnpm verify` validators (bundle, module-size, textures, PWA, docs) all passed | PASS |
| AC-7 | Journey green and full `pnpm verify` gate green | Exact verification command exit 0 (2 passed); `pnpm verify` exit 0 (all layers, incl. validate-docs suite-truth after the count refresh) | PASS |

## Evidence paths

- `e2e/journeys/mastery-tiers.spec.ts` — seeded-wins journey (tier-up + silent tier-3)
- `e2e/fixtures/game.ts` — `seedWinsProfile`, `storedWins`, `goldSampleFraction` helpers
- `docs/PRD.md`, `docs/TDD.md` — mastery-tier behavior descriptions
- `README.md`, `docs/perf-baseline.md`, `docs/TDD.md` — suite-count refresh to derived truth (181 files / 3,772 tests, matching the `pnpm verify` run above)

## Deviations

- `README.md`, `docs/perf-baseline.md` — suite-count refresh (180/3,739 → 181/3,772) outside the brief's Touches list, required by the brief's additional-refresh note so `pnpm verify` could go green; `docs/TDD.md` counts refreshed in the same commit (`775e40fe`). No code changed to satisfy docs.
- No bridge (`src/game/e2eBridge*`) extension: tier celebration/shelf treatment is asserted on rendered pixels (gold frame/dots sampled from screenshots via existing canvas geometry helpers) rather than through a new bridge signal, keeping production code untouched.

## Notes

- Commits in this worktree, all ancestors of HEAD and confirmed with `git rev-parse --short HEAD` + `git log --oneline b1ef70ff..HEAD`: `1de5bfed` (journey + seeding helpers), `775e40fe` (docs), `2a84d18b` (biome import sort), `fe103228` + `60db0702` (typed screenshot decode + formatting).
- `pnpm verify` previously failed only on validate-docs suite counts (and, in this phase's first attempt, the two harness defects above); it is now fully green at 181 files / 3,772 tests, which is exactly the refreshed doc truth.
- plan.md/spec.md/metadata.json/tracks.md/review.md/pr.md untouched; stayed on branch `t3/conductor-track-20261209-tiered-mastery-goals`; nothing pushed.

## Primary verification

- Guard: phase_guard.py ok=true (base b1ef70ff), no state/secret violations; recorded deviations: README.md + docs/perf-baseline.md suite-count refresh.
- Exact verification re-run by primary: \pnpm build && pnpm exec playwright test e2e/journeys/mastery-tiers.spec.ts\ exit 0 — 2 passed (tier-2 celebration at 5 wins; silent tier-3 shelf at 20 seeded wins).
- Full gate: subagent \pnpm verify\ exit 0 at final head (all stages incl. validate-docs 5/5). Note: first Phase 3 report was false (SHAs absent from repo); redone and re-verified here. One transient preview-server MIME flake recorded by subagent; clean on rerun.

