# Story 4.2: Shared acceptance scenarios and the web runner
Status: ready-for-dev

## Story
As a project owner, I want one set of acceptance scenarios traced to requirement IDs and a web runner for it, so that web and iOS are held to the same behaviour and each requirement is visibly covered.

## Acceptance Criteria
- AC-1: Given the scenario format, when a scenario is written, then it uses only the fixed step vocabulary (launch with fixture content, `today` and progress; tap by test ID; expect text by test ID; export progress and compare), cites at least one FR ID, and `make scenarios` compiles it to JSON in `spec/acceptance/` and fails on an unknown step.
- AC-2: Given the R1a scenario set, when it is read, then it contains at least 12 scenarios covering first launch, a vocabulary lesson, a dojo-kun lesson, resume, review with cap and filter, progress display, export and import, reset, and offline study, each tracing to its FR IDs.
- AC-3: Given the compiled scenarios, when the Playwright runner runs them on Chromium, Firefox and WebKit, then all pass.
- AC-4: Given the key journeys, when the accessibility audit runs inside the scenarios, then the web screens have no WCAG 2.2 AA violations of serious or critical impact and text contrast is at least 4.5 to 1.
- AC-5: Given each exercise type, when the keyboard-only and reduced-motion variants run, then each exercise is completable.
- AC-6: Given the scenario set, when the coverage report runs, then it lists each FR with at least one scenario and flags every R1a FR with none.

## Tasks / Subtasks
- [ ] Define the scenario JSON schema and step vocabulary, and write the compiler behind `make scenarios` (AC: 1)
- [ ] Complete `spec/test-ids.json` as the single ID contract and check the web app uses every identifier the scenarios name (AC: 1, 2)
- [ ] Write the R1a scenarios (AC: 2)
- [ ] Write the Playwright runner that executes the JSON on three browsers (AC: 3)
- [ ] Add the accessibility audit, contrast, keyboard and reduced-motion checks (AC: 4, 5)
- [ ] Add the FR coverage report to CI (AC: 6)

## Dev Notes
- Traces: FR-011, FR-012, FR-015, FR-016, FR-030, FR-031, FR-034, FR-051, FR-060, FR-063, NFR-010, NFR-011, NFR-013, NFR-040, NFR-051.
- Depends on stories 2.1 to 2.5. Scenarios are derived from the Given/When/Then acceptance criteria in the PRD and the stories; keep the vocabulary small and fixed (ADR-0007).
- Use the synthetic fixture package and fixture progress; the test-only `today` hook exists from story 2.1.
- The same JSON is executed by the XCUITest runner in story 4.3; write steps in terms of test IDs, never CSS selectors.
- Kata, exam and graduation scenarios are added in story 8.1.
- The PRD's "6 key journeys" for NFR-010 includes the authoring journey, which has no screen; scenarios cover UJ-1, UJ-2 and UJ-5 here, and UJ-3 and UJ-4 later.

### References
- [Source: docs/prd.md#NFR-040]
- [Source: docs/prd.md#NFR-010]
- [Source: docs/prd.md#FR-060]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0007-parity-conformance-suite.md]
- [Source: docs/adr/0002-web-stack.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
