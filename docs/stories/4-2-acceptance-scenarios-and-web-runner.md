# Story 4.2: Scenario format, compiler and the web runner
Status: ready-for-dev

## Story
As a project owner, I want one set of acceptance scenarios in a fixed step vocabulary, traced to requirement IDs, with a web runner, so that web and iOS are held to the same behaviour and each requirement is visibly covered.

## Acceptance Criteria
- AC-1: Given the scenario format, when a scenario is written, then it uses only the fixed step vocabulary (`launch package <fixture> progress <fixture> today <date>`, `relaunch [kill]`, `set-network on|off`, `import file <fixture>`, `confirm`, `set-today <date>`, `tap <test-id>`, `expect-text <test-id> <text>`, `export-compare <fixture>`), cites at least one FR ID, and `make scenarios` compiles it to JSON in `spec/acceptance/` and fails on an unknown step.
- AC-2: Given a `launch` step, when it compiles, then it fails unless the named progress fixture sits in the directory of the named package, and fails when either fixture does not exist.
- AC-3: Given one self-test scenario per step, when the Playwright runner executes them, then `launch` starts a new browser context with the package, progress and clock, `relaunch` opens a new page in the same context with storage kept (`kill` closes without letting handlers run), `set-network` toggles `context.setOffline`, `import file` uses `setInputFiles` on the import control, `confirm` clicks the element with test ID `dialog.confirm`, `set-today` updates the clock override and reloads the screen state, and each step behaves as stated.
- AC-4: Given the R1a scenario set, when it is read, then it contains at least 12 scenarios covering first launch, a vocabulary lesson, a dojo-kun lesson, resume (`relaunch kill` mid-lesson), review with a cap and filter (the cap comes from the progress fixture's `settings.sessionSize`), progress display, export and import (`import file`, `confirm`, `export-compare`), reset, and offline study (`set-network off`), each tracing to its FR IDs.
- AC-5: Given the compiled scenarios, when the Playwright runner runs them on Chromium, Firefox and WebKit, then all pass.
- AC-6: Given `spec/test-ids.json`, when the web unit test runs, then it fails on any identifier a scenario names that the web screens do not expose, and the list includes `dialog.confirm`.

## Tasks / Subtasks
- [ ] Define the scenario JSON schema and the step vocabulary with the pairing check, and write the compiler behind `make scenarios` (AC: 1, 2)
- [ ] Write the Playwright runner and its per-step self-test scenarios (AC: 3)
- [ ] Complete `spec/test-ids.json` as the single ID contract and check the web app uses every identifier the scenarios name (AC: 6)
- [ ] Write the R1a scenarios (AC: 4)
- [ ] Run the scenario set on three browsers (AC: 5)

## Dev Notes
- Traces: FR-011, FR-012, FR-015, FR-016, FR-030, FR-031, FR-034, FR-051, FR-060, FR-063, NFR-040.
- Depends on stories 2.1 to 2.6. Scenarios are derived from the Given/When/Then acceptance criteria in the PRD and the stories; keep the vocabulary small and fixed (ADR-0007). The accessibility audit and the FR coverage report are story 4.3.
- The step vocabulary and the Playwright and XCUITest mapping of each step are in architecture section 12 and ADR-0007. The web `launch` seeds storage and a clock override and opens the app; `confirm` applies to every confirmation dialog (import, reset, retake), which is why all of them use the test ID `dialog.confirm`.
- Use the synthetic fixture family of story 1.2 and the progress fixtures created by earlier stories (`base/two-of-five`, `base/resume-lesson`, `base/sixty-learned`, `base/twelve-due`). A review scenario with a cap needs no extra step: `settings.sessionSize` comes from the progress fixture.
- The same JSON is executed by the XCUITest runner in story 4.4; write steps in terms of test IDs, never CSS selectors.
- Kata, exam and graduation scenarios are added in story 8.1.
- The PRD's "6 key journeys" for NFR-010 includes the authoring journey, which has no screen; scenarios cover UJ-1, UJ-2 and UJ-5 here, and UJ-3 and UJ-4 later.

### References
- [Source: docs/prd.md#NFR-040]
- [Source: docs/prd.md#FR-060]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0007-parity-conformance-suite.md]
- [Source: docs/adr/0002-web-stack.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
