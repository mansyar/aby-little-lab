## Summary

Fixes the three Hub-critique defects from track `20261212-hub-card-tap-through-fixes`:

- **FR-1 (card tap-through):** the ParentGuideCard panel is now an interactive tap sink created before its controls, so a tap on the bare panel activates nothing beneath. Because dismiss destroys the card on `pointerdown`, the same tap's release could still fall through to a group chip — chips gained the same press guard the tiles already have (press must start on the chip; `pointerout`/`pointercancel` clear it).
- **FR-3 (album contrast):** the sticker-album Back label now uses the dark ink colour `#2d3748` instead of the default near-invisible colour on its light backdrop.
- **FR-4 (blank Go button):** Repeat Machine's Go control gains a centred, non-interactive "Go" label; the 112px hit rect is unchanged.

Each fix landed red-first with a regression test; evidence in `verification/phase-1.md` and `verification/integrated.md`.

## Test plan

- [x] `pnpm verify` exit 0 — 3,970/3,970 tests, coverage statements 96.53% / branches 88.87% / functions 95.76% / lines 97.91% (above gates), production build and bundle/module/texture/PWA/docs validators green
- [x] Review round 1: PASS WITH FINDINGS; the one Low finding (chip guard missing `pointercancel`) fixed with a regression test

## Notes

- Documented test-suite counts refreshed 3,961 → 3,970 in README/TDD/perf-baseline as required by the docs validator.
- Track: `20261212-hub-card-tap-through-fixes` (bug, medium), RM-37.
