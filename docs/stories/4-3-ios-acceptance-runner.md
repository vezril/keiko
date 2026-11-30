# Story 4.3: iOS acceptance runner (XCUITest)
Status: ready-for-dev

## Story
As a project owner, I want the iOS app to run the same acceptance scenarios as the web, so that parity is proved by one suite and not by trust.

## Acceptance Criteria
- AC-1: Given the compiled scenarios in `spec/acceptance/`, when the XCUITest runner runs on a simulator, then it executes every R1a scenario using the same step vocabulary and test IDs, and all pass.
- AC-2: Given a scenario that names a test ID the iOS app does not expose, when the runner runs, then the run fails and names the identifier.
- AC-3: Given the largest accessibility Dynamic Type size, when the lesson and review journeys run, then no question and none of its answer options is truncated.
- AC-4: Given the iOS and web runs for the same commit, when their results are compared, then the set of passing scenarios is identical, and every platform-specific difference is listed in `docs/release-notes-parity.md`.
- AC-5: Given the CI environment, when the iOS job runs, then it runs the scenario suite within the job time limit, or the story documents the local-Mac fallback command if the hosted macOS runner is unavailable.
- AC-6: Given `docs/voiceover-checklist.md`, when it is read, then it lists the manual VoiceOver steps for each R1a journey and an area to record the result of each pass.

## Tasks / Subtasks
- [ ] Write the XCUITest runner that reads the compiled scenario JSON and maps each step to a UI action (AC: 1, 2)
- [ ] Wire launch arguments for the fixture package, `today` and fixture progress (AC: 1)
- [ ] Add the Dynamic Type check (AC: 3)
- [ ] Add the cross-platform result comparison and the allowed-differences document (AC: 4)
- [ ] Add the iOS CI job, or document the fallback if the hosted runner is unavailable (AC: 5)
- [ ] Write the manual VoiceOver checklist (AC: 6)

## Dev Notes
- Traces: FR-011, FR-016, FR-031, FR-051, FR-060, NFR-010, NFR-012, NFR-040, SM-4.
- Depends on stories 3.1 to 3.4 and 4.2. Keep the iOS scenario set focused on the key journeys because XCUITest is slower and flakier than Playwright (ADR-0003).
- Free macOS runner availability on public repositories is unverified; the fallback is to run the suite on a local Mac and record the result.
- The test-only `today` and fixture hooks are in the app from story 3.1 and must be absent from release builds.
- Release notes list allowed differences (navigation idioms, gestures) per NFR-040.

### References
- [Source: docs/prd.md#NFR-040]
- [Source: docs/prd.md#NFR-010]
- [Source: docs/prd.md#SM-4]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
