# Story 1.2: Content schema, structural content check and the fixture family
Status: ready-for-dev

## Story
As a project owner, I want a documented content schema, a check that reports errors by item and field, and one defined family of synthetic fixtures, so that I can author content without reading code, a malformed file never reaches students, and every later story tests against the same data.

## Acceptance Criteria
- AC-1: Given the synthetic content trees in `spec/fixtures/content/`, when `tools/content check` runs on each, then it exits 0 and prints no errors, and the trees are `base` (belts White and Orange with Orange empty; White with five modules in order, four vocabulary modules of 9, 10, 20 and 21 entries, 60 entries in total spread over at least 4 categories of at least 8 entries each and including two homonym pairs, then a dojo-kun module of seven lines whose line 3 romaji is `kokoro wo kitaeru koto` and whose lines each have at least two words of 3 or more letters; exam disabled) and `two-belt` (`base` plus an Orange belt holding one vocabulary module of 6 entries with an explicit `lessons:` list of two lessons of 3).
- AC-2: Given the fixture rule that a progress fixture names the package it pairs with, when the fixture location test runs, then every file under `spec/fixtures/progress/` sits in a directory named after an existing content tree and has `format: keiko-progress`, a file outside such a directory fails the test, and `spec/fixtures/README.md` lists each content tree with the story that creates it (`base` and `two-belt` here, `kata` in story 6.2, `exam` in story 7.1) and each progress fixture with its package.
- AC-3: Given a vocabulary entry with no `fr` field, a requirement that links an entry ID which does not exist, or two items that share one stable ID or an ID that breaks the ID grammar, when the check runs, then it exits non-zero for each case and the report names the entry and field, the dangling reference, or the ID.
- AC-4: Given module positions 1 and 3, a kata whose step indices are 0, 1, 3, or a dojo-kun module with six lines, when the check runs, then it fails and names the module or kata for each case.
- AC-5: Given a belt list with Blue before Orange, or a belt whose kata module precedes a vocabulary module, when the check runs, then it fails and names the belt or module; and given Orange with zero modules, when the check runs, then it passes.
- AC-6: Given a romaji value written as a bare `no` that a YAML parser reads as a boolean, when the check runs, then it fails and states that the field must be a string.
- AC-7: Given the seeded-error corpus in `spec/fixtures/bad-content/` with at least 12 packages, one per rule above and per other schema rule, when the check runs on each, then every package fails with a message that names the item and field.
- AC-8: Given the schema files in `content/schema/`, when the documentation test runs, then every schema property appears in `docs/content-schema.md`, and the document explains how to author a belt, a module, a vocabulary entry, dojo-kun lines, a kata and exam rules.

## Tasks / Subtasks
- [ ] Write the JSON Schemas under `content/schema/` for belts, belt files, module files, vocabulary entries, dojo-kun lines, kata and exam rules, with all text fields typed as strings (AC: 3, 6)
- [ ] Implement the loader using a YAML 1.2 parser and the `check` command that reports `file: item-id.field: message` and exits non-zero on any error (AC: 1, 3, 6)
- [ ] Implement the semantic rules: unique IDs and ID grammar, valid cross-references, contiguous module positions and kata steps, seven dojo-kun lines, belt order as a prefix of the canonical order, kata after vocabulary and dojo-kun (AC: 3, 4, 5)
- [ ] Author the `base` and `two-belt` content trees with synthetic made-up words (AC: 1)
- [ ] Write the fixture location test and `spec/fixtures/README.md` (AC: 2)
- [ ] Create the seeded-error corpus and the test that runs the check on each (AC: 7)
- [ ] Write `docs/content-schema.md` for the owner and the documentation test (AC: 8)

## Dev Notes
- Traces: FR-001, FR-002, FR-003, FR-005, FR-006, FR-007, FR-008, FR-017, FR-071, FR-072.
- This story owns the fixture family; every later story names its fixture from this list. All content is synthetic (made-up words are fine), never real syllabus data.

  | Tree or fixture | Shape | Created by |
  |---|---|---|
  | `base` | as in AC-1 | this story |
  | `two-belt` | `base` plus Orange with a 6-entry module in lessons of 3 and 3 | this story |
  | `kata` | `base` plus a 21-step kata as the sixth White module, exam disabled | story 6.2 |
  | `exam` | `kata` with the exam enabled and the White defaults | story 7.1 |
  | `spec/fixtures/progress/<package>/<name>.json` | progress documents; the directory is the pairing | the story that needs each one |

  Compiled packages for the iOS tests are written by story 1.4 (`make fixtures`).
- The 60-entry vocabulary lets later stories test a 60-item review cap, a 9-entry module (lessons of 5 and 4) and the exam vocabulary pool (20 questions drawn from 60 items). Keep the categories balanced so same-category distractors always exist.
- Authoring layout, rules and ID grammar `^[a-z0-9]+(\.[a-z0-9-]+)+$` with prefixes `belt.`, `mod.`, `voc.`, `dk.`, `kata.`, `ks.`, `req.` are in the architecture. Homonyms get distinct IDs.
- YAML parser, JSON Schema validator and any helper libraries are dev dependencies of the content tool only. The apps never parse YAML.
- Belt order must be a prefix of White, Orange, Blue, Yellow, Green, Brown, Shodan. Orange may have no modules (it is only the graduation target in release 1).
- The schema allows `exam.enabled: false` with no sections. Release-only rules (verification, provenance, ledger) come in story 1.3; cloze feasibility in story 1.5; exam feasibility in story 7.1. Each story that adds a schema property must also add it to `docs/content-schema.md` so the documentation test stays green.
- Required languages: EN and FR on every entry; dojo-kun lines need EN, FR, Japanese and `romaji` (the cloze in story 1.5 is built on `romaji`).
- The check is the owner's safety net: messages must be readable by a non-programmer (file, item, field, what to fix).
- Content check is the one place the false-negative target applies: 0 seeded-error packages may pass (SM-5 counter-metric).

### References
- [Source: docs/prd.md#FR-071]
- [Source: docs/prd.md#FR-003]
- [Source: docs/prd.md#FR-017]
- [Source: docs/architecture.md#5.1 Authoring format]
- [Source: docs/architecture.md#5.2 The content check]
- [Source: docs/architecture.md#6.1 Stable IDs]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0004-content-format-and-pipeline.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]
- [Source: openspec/changes/white-belt-release-1/specs/content-model/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
