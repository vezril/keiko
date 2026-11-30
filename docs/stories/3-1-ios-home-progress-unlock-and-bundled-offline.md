# Story 3.1: iOS: content load, home, local progress, module unlock and bundled offline content
Status: ready-for-dev

## Story
As a student, I want the iOS app to open straight to my belt progress with its content already inside, so that I can start studying on first launch even with no signal.

## Acceptance Criteria
- AC-1: Given a first launch on iOS with no network and the compiled `base` fixture package bundled, when the app opens, then the home screen shows the White belt at 0 of 5 modules with no sign-up.
- AC-2: Given the progress fixture `base/two-of-five`, when home is shown, then it reads 2 of 5 and names the third module as current.
- AC-3: Given module 1 incomplete, when the module list is shown, then module 2 is locked and not playable, and given module 1 becomes complete, then module 2 is unlocked.
- AC-4: Given a progress document produced by the web app (the fixture `base/two-of-five`), when `KeikoCore` decodes and re-encodes it, then the result equals the fixture after canonical key ordering, and given any state change, then the document is written atomically to a JSON file in Application Support.
- AC-5: Given a package whose `schemaVersion` is higher than `KeikoCore` supports, when the app loads, then it refuses that package and keeps the bundled one.
- AC-6: Given White with `exam.enabled: false`, when the student opens the exam entry, then no exam is offered and a message says the exam arrives with the kata release.
- AC-7: Given a test build started with a `today` override and a fixture progress file, when home loads, then it uses them, and given a release build, then they are ignored.
- AC-8: Given the app target and the core package, when the CI source check runs, then it fails on any use of `URLSession` or an analytics or tracking import.

## Tasks / Subtasks
- [ ] Bundle the compiled fixture package as a resource and implement `ContentStore` and `Catalog` in `KeikoCore` with no UI imports (AC: 1, 3, 5)
- [ ] Implement the progress document `Codable` types matching the web document and the atomic file `ProgressStore` (AC: 4)
- [ ] Build the SwiftUI home, module list and exam-entry screens with the shared accessibility identifiers (AC: 1, 2, 3, 6)
- [ ] Add the test-only `today` and fixture-progress launch hooks, excluded from release builds, with a build check (AC: 7)
- [ ] Add the CI source check for `URLSession` and analytics imports (AC: 8)

## Dev Notes
- Traces: FR-016, FR-050, FR-051, FR-054, FR-040, NFR-001, NFR-020, NFR-021, NFR-040.
- Depends on story 1.4 (the compiled fixture packages in `spec/fixtures/packages/`), and on `spec/test-ids.json` and the `base/two-of-five` progress fixture from story 2.1 (use the same identifiers as `accessibilityIdentifier`; append new ones to that file). Can run in parallel with stories 2.2 to 2.6.
- Swift and SwiftUI, `@Observable` state container, `NavigationStack`, minimum iOS 18. `KeikoCore` is a local Swift package testable with `swift test`.
- Document shape and key names must match `docs/architecture.md` section 6.4 exactly: the file is also the export format.
- Locked in order, no preview, same as web.
- iOS content is bundled, so first launch works offline (NFR-001); a content update ships as a new app version (OPEN-15 working assumption).
- Runtime dependency allow-list for iOS is `swift-fsrs` only; it arrives in story 3.3. This story adds none.

### References
- [Source: docs/prd.md#FR-051]
- [Source: docs/prd.md#NFR-001]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/architecture.md#9. Storage on each platform]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]
- [Source: docs/adr/0006-progress-storage-and-export-format.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
