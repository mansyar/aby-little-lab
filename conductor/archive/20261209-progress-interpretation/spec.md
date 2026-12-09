# Interpret Learning Progress for parents with avoided-game and home-practice suggestions — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add one parent-only guidance block to the Learning Progress Overview that interprets existing per-game progress and suggests one gentle home-practice focus, using neutral, evidence-backed language.

## Problem / Motivation

The Overview already reports activity, overall accuracy, strongest/hardest games, routine, and adaptive spread, but parents must still infer what to do next. Without explicit evidence rules, phrases such as “avoided game” could unfairly label a child from missing or thin data.

## Goals & Success Metrics

- **Goal:** Help a parent identify one sensible game to try or revisit together, with the reason visible.
- **Metric:** AC-1–AC-10 pass through automated unit/e2e coverage; no new persisted fields or child-facing changes.

## Scope

### In Scope

- Derive guidance at render time from the viewed profile’s existing normalized progress.
- Classify untried, rarely finished, stale, and low-accuracy games using explicit thresholds.
- Select exactly one prompt using evidence-first priority and deterministic tie-breaks.
- Render the prompt as a fourth Overview text block without changing per-game rows, pagination, sticker album, or the adaptive-spread note.
- Show a neutral fallback when no game qualifies.

### Out of Scope

- Dedicated guidance page, row badges, launch buttons, reminders, schedules, or notifications.
- Cloud services, analytics, recommendation engines, or new stored interpretation state.
- Changes to adaptive difficulty, mastery stars, stickers, progress recording, or child-facing UI.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Derive guidance purely from the viewed profile’s normalized `GameProgress`, registry labels/order, and an injected `now`; store nothing new. | must |
| FR-2 | Classify candidates: games with no scored answers are excluded from accuracy; low accuracy requires ≥10 answer taps and accuracy <60%; rarely finished requires ≥3 plays and clamped finish share <50%; stale requires a valid last-played day more than 14 days ago; untried requires no plays/wins/answers and no valid played day. | must |
| FR-3 | Choose exactly one prompt in priority order—low accuracy, rarely finished, stale, untried—with deterministic intra-category tie-breaks ending in registry order. | must |
| FR-4 | Render one neutral parent prompt on Overview page 0 naming the game and its evidence, without deficit language such as “avoided,” “weak,” “behind,” or “failing.” | must |
| FR-5 | When no candidate qualifies, render: “Keep exploring together — not enough play yet to suggest a focus game.” | must |
| FR-6 | Switching the viewed profile recomputes guidance for that profile without changing the active profile or writing storage. | must |
| FR-7 | Leave existing Overview statements, adaptive note, per-game rows, pagination, and sticker album behavior unchanged. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Privacy/local-only: parent-gated surface, on-device derivation, no network, analytics, or new persisted fields. |
| NFR-2 | Deterministic and total: malformed counters/timestamps cannot throw or produce NaN, negative, or unstable output. |
| NFR-3 | Efficient: one pass over the 24-game registry at render time with no storage writes. |
| NFR-4 | Accessible parent copy: text identifies the category and reason without relying on color alone, and wraps within the existing panel. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | A game with ≥10 taps and <60% accuracy outranks rarely-finished, stale, and untried candidates; prompt includes its accuracy evidence. | FR-2, FR-3, FR-4 |
| AC-2 | Rarely-finished boundary holds: 2 plays never qualifies; 3 plays with <50% clamped finishes qualifies when no low-accuracy candidate exists. | FR-2, FR-3 |
| AC-3 | Stale boundary holds: exactly 14 days is not stale, 15+ days is stale, and future/invalid timestamps are not stale. | FR-2, FR-3 |
| AC-4 | Untried is selected only when no higher-priority candidate exists, using registry order. | FR-2, FR-3 |
| AC-5 | Equal-evidence ties resolve deterministically by the specified evidence counts, then registry order. | FR-3 |
| AC-6 | Games with no scored answers, and Fix-It `probes`, never enter accuracy classification but may qualify through plays-based categories. | FR-2 |
| AC-7 | With no qualifying candidate—including a single highly accurate ranked game—the exact neutral fallback names no game. | FR-5 |
| AC-8 | Switching viewed profiles changes the guidance accordingly; active profile and stored data remain unchanged. | FR-1, FR-6 |
| AC-9 | Malformed records (e.g. wins > plays, invalid timestamps, missing labels) remain total and readable, with clamped shares. | FR-1, NFR-2 |
| AC-10 | Overlay/e2e proof shows exactly one guidance block on page 0 and unchanged rows, pagination, sticker album, and child-facing behavior. | FR-4, FR-7 |

## Edge Cases

- Brand-new profile with every game untried: untried selection applies only as the lowest-priority candidate; copy must remain an invitation, not a backlog.
- Only one ranked game: do not call it comparatively “hardest”; low-accuracy copy says answers have been trickier so far.
- Pop & Freeze, Animal Trace, and Fix-It looks/probes produce no accuracy ranking.
- Reset and backup import need no special handling because guidance is derived from current stored progress.
- Adaptive Difficulty off does not suppress guidance; only the existing adaptive-spread note changes as today.

## Dependencies

- **Tracks:** none
- **External:** none

## Open Questions & Assumptions

- **Assumption:** Stale threshold is a >14-day local-calendar-day gap.
- **Assumption:** Low accuracy threshold is <60%, aligned with the existing “struggling” adaptive threshold.
- **Assumption:** Rarely-finished threshold is ≥3 plays and <50% finishes, with wins clamped to plays for malformed records.
- **Assumption:** The fourth Overview block fits the existing statement band above the activity strip; final copy may be lightly shortened for wrapping without changing meaning or thresholds.
- No open questions remain.

## References

- `conductor/roadmap.md` RM-15
- `conductor/product.md` §3.2 Parent Progress Insights
- `src/game/insightsSummary.ts`
- `src/components/settings/ProgressOverlay.ts`
