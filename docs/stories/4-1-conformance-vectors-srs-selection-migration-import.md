# Story 4.1: Conformance vectors for SRS, selection, migration and import
Status: ready-for-dev

## Story
As a project owner, I want language-neutral test vectors generated from the TypeScript reference, so that the Swift core is held to exactly the same behaviour as the web core and drift is caught by tests.

## Acceptance Criteria
- AC-1: Given the TypeScript scheduler, when `make vectors` runs, then `spec/vectors/srs/` holds at least 200 review sequences (grade and date lists, including same-day relearning and gaps longer than a year), each with the expected state after every step.
- AC-2: Given the TypeScript selection code, when `make vectors` runs, then `spec/vectors/selection/` holds cases of content fixture, progress, date and attempt number with the expected question IDs in order.
- AC-3: Given the migration and content-update fixtures from story 2.4, when `make vectors` runs, then `spec/vectors/migration/` holds input and expected output documents, and `spec/vectors/import/` holds accept and reject cases.
- AC-4: Given the checked-in vectors, when `make vectors --check` runs after any reference change, then it fails if the checked-in files are stale.
- AC-5: Given the web core test suite, when it runs, then it consumes every vector file and passes.
- AC-6: Given the SRS vectors, when the independent property tests run, then they assert the four FR-031 rules directly on the vector data (not by equality with the reference output), and they pass.
- AC-7: Given `spec/vectors/README.md`, when it is read, then it documents the file format of each vector kind, the comparison rule (`due` and interval exact, difficulty and stability within 1e-9 relative) and a reviewer checklist with at least 10 hand-derived expected values for FR-031.

## Tasks / Subtasks
- [ ] Define the vector file formats and write `spec/vectors/README.md` (AC: 7)
- [ ] Write the generator and the `make vectors` and `make vectors --check` targets (AC: 1, 2, 3, 4)
- [ ] Generate at least 200 SRS sequences covering relearning and long gaps (AC: 1)
- [ ] Generate the selection cases (AC: 2)
- [ ] Generate the migration, content-update and import cases from story 2.4 fixtures (AC: 3)
- [ ] Add the web consumer tests and the independent property tests (AC: 5, 6)

## Dev Notes
- Traces: FR-031, FR-062, FR-063, NFR-040, SM-4.
- Depends on stories 2.3 and 2.4. Exam scoring and graduation vectors are added in story 7.1; kata selection cases in story 6.2.
- Vectors are checked in. The TypeScript core is the reference, so a reference bug would be copied to Swift: the property tests and the reviewer checklist exist to catch that. Ask the owner or a reviewer to read the hand-derived values for FR-031 (ADR-0007).
- Vectors must be pure JSON with no language-specific encodings. Dates are `YYYY-MM-DD`.
- Fixtures use synthetic content only.
- The iOS consumers are written in stories 3.3 and 3.4.

### References
- [Source: docs/prd.md#FR-031]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#7. SRS algorithm]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
