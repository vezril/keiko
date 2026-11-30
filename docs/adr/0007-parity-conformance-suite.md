# ADR-0007: Parity conformance suite

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
NFR-040 requires one shared acceptance suite for both platforms, and ADR-0001 chose two implementations, so tests are the only guarantee of parity. SM-4 sets 100% pass on both with 0 single-platform defects.

## Decision
- `spec/vectors/` holds language-neutral JSON vectors for SRS sequences, question selection, exam scoring and graduation, migration, and import validation. The TypeScript reference generates them; both platforms consume them in unit tests.
- `spec/acceptance/` holds scenarios traced to FR IDs in a small fixed step vocabulary (launch with fixtures and a `today`, tap and expect by test ID, export progress and compare). Playwright drives web; XCUITest drives iOS from the same JSON.
- One test ID contract (`data-testid` on web, `accessibilityIdentifier` on iOS).
- CI blocks merge unless vectors and scenarios pass on both platforms, the content check passes, and the two builds carry the same `contentVersion` (NFR-041).
- Fixtures use synthetic content, so tests never depend on real syllabus data.

## Consequences
- Positive: the specification is executable and platform-neutral; a defect on one platform is caught by the other's vectors.
- Positive: also covers the privacy fitness function (no foreign-origin or non-GET requests).
- Negative: a test-only clock and fixture entry point in each app; it must be excluded from release builds.
- Negative: scenario authoring and the XCUITest runner are real work and slower in CI.
- Negative: vectors generated from the TypeScript reference mean a reference bug is copied to Swift unless reviewed; owner and story reviews cover the vectors' expected values for FR-031 and FR-045.
