# Story 3.3: iOS: scheduler and review queue against the vectors
Status: ready-for-dev

## Story
As a student, I want the same scheduling on iOS as on the web, so that my practice is consistent on whichever device I use.

## Acceptance Criteria
- AC-1: Given every SRS conformance vector in `spec/vectors/srs/`, when the `KeikoCore` test suite runs, then all pass: `due` and the interval are identical to the vector, and difficulty and stability are within 1e-9 relative.
- AC-2: Given the package `srs` block, when the scheduler is constructed, then it passes FSRS-6 weights, fuzz off, short-term scheduling off where the library has that setting, and empty learning and relearning steps explicitly, never a library default, and a new card first graded Good on a date has a `due` at least 1 day after it in whole days.
- AC-3: Given the selection vectors, when `KeikoCore` selects questions for the same content, progress, date and attempt, then the question IDs and their order equal the vector, and no selected question has a null `gradedItem`.
- AC-4: Given an item answered correctly, answered wrongly, or not yet due, when review runs, then the rules of FR-031 hold: a longer interval after a correct answer; after a wrong answer a same-session retry, only the first answer scheduled, and an interval not longer than before and strictly shorter when the previous interval is above 1 day; and no appearance before its due date except in practise-anyway mode.
- AC-5: Given the progress fixture `base/sixty-learned` with every item due, when a session starts, then at most 20 are asked and the rest stay due, and a different `settings.sessionSize` is honoured by the next session.
- AC-6: Given `two-belt/graduated-three-orange`, when review runs with no filter, then items from both belts can appear, and given a White filter, then only White items appear.
- AC-7: Given `base/sixty-learned` whose items have no `fsrs` state, when the review pool is read, then each item has a due date computed as a new card first graded Good on its learned date.

## Tasks / Subtasks
- [ ] Add `swift-fsrs` pinned to an exact version and build the scheduler once from the package `srs` block (`FSRSParameters` with FSRS-6 weights `w`, `learningSteps` and `relearningSteps` empty, short-term off where available), wrapped in `schedule(state or none, grade, today)` (AC: 1, 2)
- [ ] Write the XCTest runner that loads every vector in `spec/vectors/srs/` and `spec/vectors/selection/` (AC: 1, 3)
- [ ] Implement the selection hash, the variant rule and the non-null `gradedItem` filter (AC: 3)
- [ ] Implement `ReviewQueue`: due selection, filter, cap, same-session retry with first answer only, practise-anyway, derived initial state for learned items (AC: 4, 5, 6, 7)
- [ ] Persist `fsrs`, `right` and `wrong` after every answer (AC: 4)

## Dev Notes
- Traces: FR-030, FR-031, FR-032, FR-034, NFR-040.
- Depends on stories 3.1, 3.2 and 4.1 (the vectors and the first-review check). Behaviour mirrors story 2.3, including the initial state rule `schedule(none, Good, learnedDate)` derived on read and the reworded wrong-answer rule. The screens are story 3.4. The fixtures `base/sixty-learned` and `two-belt/graduated-three-orange` are created by story 2.3.
- swift-fsrs supports FSRS-5 and FSRS-6 and uses the 19-weight FSRS-5 setup when `w` is omitted, so pass the 21 FSRS-6 weights explicitly. Calls are synchronous and throwing (`try fsrs.next(card:now:grade:)`); the `FSRS` instance is immutable. Known parameter names: `FSRSParameters(w:, learningSteps:, relearningSteps:)`. Unconfirmed: whether and how the library exposes a short-term switch, and its names for retention, maximum interval and fuzz. Check the pinned version's source at the start of this story and record the names in the Dev Agent Record.
- The first-review vector is the proof that steps are empty and short-term is off (ADR-0005). Never clamp or repair a library result. If the Swift wrapper cannot meet the vectors after one corrective cycle, or the library is unmaintained, vendor the MIT-licensed code or fall back to SM-2 behind the same interface (ADR-0005 trigger); record the decision.
- A library version bump must pass the vectors unchanged.
- Floating-point: compare stability and difficulty with relative tolerance 1e-9 as the vectors specify; dates and intervals must match exactly.
- Ordering questions never grade SRS; the queue draws only questions with a non-null `gradedItem`.

### References
- [Source: docs/prd.md#FR-031]
- [Source: docs/prd.md#FR-034]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#7. SRS algorithm]
- [Source: docs/architecture.md#7.1 Whole-day intervals]
- [Source: docs/architecture.md#7.3 Initial state and the interval rule]
- [Source: docs/adr/0005-srs-algorithm.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
