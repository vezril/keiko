# Story 5.2: Dojo-kun content (owner-supplied)
Status: blocked: awaiting the owner's English text, canonical variant and French ruling

## Story
As a white belt student, I want the seven dojo-kun lines in Japanese, romaji, French and English exactly as my dojo recites them, so that I can memorize the right oath.

## Acceptance Criteria
- AC-1: Given the owner-supplied text, when the dojo-kun file is authored at `content/entries/dojo-kun.yaml`, then it holds exactly 7 lines numbered 1 to 7, each with Japanese text, romaji, French and English, and `tools/content check` passes.
- AC-2: Given lines 3 and 4, which have dojo variants in the source, when they are authored, then the canonical dojo wording is the one the owner confirmed and the other variant is recorded in the line's variant field.
- AC-3: Given every line, when `tools/content release` runs, then each line is `verification: verified` and has `provenance: owner`.
- AC-4: Given the French lines the owner reviewed, when they are authored, then each French line translates its Japanese line, with the owner's ruling recorded for any line where the source French differs from the Japanese meaning.
- AC-5: Given the dojo-kun module, when lessons are built, then it has one lesson of 7 items, the bank holds at least one cloze question for every line and 4 ordering questions over the 7 lines, and the check reports no cloze feasibility error (a blankable word and at least 3 distinct wrong options from the other lines for each line, or an author override).
- AC-6: Given the new IDs, when the release check runs, then they are in `content/id-ledger.yaml`.
- AC-7: Given the built cloze questions, when the owner reviews them, then the blanked word and the wrong options of each line are confirmed as sensible, and any line the owner finds weak carries a `cloze:` or `distractors:` override.

## Tasks / Subtasks
- [ ] Receive the owner's English text, canonical variants and French ruling (AC: 1, 2, 4)
- [ ] Author `content/entries/dojo-kun.yaml` and the dojo-kun module in the white belt (AC: 1, 2, 5)
- [ ] Run the check and the release check and fix every report, including any cloze feasibility error (AC: 3, 5)
- [ ] Add the IDs to the ledger (AC: 6)
- [ ] Review the built cloze blanks and options with the owner and add overrides where needed (AC: 7)

## Dev Notes
- Traces: FR-005, FR-004, FR-008, FR-013, SM-1.
- Owner dependency (critical path for the pilot): the PRD records that the English dojo-kun is missing (OPEN-10), that lines 3 and 4 have variants where one looks like a typo, and that the French of lines 3, 5 and 6 does not match the Japanese (PRD "Notes on source content", items 9 to 11). Where the dojo's wording differs from a general source, the dojo's wins (constraint C-1).
- The architecture's check requires English on every shipped dojo-kun line; the PRD's relaxation of English to optional (OPEN-10 working assumption) is not adopted here. The owner is asked to confirm this. If the owner cannot supply English, the pilot ships without the dojo-kun module and this story stays blocked.
- The cloze is built on the `romaji` field with the English line as the prompt (architecture 5.6), so the romaji must be the recited form, written one word per space with no stray punctuation.
- Never copy translations from other sources (C-2); the owner supplies or approves each line.
- Code stories do not wait for this story; they use the synthetic dojo-kun in the `base` fixture tree.

### References
- [Source: docs/prd.md#FR-005]
- [Source: docs/prd.md#OPEN-10]
- [Source: docs/prd.md#C-1]
- [Source: docs/prd.md#Notes on source content]
- [Source: docs/architecture.md#5.2 The content check]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: openspec/changes/white-belt-release-1/specs/content-model/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
