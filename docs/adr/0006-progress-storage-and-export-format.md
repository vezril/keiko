# ADR-0006: Progress storage and export format

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
Progress is local only, with no account and no identifier (NFR-020, FR-054). It must survive app and content updates (FR-062), a forced kill (NFR-050), and move between devices and platforms as a file (FR-063, OPEN-04 working assumption). Safari can evict script-writable storage after seven days of Safari use without interaction [WebKit ITP post].

## Decision
- One JSON document, `format: keiko-progress`, integer `schemaVersion`, identical on both platforms and used verbatim as the export format.
- Web: `localStorage` under a versioned key behind a `ProgressStore` interface; request `navigator.storage.persist()`. iOS: a JSON file in Application Support written atomically. Write after every completed answer.
- Keys are content stable IDs. Dates are local calendar dates. No device ID, no timestamps beyond dates.
- Module completion is derived from item state. Lesson and review snapshots are discarded when `contentVersion` differs.
- Migration: pure `N to N+1` functions with shared fixtures; keep a `progress.bak` before migrating; refuse to open newer-than-app progress.
- Import validates strictly (schema, 1 MB cap, known IDs) and replaces after confirmation; merge is deferred.

## Consequences
- Positive: storage, export and import share one format, so cross-platform transfer is free and parity is testable.
- Positive: no database dependency on either platform.
- Negative: a single document rewritten on each answer is fine at tens of kilobytes but would need change if history grows. [Reasoning]
- Negative: iOS Safari eviction remains a residual web risk; mitigations are hints and the native app.
- Negative: replace-only import can overwrite newer progress; the confirmation shows a summary.
