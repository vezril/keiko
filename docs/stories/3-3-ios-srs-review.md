# Story 3.3: iOS: spaced repetition review
Status: ready-for-dev

## Story
As a student, I want the same review sessions on iOS as on the web, with identical scheduling, so that my practice is consistent on whichever device I use.

## Acceptance Criteria
- AC-1: Given every SRS conformance vector in `spec/vectors/srs/`, when the `KeikoCore` test suite runs, then all pass: `due` and the interval are identical to the vector, and difficulty and stability are within 1e-9 relative.
- AC-2: Given the package `srs` block, when the scheduler is constructed, then it uses FSRS-6 parameters from the package with fuzz disabled and whole-day intervals from local dates, and never a library default.
- AC-3: Given the selection vectors, when `KeikoCore` selects questions for the same content, progress, date and attempt, then the question IDs and their order equal the vector.
- AC-4: Given an item answered correctly, answered wrongly, or not yet due, when review runs, then the rules of FR-031 hold: a longer interval after a correct answer, a same-session retry and shorter interval after a wrong answer, and no appearance before its due date except in practise-anyway mode.
- AC-5: Given 60 items due, when a session starts, then at most 20 are asked and the rest stay due; and given 12 due, then the review tab shows 12.
- AC-6: Given a graduated White belt and learned Orange items, when review runs with no filter, then items from both belts can appear, and given a White filter, then only White items appear.
- AC-7: Given an item missed 3 times and one missed 0 times, when the weak list is opened, then the first is above the second.
- AC-8: Given a review session left half done, when the app is relaunched, then it resumes, and given the content version changed, then the saved session is discarded and answered items stay saved.

## Tasks / Subtasks
- [ ] Add swift-fsrs pinned to an exact version and wrap it in a `Scheduler` with the signature `(state, grade, today) -> state`, configured from the package `srs` block (AC: 1, 2)
- [ ] Write the XCTest runner that loads every vector in `spec/vectors/srs/` and `spec/vectors/selection/` (AC: 1, 3)
- [ ] Implement the selection hash and variant rule (AC: 3)
- [ ] Implement `ReviewQueue`: due selection, filter, cap, same-session retry, practise-anyway, lazy scheduling state for learned items (AC: 4, 5, 6)
- [ ] Build the SwiftUI review home, filter, session screens, weak list and session-size setting with shared identifiers (AC: 5, 6, 7)
- [ ] Persist `fsrs`, `right`, `wrong` and the review snapshot after every answer (AC: 4, 8)

## Dev Notes
- Traces: FR-030, FR-031, FR-032, FR-033, FR-034, FR-052, NFR-040.
- Depends on stories 3.1, 3.2 and 4.1 (the vectors). Behaviour mirrors story 2.3, including the lazy rule that a learned item with no scheduling state is a new card first graded Good on its learned date.
- swift-fsrs supports FSRS-5 and FSRS-6; select FSRS-6 explicitly. If the Swift wrapper cannot meet the vectors after one corrective cycle, or the library is unmaintained, vendor the MIT-licensed code or fall back to SM-2 behind the same interface (ADR-0005 trigger); record the decision.
- A library version bump must pass the vectors unchanged.
- Floating-point: compare stability and difficulty with relative tolerance 1e-9 as the vectors specify; dates and intervals must match exactly.

### References
- [Source: docs/prd.md#FR-031]
- [Source: docs/prd.md#FR-034]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#7. SRS algorithm]
- [Source: docs/adr/0005-srs-algorithm.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
