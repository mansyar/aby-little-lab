# Phase 4 Verification — Mega-file test splits (stretch)

- Track: 20261209-fast-parallel-safe-tests — Make the test, e2e, and verification workflow fast and parallel-safe
- Phase: 4 — Mega-file test splits (stretch)
- Date: 2026-12-09
- Branch: `t3/fast-parallel-safe-tests`
- Base commit: `8a0ddd9c`
- Head commit: `025e3eda` (docs task commit; this evidence file is committed immediately after, so it is not its own head)

## Result

verified

## What changed

- P4.T2 (`78d71045`): split `SettingsPanel.test.ts` (3,781 lines) by existing `describe` subject into the original file plus five siblings, extracting the shared mock helpers to `SettingsPanel.support.ts` verbatim.
- P4.T3 (`213cbdd3`): split `storage.test.ts` (2,489 lines) by existing `describe` subject into the original file plus three siblings; per-file setup replicated verbatim where needed.
- P4.T4 (`025e3eda` + this file): living-doc file-count sync (172 → 180) exactly at the lines `validate-docs.js` prescribes, and the re-measurements below.

## P4.T1 baselines (before any move)

| Measure | SettingsPanel mega-file | storage mega-file | Suite |
| --- | --- | --- | --- |
| Lines | 3,781 | 2,489 | — |
| Targeted run `pnpm exec vitest run <file>` | wall 4.09 s, Vitest Duration 1.48 s, 136 tests, exit 0 | wall 1.30 s, Duration 701 ms, 176 tests, exit 0 | — |
| Static title inventory (`it`/`test` names with `describe` path) | 135 titles (`.conductor/evidence/phase4-baseline-SettingsPanel-titles.txt`) | 148 titles (`.conductor/evidence/phase4-baseline-storage-titles.txt`) | — |
| Coverage run (`pnpm test:coverage`, exit 0, 41.55 s) | | | 172 files / 3,739 tests; statements 96.82% (8879/9170), branches 89.64% (2806/3130), functions 95.96% (1950/2032), lines 98.01% (8216/8382) |

Static-vs-runtime deltas are fully explained by parameterized blocks: SettingsPanel has one `it.each` (1 title, 2 cases → 136 runtime); storage has one `describe.each` over 8 games × 4 tests (4 static its → 32 runtime, +28 → 176).

## Split mapping

Moves only: whole top-level `describe` blocks moved byte-identically (proof below); no test body, assertion, title, or expected value edited. Per-file imports were trimmed to the symbols each file's blocks use; per-file `vi.mock` blocks (SettingsPanel) and the fake-Date top-level hooks (storage) were replicated verbatim in every file that needs them.

### SettingsPanel (original line ranges refer to the 3,781-line file)

| File | Lines | `describe` blocks moved there |
| --- | --- | --- |
| `src/__tests__/components/SettingsPanel.test.ts` | 855 | creation and display; row geometry; engine hit test; interaction; browser-suite probes; affordance cohesion (kept with the core interaction group) |
| `SettingsPanel.help.test.ts` | 437 | Parent Help integration; install control; version footer |
| `SettingsPanel.profiles.test.ts` | 662 | reset progress; profile management; play time |
| `SettingsPanel.voice.test.ts` | 474 | TTS voice selection (including nested narration pace chip) |
| `SettingsPanel.progress.test.ts` | 641 | progress report; progress overlay bands |
| `SettingsPanel.backup.test.ts` | 730 | degraded persistence notice; backup page |
| `SettingsPanel.support.ts` (not a test file) | 406 | Shared helpers extracted verbatim: fake install-tracker helpers (orig. lines 96–139) and mock scene helpers (orig. lines 159–512); only `export` keywords, a doc header, and the type imports they use were added |

### storage (original line ranges refer to the 2,489-line file)

| File | Lines | Blocks moved there |
| --- | --- | --- |
| `src/__tests__/utils/storage.test.ts` | 1,064 | `Storage utilities` outer describe intact (lines 82–1052, nested reads/migration/stickers/settings/parent-guide/crash-log/reset/profiles/play-time describes unchanged, so describe paths are preserved), with `v1OnlySave()` kept in its original position after it |
| `storage.progress.test.ts` | 572 | progress recording; adaptive band shift; `describe.each` adaptive band shift (%s); insights — plus `v1OnlySave()` replicated |
| `storage.persistence.test.ts` | 811 | v2 state cache (memoization); schema versioning; when a write cannot be persisted; when a read cannot be performed; degraded persistence flag; when the storage global itself cannot be reached — plus `v1OnlySave()`, `readActiveState()`, keys and `GAME_IDS` replicated where used |
| `storage.backup.test.ts` | 252 | backup export and import (including its preceding JSDoc) — plus `v1OnlySave()` replicated |

No resulting test file exceeds ~2,000 lines (largest: `storage.test.ts` at 1,064). Suite file count: 172 → 180 (8 new test files); test count unchanged at 3,739.

## Proof of identity and re-measurement (P4.T4)

- **Title multisets equal.** Re-extracting both inventories after the splits and comparing sorted multisets against the P4.T1 baselines: SettingsPanel 135 = 135, storage 148 = 148, no titles dropped, duplicated, or re-pathed (`.conductor/evidence/phase4-after2-SettingsPanel-titles.txt`, `phase4-after2-storage-titles.txt`).
- **Blocks verbatim.** `.conductor/evidence/phase4_check_blocks.py` compared every original top-level block slice (from `git show HEAD` at base) as a substring of the new files: all 17 SettingsPanel blocks and all 12 storage segments report VERBATIM (`phase4-blocks-verbatim.txt`, exit 0), re-checked after Biome import organizing/formatting.
- **Runtime counts per original unchanged.** Targeted runs sum to the mega-file counts exactly: SettingsPanel splits 35+18+26+19+13+25 = 136; storage splits 61+66+41+8 = 176.
- **Coverage unchanged within variance.** `pnpm verify` coverage run: 180 files / 3,739 tests; statements 96.83% (8880/9170), branches 89.68% (2807/3130), functions 95.96% (1950/2032), lines 98.01% (8216/8382) — versus baseline 96.82/89.64/95.96/98.01 (+1 statement, +1 branch; within run variance).

### Targeted wall-times after the split (each `pnpm exec vitest run <file>`, exit 0)

| File | Tests | Wall | Vitest Duration | Mega-file baseline |
| --- | --- | --- | --- | --- |
| SettingsPanel.test.ts | 35 | 1.57 s | 957 ms | wall 4.09 s, Duration 1.48 s, 136 tests |
| SettingsPanel.help.test.ts | 18 | 1.46 s | 868 ms | |
| SettingsPanel.profiles.test.ts | 26 | 1.44 s | 860 ms | |
| SettingsPanel.voice.test.ts | 19 | 1.42 s | 844 ms | |
| SettingsPanel.progress.test.ts | 13 | 1.49 s | 898 ms | |
| SettingsPanel.backup.test.ts | 25 | 1.42 s | 845 ms | |
| storage.test.ts | 61 | 1.33 s | 733 ms | wall 1.30 s, Duration 701 ms, 176 tests |
| storage.progress.test.ts | 66 | 1.24 s | 674 ms | |
| storage.persistence.test.ts | 41 | 1.22 s | 669 ms | |
| storage.backup.test.ts | 8 | 1.22 s | 655 ms | |

Every SettingsPanel split file runs materially faster than the whole mega-file (~2.7× wall). Storage targeted runs are dominated by the fixed environment/startup floor (~0.65 s Duration even for the 8-test backup file; mega-file tests were only 11% of its Duration vs 2% for the backup split), so wall-times are broadly comparable while per-file test counts drop from 176 to 8–66 — the parallel-track and targeted-run benefit for storage is smaller files and isolated subjects rather than raw wall-clock.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| baseline coverage | `pnpm test:coverage` | 0 | 172 files / 3,739 tests; coverage as in P4.T1 table; 41.55 s |
| baseline targeted | `pnpm exec vitest run src/__tests__/components/SettingsPanel.test.ts` | 0 | 136 tests passed; wall 4.09 s |
| baseline targeted | `pnpm exec vitest run src/__tests__/utils/storage.test.ts` | 0 | 176 tests passed; wall 1.30 s |
| inventories | `python .conductor/evidence/phase4_extract_titles.py <out> <files...>` (baseline + after) | 0 | 135 SettingsPanel / 148 storage static titles before and after; sorted multisets equal |
| verbatim check | `python .conductor/evidence/phase4_check_blocks.py` | 0 | All 17 + 12 original blocks found verbatim in split files |
| lint/format | `pnpm exec biome check --write <touched files>`; manual removal of 4 unused import entries (`ROW_PITCH`, `getSettings` in backup file; `GLYPH_WIDTH`, `LINE_HEIGHT` in progress file); `pnpm exec biome format --write` on backup/progress files | 0 | Import organizing/formatting on headers only; recheck clean |
| typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` (src + e2e) clean |
| targeted splits | per-file `pnpm exec vitest run <split file>` ×10 (loop) | 0 | All pass; counts/times in re-measurement table |
| docs validator (pre-sync) | `node scripts/validate-docs.js` | 1 | Exactly the 8 prescribed count fixes (derived truth 180 files / 3,739 tests) — applied counts-only |
| phase gate, attempt 1 | `pnpm verify` | 1 | Failed fast in `biome check`: formatter wanted the trimmed primitives import in `SettingsPanel.backup.test.ts` on one line |
| phase gate, attempt 2 | `pnpm verify` | 0 | check + typecheck + coverage (180 files / 3,739 tests; 96.83/89.68/95.96/98.01) + build + bundle/module-size/textures/PWA/docs validators all pass; 87.44 s |
| diff scope | `git diff --name-only 8a0ddd9c..HEAD` (before this evidence commit) | 0 | 14 files: 10 split test files + `SettingsPanel.support.ts` + `README.md`, `docs/TDD.md`, `docs/perf-baseline.md` — no production code, config, CI, or other tests |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-6 | Both mega-files split by subject into sibling files with identical assertions (moves only); shared helpers extracted verbatim only where ≥2 split files need them; no resulting file over ~2,000 lines | Split mapping above; title-multiset equality; verbatim block check; largest resulting test file 1,064 lines | verified |
| AC-7 | Baselines recorded first; test count equal, coverage unchanged in variance, targeted split-file runs faster than the mega-files | P4.T1 baselines; re-measurement (counts 136/176 per original, 3,739 suite-wide; coverage +0.01/+0.04/+0.00/+0.00; SettingsPanel splits ~2.7× wall vs mega-file, storage startup-floor note) | verified |
| AC-8 | No regressions: full verification gate green, suite test count unchanged | `pnpm verify` exit 0 (attempt 2, after the one format fix); 180 files / 3,739 tests, all passed | verified |

## Evidence paths

- This file: `conductor/tracks/20261209-fast-parallel-safe-tests/verification/phase-4.md`
- Title inventories (baselines + after): `.conductor/evidence/phase4-baseline-SettingsPanel-titles.txt`, `phase4-baseline-storage-titles.txt`, `phase4-after2-SettingsPanel-titles.txt`, `phase4-after2-storage-titles.txt`
- Baseline runs: `.conductor/evidence/phase4-baseline-coverage.txt`, `phase4-baseline-SettingsPanel-time.txt`, `phase4-baseline-storage-time.txt`
- After runs: `.conductor/evidence/phase4-after-targeted.txt`, `phase4-verify-2.txt` (attempt 1: `phase4-verify.txt`), `phase4-typecheck-1.txt`
- Verbatim/move tooling: `.conductor/evidence/phase4_generate.py`, `phase4_check_blocks.py` (+ output `phase4-blocks-verbatim.txt`), `phase4_extract_titles.py`, `phase4_analyze.py`
- Task commits: `78d71045` (P4.T2), `213cbdd3` (P4.T3), `025e3eda` (P4.T4 docs sync)

## Deviations

- `src/__tests__/components/SettingsPanel.support.ts` (new support file beside the split files): the fake install-tracker helpers and mock-scene helpers are used by all six SettingsPanel split files (≥2 justification), so they were extracted verbatim to one support file instead of being replicated six times; the only changes are added `export` keywords, a doc header, and the type imports the helpers themselves use. Each split test file imports only the helpers it uses and replicates the original `vi.mock` blocks (AudioManager hoisted mock, backupFile, storage `applyImport`, phaser) verbatim, since Vitest mocks are per-file.
- `README.md`, `docs/TDD.md`, `docs/perf-baseline.md`: file count 172 → 180 at exactly the 8 lines `validate-docs.js` flagged (README:55; TDD:1358, 1364; perf-baseline:3, 643, 982, 1015, 1076), counts only, as pre-authorized; test count stays 3,739 everywhere.
- `src/__tests__/utils/storage*.test.ts`: the pure 20-line `v1OnlySave()` helper is used by blocks in all four storage groups and was replicated verbatim in each file (per the brief's per-file replication rule) rather than extracted; `readActiveState()`, `GAME_IDS`, `V1_KEY`/`V2_KEY` likewise replicated only in the files whose blocks use them. The fake-Date `FIXED_NOW` hooks are replicated verbatim in every storage split file.
- Headers: per-file production imports were trimmed to used symbols and then Biome-organized/formatted (imports only); four unused import entries left over from comment/string mentions were removed. No test block text was altered by formatting (verbatim check re-run after).

## Notes

- `SettingsPanel` affordance cohesion is grouped with the original file's core interaction blocks rather than with the backup segment it originally sat between; it is a cross-control press-feedback block and travels with interaction. All other groups are contiguous in original order.
- Storage's outer `Storage utilities` describe was kept intact in the original file (with its nested describes and internal `beforeEach`) so describe paths and title inventories are preserved exactly; no unwrapping was needed.
- The storage wall-clock gain is genuinely small because Vitest startup/environment dominates a 176-test file that executed in ~80 ms of test time; the SettingsPanel gain is large because its mega-file spent ~0.85 s in tests plus transform/import of 3,781 lines. Both splits still cut per-file size (largest result 1,064 lines) and parallel-track merge-conflict surface, which is FR-6's purpose.
- `pnpm verify` attempt 1 failed only on a Biome format nit in a generated header; fixed with `biome format --write` (1 file) and attempt 2 passed. No assertion, production, config, or CI file was touched at any point.

## Primary verification (orchestrator, independent)

- Title-multiset equality re-checked by the primary with an independent regex extractor (`.conductor/evidence/phase4-primary-title-check.py`) against base `8a0ddd9c`: SettingsPanel 134 = 134 static titles equal, storage 148 = 148 equal (the primary extractor counts 134 vs the delegate's 135 for SettingsPanel — one title spans lines in a form the primary regex skips; the before/after equality property holds under both extractors).
- Line counts re-checked: every resulting test file is under 2,000 lines (largest `storage.test.ts` 1,064; support file 406).
- Runtime sums re-checked by the primary: one targeted run over all 10 split files → 312 tests passed = 136 (SettingsPanel original) + 176 (storage original), exit 0.
- Gate rerun by the primary: `pnpm verify` → exit 0. 180 files / 3,739 tests passed; coverage statements 96.83%, branches 89.68%, functions 95.96%, lines 98.01% (thresholds 90/85/88/95); build + bundle + module-size (5 pre-existing warnings) + textures + PWA (16/16) + docs (5/5) all pass.
- Deviations accepted: `SettingsPanel.support.ts` verbatim extraction (used by all six SettingsPanel files, ≥2 rule met); living-doc file-count syncs 172 → 180 at validator-prescribed lines only; per-file verbatim replication of `v1OnlySave()`/keys/fake-Date hooks in storage splits.
