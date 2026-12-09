# Phase 2 Verification — Overview guidance block

- **Track:** 20261209-progress-interpretation
- **Phase:** 2
- **Date:** 2026-12-09
- **Branch:** `feat/20261209-progress-interpretation`
- **Base:** `48d486955dcf367ab800c49615d17d019a6d8416` (phase-2 launch HEAD)
- **Head (before this evidence commit):** `a8cfc67dd74add9308eb78da3364bd131126067e`
- **Result:** verified

## Task checklist

- [x] **P2.T1.1: Derive guidance once per render from the viewed profile** — `render()` derives `deriveInsightsGuidance(progress, now).line` once per render, where `progress` is `getProgress(viewedId)` (the viewed profile, never the active one) and `now` is the same instant passed to `summariseInsights`.
- [x] **P2.T1.2: Draw the fourth Overview block and publish it in drawn-lines state** — page 0 draws `[...summary.lines, guidanceLine]` with the statements' existing text style (24px, centered, 430px wrap) and pushes each line to `pageLines` as drawn, so `e2eState().lines` carries the guidance fourth on page 0 only. No classification is recomputed in the overlay; Phase 1's `line` is printed directly.
- [x] **P2.T2.1: Assert page-0 statements plus guidance or fallback** — new `ProgressOverlay — overview guidance block` describe: exact low-accuracy line after the three statements (plus style/wrap and no-deficit-words assertions), exact FR-5 fallback when every game is settled, and the untried invitation on a brand-new profile.
- [x] **P2.T2.2: Assert profile switching, page count, rows, and sticker album remain unchanged** — switch test (AC-8) and page-0-only/invariants test (AC-10) below; the pre-existing row, paging, band-spread and album suites pass unchanged.

## Layout note (why the pitch changed)

Four blocks at the old 100px pitch would put the fourth block's wrapped lines across the page counter (`centerY + 175`) and the activity strip. Phaser's text line height is the font size (`GetTextSize`: `fontSize` per line), so a maximally wrapped three-line block stands 72px tall. `OVERVIEW_LINE_PITCH` is therefore 78: every block clears the next, and the fourth (top at −150 + 3×78 = +84, worst-case bottom +156) clears the page counter. Start Y, chips, title, counter/chevrons, activity strip, adaptive note, rows and album positions are all unchanged — only the Overview statement spacing tightened.

## Commands run

| Command | Exit | Summary |
| --- | --- | --- |
| `pnpm test -- --run src/__tests__/components/settings/ProgressOverlay.test.ts` | 0 | Full suite ran under the filter: 167 files / 3,621 tests passed |
| `pnpm check` | 0 | Biome clean, 397 files |
| Primary gate, first run (exact command below) | 1 | Everything passed except `validate-docs`: eight documented counts still read 3,616 tests (see Deviations) |
| Primary gate, final run (exact command below) | 0 | All steps pass |

Primary command (exact):

```
pnpm check && pnpm typecheck && pnpm test -- --run && pnpm test:coverage && pnpm build && node scripts/validate-bundle.js && node scripts/validate-module-size.js && node scripts/validate-textures.js && node scripts/validate-pwa.js && node scripts/validate-docs.js
```

Final-run results:

- `pnpm check`: 397 files clean.
- `pnpm typecheck`: clean (app + e2e).
- `pnpm test -- --run`: **167 test files / 3,621 tests passed** (3,616 baseline + 5 new).
- `pnpm test:coverage`: same 167 / 3,621 passed; totals 96.92% statements, 90.10% branches, 96.26% functions, 98.09% lines (gate 95/88/85/90 met).
- `pnpm build`: built (503 modules; pre-existing Phaser chunk-size warning only).
- `validate-bundle`: PASS (shell entry 194.4 kB ≤ 200 kB).
- `validate-module-size`: PASS with the 3 pre-existing warnings on unrelated files (`SettingsPanel.ts` 411, `e2eBridgeTypes.ts` 459, `RepeatMachineScene.ts` 463). `ProgressOverlay.ts` stays under the 400-line warning budget.
- `validate-textures`: PASS.
- `validate-pwa`: 16 passed / 0 failed.
- `validate-docs`: 5 passed / 0 failed (after the count sync below).

## Acceptance criteria — what the overlay tests assert

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-8 | Switching viewed profiles changes guidance; active profile and stored data unchanged | New switch test: p1 seeded Shape Sorter 4/10 (40% low-accuracy), p2 (active after `addProfile`) seeded Animal Trace 5/10 (50%). Opening shows the Animal Trace line only; tapping p1's chip swaps to the Shape Sorter line (asserted in drawn text and `e2eState().lines[3]`), `getActiveProfile().id` stays `"p2"`, and `JSON.stringify(getProfiles())` is byte-identical before/after browsing. | Pass |
| AC-10 | Exactly one guidance block on page 0; rows, pagination, sticker album, child-facing behavior unchanged | New invariants test: page 0 publishes 4 lines and `1 / 7` with `pageCount` 7; page 1 has no guidance text, empty drawn lines, 6 row icons and `2 / 7`; the album page is still last (`7 / 7`, `0 of 25 stickers`) with no guidance; re-opening lands on page 0 with the guidance back. Pre-existing suites for rows, paging clamps, band readout, adaptive note states and the album visual/read-only contract pass unmodified. | Pass |
| FR-4 / FR-5 (via P2.T2.1) | Neutral guidance or exact fallback on page 0 | Exact strings pinned: low-accuracy Shape Sorter line (40% evidence, deficit-word regex negative), exact fallback `GUIDANCE_FALLBACK_LINE` with all 25 games settled at 9/10, untried invitation for the first registry game. Guidance text object asserted to share the statements' 24px/center/430px-wrap style (NFR-4: category and evidence carried in text). | Pass |

## Commits

- `59675aa3` — `feat(settings): render derived guidance as fourth Overview block` (`src/components/settings/ProgressOverlay.ts`)
- `0a2315db` — `test(settings): pin guidance block, fallback and profile switching` (`src/__tests__/components/settings/ProgressOverlay.test.ts`)
- `a8cfc67d` — `docs: sync documented test-suite counts to 167 files / 3,621 tests` (see Deviations)

## Deviations

- **`README.md`, `docs/TDD.md`, `docs/perf-baseline.md`** (outside the brief's `Touches`): the eight suite-count claims were refreshed from 3,616 to 3,621 tests (167 files unchanged). Reason: `validate-docs` derives the suite truth from the test files and the brief's primary gate cannot pass after adding five tests until the living docs state the current count; this mirrors the Phase 1 precedent exactly. Only the numbers changed — verified dates, coverage figures and historical records untouched. Committed separately as `a8cfc67d`.
- No other files outside `Touches` were modified. In particular `progressActivity.ts` (activity-strip geometry), `stickerAlbum.ts` and `insightsGuidance.ts` were not edited: the pitch change above was sized so the strip, note, chips and counter keep their existing positions, and the overlay prints Phase 1's `line` without recomputing classification.

## Notes for later phases

- `e2eState().lines` on page 0 is now `[activity, accuracy, routine, guidance]`; Phase 3 should expect four lines, with `lines[3]` the seeded Shape Sorter low-accuracy guidance ("…trickier so far (36% correct from 14 answers)" for its 5/14 seed) and can keep asserting page count 7.
- Guidance is derived on every render (including non-Overview pages, mirroring the existing `spreadLine` derivation) and drawn only on page 0; the derivation is one pass over the 24-game registry with no storage writes (NFR-1/NFR-3).

## Primary verification

- Primary inspected the `ProgressOverlay.ts` diff against spec FR-4/FR-6/FR-7 and AC-8/AC-10: one derivation per render from `getProgress(viewedId)` with the render's shared `now`, guidance drawn only on page 0 and published in drawn-lines state, `OVERVIEW_LINE_PITCH` 100→78 with all other chrome positions unchanged.
- Primary independently re-ran the overlay test file (see run file for the exact command and result).
- Deviations accepted: the numbers-only suite-count sync (3,616 → 3,621 tests) in `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` is required by the `validate-docs` gate and mirrors the Phase 1 precedent; committed separately (`a8cfc67d`) and folded into the phase squash.
- Guard script run after this section was appended; see run file for the recorded result.
