# Story 3.5: iOS: progress safety (migration, export, import, reset)
Status: ready-for-dev

## Story
As a student, I want my iOS progress to survive updates and to move to another device as a file, so that I never lose what I have learned.

## Acceptance Criteria
- AC-1: Given every migration vector in `spec/vectors/migration/`, when the `KeikoCore` tests run, then each input document migrates to the expected output, the previous document is kept as `progress.bak` before migrating, and content updates (edited text, removed item, retired item with `replacedBy`, added item) give the expected progress.
- AC-2: Given stored progress with a `schemaVersion` newer than the app supports, when the app loads, then it is not opened for writing, not downgraded, and a message says an update is needed.
- AC-3: Given every import validation vector, when `KeikoCore` validates it, then files over 1 MB, non-JSON files, schema failures and unknown IDs are rejected with a reason and valid files are accepted.
- AC-4: Given the student exports, when the file is saved or shared, then it is named `keiko-progress-<date>.json` and its content is the stored progress document.
- AC-5: Given a valid file exported from the web app, when it is imported and the student confirms after seeing a summary of belt and items learned, then current progress is replaced and belt, completion and review state match the file.
- AC-6: Given the student chooses reset and confirms, when it completes, then all progress is cleared, and given the student cancels, then nothing changes.
- AC-7: Given a rejected import, when the app continues, then current progress is unchanged.

## Tasks / Subtasks
- [ ] Implement `Migrator` and content migration by ID in `KeikoCore` and the XCTest runner for `spec/vectors/migration/` (AC: 1, 2)
- [ ] Implement `Exporter` and `Importer` with strict validation and the XCTest runner for the import vectors (AC: 3, 7)
- [ ] Build the SwiftUI settings screens: export through the system share or file export, import through the system file picker, reset, all with confirmations whose button carries the identifier `dialog.confirm` (AC: 4, 5, 6)
- [ ] Add the test-only launch hook that feeds a named fixture file to the importer entry point, excluded from release builds (AC: 5)
- [ ] Keep `progress.bak` and refuse newer-than-app progress (AC: 1, 2)
- [ ] Add a test that imports a web-exported fixture file (AC: 5)

## Dev Notes
- Traces: FR-008, FR-047, FR-062, FR-063, NFR-040, NFR-050.
- Depends on stories 3.1 and 4.1. Behaviour mirrors story 2.5.
- The system file picker is out of process for XCUITest, so the scenario step `import file <fixture>` reaches the same importer entry point through the test-only launch hook (ADR-0007). The real picker is a manual check recorded in the voiceover and release checklists.
- The iOS file picker and share APIs were not verified in the architecture research; confirm the exact calls at the start of this story and keep the import file read inside the app sandbox rules.
- The document is also the export format; no second mapping. Import replaces and never merges.
- iOS includes the progress file in the user's own device backup by default; nothing is sent to any server.

### References
- [Source: docs/prd.md#FR-062]
- [Source: docs/prd.md#FR-063]
- [Source: docs/architecture.md#6.5 Migration]
- [Source: docs/architecture.md#9. Storage on each platform]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0006-progress-storage-and-export-format.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
