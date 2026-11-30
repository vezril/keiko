# Story 2.5: Web: progress safety (migration, export, import, reset)
Status: ready-for-dev

## Story
As a student, I want my progress to survive app and content updates and to move to another device as a file, so that I never lose what I have learned.

## Acceptance Criteria
- AC-1: Given a stored progress document at an older `schemaVersion` and a registered migration chain, when the app loads, then the document is migrated step by step to the current version and the previous document is kept as a backup before migrating.
- AC-2: Given stored progress with a `schemaVersion` newer than the app supports, when the app loads, then it is not opened for writing, not downgraded, and a message says an update is needed.
- AC-3: Given a content update that edits the text of an item the student has progress on, when the app loads the new package, then progress on that item is unchanged.
- AC-4: Given a content update that removes an item with no replacement, when the app loads, then progress on other items is intact and the removed item is dropped from review without an error; and given an item retired with `replacedBy`, then its record moves to the replacement, keeping the record with the higher stability if both exist.
- AC-5: Given a content update that adds an item to a completed module, when the app loads, then the new item is unlearned and the module is incomplete again, and graduation, if recorded, is unchanged.
- AC-6: Given the student chooses export, when the file is saved, then it is named `keiko-progress-<date>.json` and its content is the stored progress document.
- AC-7: Given a file larger than 1 MB, not JSON, failing the schema, or naming unknown IDs, when it is imported, then it is rejected with a reason and current progress is unchanged.
- AC-8: Given a valid exported file, when it is imported and the student confirms after seeing a summary of belt and items learned, then current progress is replaced and the belt, completion and review state match the file.
- AC-9: Given the student chooses reset and confirms, when it completes, then all progress is cleared, and given the student cancels, then nothing changes.
- AC-10: Given a browser that has not granted persistent storage, when home is shown, then the app has asked for persistence and shows a hint to export progress, and on iOS Safari also a hint to install the app or use the native app.

## Tasks / Subtasks
- [ ] Implement `Migrator` as pure `N to N+1` functions with a test-registered extra step, the backup and the newer-than-app refusal (AC: 1, 2)
- [ ] Implement content migration by ID: retired map, `replacedBy`, dropping removed items, new items unlearned (AC: 3, 4, 5)
- [ ] Implement `Exporter` and `Importer` with strict validation and the confirmation summary, exposing the import control with a test ID and the confirmation as `dialog.confirm` (AC: 6, 7, 8)
- [ ] Build the settings screens for export, import and reset with confirmations (AC: 6, 8, 9)
- [ ] Request `navigator.storage.persist()` and show the export and install hints (AC: 10)
- [ ] Add fixtures for each migration and import case under `spec/fixtures/progress/base/` and extend `spec/test-ids.json` (AC: 1, 4, 7)

## Dev Notes
- Traces: FR-008, FR-047, FR-050, FR-062, FR-063, NFR-020, NFR-050.
- Depends on stories 2.1 and 2.2. Story 4.1 later turns these fixtures into cross-language vectors; keep migration and import validation pure so the same inputs can be reused. Migration and import fixtures pair with the `base` package, so they live under `spec/fixtures/progress/base/`; content-update cases name the changed package files they use.
- Schema version is 1 today, so the migration chain needs a registered test-only step to prove the mechanism; do not ship a fake 1 to 2 migration to students.
- The progress document is the export format, byte for byte after canonical key order; no second mapping.
- Import replaces, never merges (merge needs conflict rules and is deferred). Imported files are untrusted: JSON only, 1 MB cap, schema-validated, known IDs only.
- The scenario runner (story 4.2) drives import with `import file <fixture>` and `confirm`, so the import control and the confirmation button need stable test IDs, `dialog.confirm` for every confirmation (import, reset, retake).
- Graduation is never reversed by a content change (FR-047); only the explicit reset clears it.
- iOS Safari can evict script-writable storage after seven days without interaction; the export hint is the mitigation, not a guarantee.

### References
- [Source: docs/prd.md#FR-062]
- [Source: docs/prd.md#FR-063]
- [Source: docs/prd.md#FR-047]
- [Source: docs/architecture.md#6.5 Migration]
- [Source: docs/architecture.md#9. Storage on each platform]
- [Source: docs/adr/0006-progress-storage-and-export-format.md]
- [Source: openspec/changes/white-belt-release-1/specs/progress/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
