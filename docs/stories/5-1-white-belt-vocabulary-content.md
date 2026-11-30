# Story 5.1: White belt vocabulary content (owner-supplied)
Status: blocked: awaiting the owner's white belt vocabulary list and French text

## Story
As a white belt student, I want every white belt term in the app to be correct and complete in Japanese, romaji, English and French, so that I learn the dojo's own vocabulary and not an error.

## Acceptance Criteria
- AC-1: Given the owner-supplied white belt vocabulary list, when the content is authored under `content/entries/vocab/`, then each entry has an ID, kanji, romaji, English, French, a category and `verification: verified`, and `tools/content check` passes.
- AC-2: Given the authored content, when `tools/content release` runs, then it reports 0 unverified entries and 0 waivers, and no entry has third-party provenance.
- AC-3: Given terms that share one romaji with different meanings, when they are authored, then each has its own ID and the check reports no duplicate.
- AC-4: Given the authored modules, when lessons are built, then every lesson has 3 to 10 items and the white belt `belt.yaml` lists the modules in order with vocabulary and dojo-kun modules before any kata module.
- AC-5: Given the syllabus categories of the owner's white belt requirements (positions, blocks, strikes, kicks), when the requirement list is authored, then each requirement lists its category and links to its entries (FR-007).
- AC-6: Given the authored vocabulary, when the count is checked, then there are at least 20 verified entries in the vocabulary pool, and the report warns below 40, because the exam draws 20 vocabulary questions and keeps a pool of at least twice that for varied retakes.
- AC-7: Given the full authored set, when the owner reviews it, then the owner has recorded one romaji convention (for example how macrons are used) and applied it to every entry.

## Tasks / Subtasks
- [ ] Receive the owner's list: which entries belong to white, their French text, and the confirmation of every "less sure" term (AC: 1, 2)
- [ ] Author the vocabulary YAML files and the vocabulary modules, keeping homonyms distinct (AC: 1, 3, 4)
- [ ] Author the requirement list with categories and links (AC: 5)
- [ ] Write the romaji convention into `docs/content-schema.md` and apply it (AC: 7)
- [ ] Run the check and release check, fix every report, and count entries (AC: 2, 6)
- [ ] Add the new IDs to `content/id-ledger.yaml` (AC: 2)

## Dev Notes
- Traces: FR-003, FR-004, FR-007, FR-008, FR-010, SM-1.
- Owner dependency (critical path): the owner supplies which vocabulary entries belong to white, the French for each, and confirmation of each term flagged as uncertain. The source notes have no belt tag per entry and a mostly blank French column (PRD "Notes on source content", items 4 to 8). The agent receives the owner's data as a file in the session and must never copy private note paths into the repository.
- Do not copy text from any other app or organization (C-2). Mark owner-authored entries `provenance: owner`.
- Never ship an unverified entry without an explicit waiver; the owner decides if one is waived.
- Authoring can start with a thin verified slice (one module) to unblock the pilot, but the story is done only when the white list is complete.
- Code stories do not wait for this story; they use synthetic fixtures.
- Homonyms: for example the word for strike and the word for inside must be distinct entries with distinct IDs.

### References
- [Source: docs/prd.md#FR-003]
- [Source: docs/prd.md#FR-004]
- [Source: docs/prd.md#SM-1]
- [Source: docs/prd.md#Notes on source content]
- [Source: docs/architecture.md#5.2 The content check]
- [Source: docs/architecture.md#6.2 Content]
- [Source: openspec/changes/white-belt-release-1/specs/content-model/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
