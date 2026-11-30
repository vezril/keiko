# Story 4.3: Web accessibility audit and FR coverage report
Status: ready-for-dev

## Story
As a project owner, I want the web screens audited for accessibility inside the shared scenarios and a report of which requirements the scenarios cover, so that every exercise is usable by everyone and no requirement is silently untested.

## Acceptance Criteria
- AC-1: Given the key journeys run as scenarios (first launch and home, vocabulary lesson, dojo-kun lesson, review, progress and settings, export and import), when the axe-based audit runs inside them, then the web screens have no WCAG 2.2 AA violations of serious or critical impact and text contrast is at least 4.5 to 1.
- AC-2: Given each exercise type (multiple choice, cloze, tap-to-place ordering, review session), when the keyboard-only variant runs, then each exercise is completable and submittable without a pointer.
- AC-3: Given each exercise type, when the reduced-motion variant runs, then each exercise is completable and no animation plays.
- AC-4: Given the scenario set, when the coverage report runs, then it lists each FR with at least one scenario and flags every R1a FR with none, and CI fails while any is flagged.

## Tasks / Subtasks
- [ ] Add the axe-based audit and the contrast check to the Playwright runner and fix findings at source (AC: 1)
- [ ] Add the keyboard-only variant for each exercise type, including ordering by keyboard (AC: 2)
- [ ] Add the reduced-motion variant for each exercise type (AC: 3)
- [ ] Add the FR coverage report and wire it into CI (AC: 4)

## Dev Notes
- Traces: FR-011, FR-013, FR-014, FR-060, NFR-010, NFR-011, NFR-013.
- Depends on stories 2.2, 2.4 and 4.2. This story holds the automated accessibility checks for the lesson and review screens built in 2.2 and 2.4; those stories build the exercises to be operable but carry no audit task of their own. Kata and exam screens are audited in stories 6.2 and 8.1.
- Fix findings at source; do not suppress rules.
- Ordering is tap-to-place (select to append, remove to undo), so the keyboard variant is a sequence of key presses on the same controls (WCAG 2.2 non-drag alternative).
- The coverage report reads the FR citations of the compiled scenarios in `spec/acceptance/` against the R1a FR list.

### References
- [Source: docs/prd.md#NFR-010]
- [Source: docs/prd.md#NFR-013]
- [Source: docs/prd.md#FR-011]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0002-web-stack.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]
- [Source: openspec/changes/white-belt-release-1/specs/lessons/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
