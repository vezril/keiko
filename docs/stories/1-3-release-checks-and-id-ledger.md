# Story 1.3: Release checks, ID ledger and provenance gate
Status: ready-for-dev

## Story
As a project owner, I want a release check that blocks unverified entries, third-party text and silent ID changes, so that nothing wrong reaches students and their progress is never orphaned.

## Acceptance Criteria
- AC-1: Given a belt with an entry marked `verification: unverified` and no waiver, when `tools/content release` runs, then it fails and lists that entry ID.
- AC-2: Given the same entry with a non-empty `waiver` string, when the release check runs, then it passes and the report lists the waived entry with its waiver text.
- AC-3: Given an entry marked `provenance: third-party`, when the release check runs, then it fails and names the entry.
- AC-4: Given an ID recorded in `content/id-ledger.yaml` that is absent from content and not marked retired, or a renamed ID, when the release check runs, then it fails and names the ID; given the ID marked retired with `replacedBy`, when the check runs, then it passes.
- AC-5: Given an entry whose French text was edited but whose ID is unchanged, when the release check runs, then it passes (FR-008: text edits never change IDs).
- AC-6: Given a module of 2 items with no explicit `lessons` list, when the check runs, then it fails; given a one-lesson override, when the check runs, then it passes; given an override lesson of 11 items, when the check runs, then it fails.
- AC-7: Given a belt with `exam.enabled: false`, when the release check runs, then no exam pool or guess-pass rule is applied to that belt.
- AC-8: Given the `base` and `two-belt` fixture trees, when `tools/content release` runs on each, then it exits 0 and runs every rule of `check` as well.

## Tasks / Subtasks
- [ ] Add `verification`, `waiver` and `provenance` handling and the `release` command with a readable report (AC: 1, 2, 3, 8)
- [ ] Implement the ID ledger: the file format (`active` or `retired`, optional `replacedBy`), the append-only comparison and its tests (AC: 4, 5)
- [ ] Implement the lesson-size rule and the `lessons:` override schema (AC: 6)
- [ ] Make belt-level rules conditional on `exam.enabled` and test the disabled case (AC: 7)
- [ ] Add seeded bad fixtures for each new rule to the corpus from story 1.2 and document the new properties in `docs/content-schema.md` (AC: 1, 3, 4, 6)

## Dev Notes
- Traces: FR-004, FR-008, FR-010, FR-071; constraint C-2 (no copied third-party content), NFR-060.
- Depends on story 1.2 (schema, loader, corpus, the `base` and `two-belt` fixture trees).
- The ledger lives in `content/id-ledger.yaml`: every released ID with `status: active` or `retired` and optional `replacedBy`. A released ID may never disappear or be renamed. New IDs are appended by the owner or by `release` when it is run with an explicit flag; never silently.
- Unverified entries fail only the release check, not the everyday `check`, so the owner can commit work in progress.
- Lesson size 3 to 10 (the build's default split is in story 1.4); a module with fewer than 3 items needs an explicit single-lesson override.
- Report waived entries even on success so the owner sees what is shipping.

### References
- [Source: docs/prd.md#FR-004]
- [Source: docs/prd.md#FR-008]
- [Source: docs/prd.md#FR-010]
- [Source: docs/architecture.md#5.2 The content check]
- [Source: docs/architecture.md#6.5 Migration]
- [Source: docs/adr/0004-content-format-and-pipeline.md]
- [Source: openspec/changes/white-belt-release-1/specs/content-model/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
