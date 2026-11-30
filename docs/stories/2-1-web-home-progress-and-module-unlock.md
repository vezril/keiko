# Story 2.1: Web: content load, home, local progress and module unlock
Status: ready-for-dev

## Story
As a student, I want to open the web app with no sign-up and see my belt progress and the next module I can study, so that I can start studying straight away.

## Acceptance Criteria
- AC-1: Given a first launch with the compiled `base` fixture package and no saved progress, when the app opens, then the home screen shows the White belt at 0 of 5 modules with no sign-up step, and the only network requests are GETs for static files from the app's own origin.
- AC-2: Given the progress fixture `base/two-of-five`, when home is shown, then it reads 2 of 5 and names the third module as current.
- AC-3: Given module 1 incomplete, when the module list is shown, then module 2 is locked and not playable; and given module 1 becomes complete, when the list is shown again, then module 2 is unlocked.
- AC-4: Given any state change, when it completes, then the progress document of the architecture (`format: keiko-progress`, `schemaVersion: 1`) is written to local storage under a versioned key, reopening the app restores it, and it holds no device identifier and no timestamp finer than a date.
- AC-5: Given a package whose `schemaVersion` is higher than the app supports, when the app loads, then it refuses that package, keeps the bundled one and shows no error to the student.
- AC-6: Given White with `exam.enabled: false`, when the student opens the exam entry, then no exam is offered and a message says the exam arrives with the kata release.
- AC-7: Given the streak setting at its default, when the app is used, then no streak is shown anywhere.
- AC-8: Given a test build started with a `today` override and a fixture progress document, when home loads, then the app uses them; and given a release build, when the same parameters are supplied, then they are ignored.

## Tasks / Subtasks
- [ ] Implement `ContentStore` (load, verify `format`, `schemaVersion`, `contentVersion`) and `Catalog` (belts, modules, unlock rule) in `web/src/core` (AC: 1, 3, 5)
- [ ] Implement the progress document types, the `ProgressStore` interface and its local-storage implementation, written after every state change (AC: 4)
- [ ] Build the home, module list and exam-entry screens with progress by belt and the disabled-exam message (AC: 1, 2, 3, 6)
- [ ] Add the streak setting (off by default) to the settings state (AC: 7)
- [ ] Add the test-only `today` and fixture-progress hooks, excluded from release builds, plus a build test that proves it (AC: 8)
- [ ] Create `spec/test-ids.json` with the identifiers for the screens built here, apply them as `data-testid`, and create the progress fixture `base/two-of-five` (AC: 2, 3, 6)

## Dev Notes
- Traces: FR-016, FR-050, FR-051, FR-053, FR-054, FR-040, NFR-020.
- Depends on story 1.4 (package; the compiled fixture packages are in `spec/fixtures/packages/`). Use the synthetic fixture family of story 1.2; never real syllabus data. The `base` tree has 5 White modules, so "2 of 5" is `base/two-of-five`: modules 1 and 2 fully learned.
- Progress fixtures live under `spec/fixtures/progress/<package>/`, and the directory names the package the fixture pairs with. This story creates the first one.
- Pure core in `web/src/core` (reducer, no DOM, no React imports). Screens driven by app state, no router library, no state library.
- Progress document shape is in the architecture (section 6.4). Module completion is derived: complete when every item in the module is learned (the lesson story, 2.2, sets `learned` when a lesson finishes). Locked in order, no preview (PRD OPEN-14 working assumption).
- `spec/test-ids.json` is the shared test ID contract: one list used as `data-testid` on web and `accessibilityIdentifier` on iOS. Later stories append to it. Story 4.2 adds `dialog.confirm`.
- The test-only override must not exist in release bundles. Add a build check.
- English UI strings in one catalogue file (UI language, OPEN-05, is still open); content is bilingual.
- Do not add a runtime dependency beyond `react` and `react-dom` in this story (`ts-fsrs` arrives in story 2.3).

### References
- [Source: docs/prd.md#FR-051]
- [Source: docs/prd.md#FR-016]
- [Source: docs/prd.md#FR-054]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0002-web-stack.md]
- [Source: docs/adr/0006-progress-storage-and-export-format.md]
- [Source: openspec/changes/white-belt-release-1/specs/progress/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
