# Story 4.1: Conformance vectors for SRS, selection, migration and import
Status: ready-for-dev

## Story
As a project owner, I want language-neutral test vectors generated from the TypeScript reference, so that the Swift core is held to exactly the same behaviour as the web core and drift is caught by tests.

## Acceptance Criteria
- AC-1: Given the TypeScript scheduler built from the package `srs` block, when `make vectors` runs, then the first check is that a new card graded Good has a `due` at least 1 day after `last`, and the run fails with a message naming the settings (short-term scheduling, learning steps) if it does not.
- AC-2: Given the TypeScript scheduler, when `make vectors` runs, then `spec/vectors/srs/` holds at least 200 review sequences, each starting from a new card graded Good on a learned date (the initial state) or from a stated state, with grade and date lists that include same-day relearning and gaps longer than a year, and the expected state after every step.
- AC-3: Given the TypeScript selection code, when `make vectors` runs, then `spec/vectors/selection/` holds cases of content fixture, progress, date and attempt number with the expected question IDs in order, including a case whose bank holds ordering questions and where none of them is selected for review.
- AC-4: Given the migration and content-update fixtures from story 2.5, when `make vectors` runs, then `spec/vectors/migration/` holds input and expected output documents, and `spec/vectors/import/` holds accept and reject cases.
- AC-5: Given the checked-in vectors, when `make vectors --check` runs after any reference change, then it fails if the checked-in files are stale.
- AC-6: Given the web core test suite, when it runs, then it consumes every vector file and passes.
- AC-7: Given the SRS vectors, when the independent property tests run, then they assert the FR-031 rules directly on the vector data (not by equality with the reference output), including that a wrong answer's interval is not longer than the previous interval and strictly shorter when the previous interval is above 1 day, and they pass; and if the strict part ties after rounding, then the rule is relaxed to equality and the change is recorded in ADR-0005 and the srs-review spec.
- AC-8: Given `spec/vectors/README.md`, when it is read, then it documents the file format of each vector kind, the comparison rule (`due` and interval exact, difficulty and stability within 1e-9 relative) and a reviewer checklist with at least 10 hand-derived expected values for FR-031.

## Tasks / Subtasks
- [ ] Add the first-review whole-day check as the first thing the generator runs (AC: 1)
- [ ] Define the vector file formats and write `spec/vectors/README.md` (AC: 8)
- [ ] Write the generator and the `make vectors` and `make vectors --check` targets (AC: 2, 3, 4, 5)
- [ ] Generate at least 200 SRS sequences covering the initial state, relearning and long gaps (AC: 2)
- [ ] Generate the selection cases, including the ordering-excluded case (AC: 3)
- [ ] Generate the migration, content-update and import cases from the story 2.5 fixtures (AC: 4)
- [ ] Add the web consumer tests and the independent property tests (AC: 6, 7)

## Dev Notes
- Traces: FR-031, FR-062, FR-063, NFR-040, SM-4.
- Depends on stories 2.3 and 2.5. Exam selection, scoring, graduation and `needsMissedReview` vectors are added in story 7.2; kata selection cases in story 6.2.
- The first-review check is the proof that the pinned library is configured for whole days (architecture 7.1, ADR-0005). Run it first. If it fails on either platform the configuration is wrong; the wrapper never clamps. If a library cannot be configured to whole days, the ADR-0005 fallback applies.
- Vectors start from the initial state `schedule(none, Good, learnedDate)` (architecture 7.3), which ignores lesson-answer correctness.
- Vectors are checked in. The TypeScript core is the reference, so a reference bug would be copied to Swift: the property tests and the reviewer checklist exist to catch that. Ask the owner or a reviewer to read the hand-derived values for FR-031 (ADR-0007).
- Vectors must be pure JSON with no language-specific encodings. Dates are `YYYY-MM-DD`.
- Fixtures use synthetic content only (the family defined in story 1.2). A selection case names its package and progress fixture by path.
- The iOS consumers are written in stories 3.3 and 3.5.

### References
- [Source: docs/prd.md#FR-031]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#7. SRS algorithm]
- [Source: docs/architecture.md#7.1 Whole-day intervals]
- [Source: docs/architecture.md#7.3 Initial state and the interval rule]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0005-srs-algorithm.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
