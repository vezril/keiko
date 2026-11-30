# ADR-0007: Parity conformance suite

- Status: Accepted (owner approved 2026-11-30); amended 2026-11-30 after readiness round 1 (step vocabulary)
- Date: 2026-11-30

## Context
NFR-040 requires one shared acceptance suite for both platforms, and ADR-0001 chose two implementations, so tests are the only guarantee of parity. SM-4 sets 100% pass on both with 0 single-platform defects.

## Decision
- `spec/vectors/` holds language-neutral JSON vectors for SRS sequences, question selection, exam scoring and graduation, migration, and import validation. The TypeScript reference generates them; both platforms consume them in unit tests.
- `spec/fixtures/` holds the synthetic content packages and progress files; each progress fixture names the package it pairs with.
- `spec/acceptance/` holds scenarios traced to FR IDs in a small fixed step vocabulary. Playwright drives web; XCUITest drives iOS from the same JSON. The vocabulary is:
  - `launch package <fixture> progress <fixture> today <date>`: clean start with fixtures and a clock.
  - `relaunch [kill]`: restart keeping stored progress (resume and forced-kill scenarios). Web: new page in the same browser context. iOS: terminate then launch without the reset argument.
  - `set-network on|off`: offline study. Web: Playwright `context.setOffline`. iOS: a no-op, because the app makes no network requests; the guarantee rests on the CI grep for `URLSession` and the scenario passing. [Reasoning]
  - `import file <fixture>`: web uses `setInputFiles` on the import control; iOS test builds feed the fixture to the same importer entry point through a launch hook, since the system file picker is out of process. The real picker is a manual check. [Reasoning]
  - `confirm`: tap the element with test ID `dialog.confirm`.
  - `set-today <date>`: move the clock (web: clock override; iOS: relaunch with the new clock argument, keeping progress).
  - `tap <test-id>`, `expect-text <test-id> <text>`, `export-compare <fixture>`.
  - A review with a session cap needs no step: `settings.sessionSize` comes from the progress fixture.
- One test ID contract in `spec/test-ids.json` (`data-testid` on web, `accessibilityIdentifier` on iOS).
- CI blocks merge unless vectors and scenarios pass on both platforms, the content check passes, and the two builds carry the same `contentVersion` (NFR-041).
- Fixtures use synthetic content, so tests never depend on real syllabus data.

## Consequences
- Positive: the specification is executable and platform-neutral; a defect on one platform is caught by the other's vectors.
- Positive: also covers the privacy fitness function (no foreign-origin or non-GET requests).
- Positive: the vocabulary now expresses resume, import, offline and review-with-cap scenarios.
- Negative: a test-only clock, fixture and import entry point in each app; they must be excluded from release builds.
- Negative: scenario authoring and the XCUITest runner are real work and slower in CI.
- Negative: on iOS, `set-network` and the file-picker UI are not exercised end to end; they are covered by a grep gate and a manual check.
- Negative: vectors generated from the TypeScript reference mean a reference bug is copied to Swift unless reviewed; owner and story reviews cover the vectors' expected values for FR-031 and FR-045.
