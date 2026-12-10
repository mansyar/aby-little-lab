# Review — 20261210-co-play-prompts

Round 1 verdict: **approve-with-nits** (independent `conductor-reviewer`
pass over `afc00522..aa838edc`; all FR/AC coverage confirmed, no correctness
blockers). Findings were all Low; the cheap ones were fixed by the primary
before PR, the rest are recorded as debt below.

## Findings

| ID | Severity | Finding | Disposition |
|----|----------|---------|-------------|
| F1 | Low | `docs/TDD.md` §5.11 documented `CoPlayPromptStripOptions` fields (`promptFontSize?`, `glyphGap?`, `depth?`), a `DEFAULT_CO_PLAY_PROMPT_STRIP_OPTIONS` export, and constructor-owned shutdown cleanup that do not exist | Fixed: §5.11 rewritten to the real surface (`x?/y?/wrapWidth?`, module constants, scenes own the shutdown hook) |
| F2 | Low | §5.11 claimed `show()` re-centres the row and re-wraps text to available width; layout is a fixed offset | Fixed: §5.11 now describes the fixed-offset layout honestly |
| F3 | Low | Dealer shares the scene's live `rng`; prompt shuffles shift later visits' seeded sequences (harmless under `Math.random`; current visit's playthrough is generated before any lazy dealer draw) | Accepted as-is (reviewer-optional): no fork-draw — a setup draw would perturb the current visit instead. Behaviour documented in TDD §5.11 |
| F4 | Low | PatternBuilder scene test lacked the wrong-tap negative present in the five sibling suites | Fixed: wrong-tap preamble added (strip hidden, no chime); suite passes 15/15 |
| F5 | Low | Shutdown teardown asserted only for HowMany; five sibling scenes share the identical pattern untested (reviewer-optional) | Deferred (see Debt): component-level teardown is proven and the pattern is byte-identical across scenes |

## Checks (review round)

- Reviewer diff inspection (`afc00522..HEAD`): pass — no scoring, narration,
  adaptive-signal, or persistence changes; bridge-probe deviation minimal
  and watch-me-shaped.
- Primary after fixes: `pnpm vitest run src/__tests__/scenes/patternBuilderScene.test.ts`
  exit 0 (15 passed); `node scripts/validate-docs.js` exit 0 (5/5).
  Full `pnpm verify` re-run at final HEAD before push.

## Debt

- F3 rng coupling (accepted/documented; revisit only if seeded-context
  determinism across visits ever matters).
- F5 per-scene shutdown assertions for five scenes (identical pattern;
  add if a scene's teardown ever diverges).
