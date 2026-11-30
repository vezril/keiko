# Story 1.2: Content schema and structural content check
Status: ready-for-dev

## Story
As a project owner, I want a documented content schema and a check that reports errors by item and field, so that I can author content without reading code and a malformed file never reaches students.

## Acceptance Criteria
- AC-1: Given the synthetic fixture content in `spec/fixtures/content/` (belts White and Orange with Orange empty, two vocabulary modules, a seven-line dojo-kun module), when `tools/content check` runs, then it exits 0 and prints no errors.
- AC-2: Given a vocabulary entry with no `fr` field, when the check runs, then it exits non-zero and the report names the entry ID and the field `fr`.
- AC-3: Given a requirement that links an entry ID which does not exist, when the check runs, then it fails and names the dangling reference.
- AC-4: Given two items that share one stable ID, or an ID that breaks the ID grammar, when the check runs, then it fails and names the ID.
- AC-5: Given module positions 1 and 3, a kata whose step indices are 0, 1, 3, or a dojo-kun module with six lines, when the check runs, then it fails and names the module or kata for each case.
- AC-6: Given a belt list with Blue before Orange, when the check runs, then it fails; given Orange with zero modules, when the check runs, then it passes.
- AC-7: Given a belt whose kata module precedes a vocabulary module, when the check runs, then it fails and names the module.
- AC-8: Given a romaji value written as a bare `no` that a YAML parser reads as a boolean, when the check runs, then it fails and states that the field must be a string.
- AC-9: Given the seeded-error corpus in `spec/fixtures/bad-content/` with at least 12 packages, one per rule above and per other schema rule, when the check runs on each, then every package fails with a message that names the item and field.
- AC-10: Given the schema files in `content/schema/`, when the documentation test runs, then every schema property appears in `docs/content-schema.md`, and the document explains how to author a belt, a module, a vocabulary entry, dojo-kun lines, a kata and exam rules.

## Tasks / Subtasks
- [ ] Write the JSON Schemas under `content/schema/` for belts, belt files, module files, vocabulary entries, dojo-kun lines, kata and exam rules, with all text fields typed as strings (AC: 2, 8)
- [ ] Implement the loader using a YAML 1.2 parser and the `check` command that reports `file: item-id.field: message` and exits non-zero on any error (AC: 1, 2, 8)
- [ ] Implement the semantic rules: unique IDs and ID grammar, valid cross-references, contiguous module positions and kata steps, seven dojo-kun lines, belt order as a prefix of the canonical order, kata after vocabulary and dojo-kun (AC: 3, 4, 5, 6, 7)
- [ ] Create the synthetic good fixture content under `spec/fixtures/content/` (AC: 1)
- [ ] Create the seeded-error corpus and the test that runs the check on each (AC: 9)
- [ ] Write `docs/content-schema.md` for the owner and the documentation test (AC: 10)

## Dev Notes
- Traces: FR-001, FR-002, FR-003, FR-005, FR-006, FR-007, FR-008, FR-017, FR-071, FR-072.
- Authoring layout, rules and ID grammar `^[a-z0-9]+(\.[a-z0-9-]+)+$` with prefixes `belt.`, `mod.`, `voc.`, `dk.`, `kata.`, `ks.`, `req.` are in the architecture. Homonyms get distinct IDs.
- YAML parser, JSON Schema validator and any helper libraries are dev dependencies of the content tool only. The apps never parse YAML.
- Belt order must be a prefix of White, Orange, Blue, Yellow, Green, Brown, Shodan. Orange may have no modules (it is only the graduation target in release 1).
- The schema allows `exam.enabled: false` with no sections. Exam feasibility rules come in story 7.1. Release-only rules (verification, provenance, ledger) come in story 1.3.
- Required languages: EN and FR on every entry; dojo-kun lines need EN, FR, Japanese and romaji.
- The check is the owner's safety net: messages must be readable by a non-programmer (file, item, field, what to fix).
- Content check is the one place the false-negative target applies: 0 seeded-error packages may pass (SM-5 counter-metric).
- Write all fixture content in synthetic terms (made-up words are fine); never real syllabus data.

### References
- [Source: docs/prd.md#FR-071]
- [Source: docs/prd.md#FR-003]
- [Source: docs/prd.md#FR-017]
- [Source: docs/architecture.md#5.1 Authoring format]
- [Source: docs/architecture.md#5.2 The content check]
- [Source: docs/architecture.md#6.1 Stable IDs]
- [Source: docs/adr/0004-content-format-and-pipeline.md]
- [Source: openspec/changes/white-belt-release-1/specs/content-model/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
