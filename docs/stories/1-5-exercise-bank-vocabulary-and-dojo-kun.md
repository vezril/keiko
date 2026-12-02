# Story 1.5: Exercise bank: vocabulary and dojo-kun questions, distractors and practice sequences
Status: ready-for-dev

## Story
As a project owner, I want the build to precompute every vocabulary and dojo-kun question, with fixed distractors and each lesson's practice sequence, so that both apps ask identical questions and only select and grade them.

## Acceptance Criteria
- AC-1: Given any vocabulary entry in the `base` tree, when the bank is built, then it has at least 2 variants of each of the three types `kanji-to-meaning`, `romaji-to-meaning` and `meaning-to-romaji` (English or French to romaji), each with `type` set to that string, `optionKind: item`, 4 option item references, a precomputed option order, an answer index and a `gradedItem` equal to the entry ID.
- AC-2: Given a vocabulary entry, when distractors are chosen, then they are drawn from the same category (falling back to other categories when fewer than 3 exist), exclude the answer and homonyms, and are the top 3 ranked by the FNV-1a hash of `itemId:variant:candidateId`, so a rebuild picks the same ones.
- AC-3: Given line 3 of the `base` dojo-kun, romaji `kokoro wo kitaeru koto`, when its cloze is built, then variant 1 blanks token index 2 (`kitaeru`) and variant 2 blanks token index 0 (`kokoro`); given a line `mizu no wo` with a single word of 3 or more letters, then it has one variant; and given a per-line `cloze:` override, then it blanks the named token index and `check` fails for an index outside the line.
- AC-4: Given a cloze question, when its options are built, then they have `optionKind: text` with literal romaji strings (the answer plus the top 3 distinct words of the other six lines, excluding the answer, ranked by the FNV-1a hash of `itemId:cloze:variant:candidate`), `blank` holds the token index and `gradedItem` is the line ID; and given a line with fewer than 3 distinct candidate words and no `distractors:` list, when `check` runs, then it fails and names the line, and given a `distractors:` list, then it passes and uses that list.
- AC-5: Given the `base` dojo-kun module, when the bank is built, then it holds 2 cloze variants per line (14 in total) and 4 distinct ordering questions over the 7 lines, none in the identity order, each with `steps` in a shuffled order, `answer` in order 1 to 7, no `item` and `gradedItem: null`.
- AC-6: Given a vocabulary lesson of 5 items, when its practice sequence is built, then it lists 10 question IDs, two per item, where item i (0-based position within the lesson) gets types (i mod 3) and ((i + 1) mod 3) over the ordered list [`kanji-to-meaning`, `romaji-to-meaning`, `meaning-to-romaji`], in an order fixed by the FNV-1a hash; and given the dojo-kun lesson, then it lists the 7 variant-1 cloze questions and the first ordering question, 8 in all.
- AC-7: Given the same content built twice, when the banks are compared, then they are identical, and given a synthetic package of 150 vocabulary entries with its bank, then the package is at most 5 MB.
- AC-8: Given every vocabulary lesson of 3 or more items in the built `base` and `two-belt` packages, when the practice-type test runs, then each lesson's practice sequence contains all three vocabulary types.

## Tasks / Subtasks
- [ ] Implement the vocabulary bank: variants, `optionKind: item`, option order, `gradedItem` (AC: 1)
- [ ] Implement deterministic same-category distractors with homonym exclusion (AC: 2)
- [ ] Implement the cloze blank rule, the `cloze:` override and its index check (AC: 3)
- [ ] Implement cloze distractors from the other lines, the `distractors:` override and the feasibility rule in `check`, and document `cloze` and `distractors` in `docs/content-schema.md` (AC: 4)
- [ ] Implement the dojo-kun ordering shuffles and the 14-cloze, 4-ordering bank (AC: 5)
- [ ] Fill each lesson's `practice` list and regenerate the fixture packages with `make fixtures` (AC: 6)
- [ ] Add the rebuild-identity test and the 150-entry size test, plus seeded bad cloze cases to the corpus (AC: 7)
- [ ] Implement the type rotation in the practice sequence and add the test that every vocabulary lesson of 3 or more items contains all three types (AC: 6, 8)

## Dev Notes
- Traces: FR-010, FR-012, FR-013, FR-070, NFR-002, SM-5.
- Depends on story 1.4 (package, FNV-1a, lessons). The single definition of the blank rule, distractor rule, question shapes and bank contents is architecture section 5.6; read it before starting. Kata and exam pools are added in stories 6.2 and 7.1.
- Question shapes (from section 5.6). Item-based: `{ id, type, item, gradedItem, optionKind: "item", options: [itemIds], answer: index }`. Cloze: `{ id, type: "cloze", item, gradedItem, blank, optionKind: "text", options: [strings], answer }`. Ordering: `{ id, type: "ordering", scope, gradedItem: null, steps: [...], answer: [...] }` with no `item`. An ordering question scores all or nothing and never grades SRS. A ordering shuffle is never the identity.
- Cloze tokenising: split on single spaces, strip punctuation, lower case for distractor comparison; candidate blank words have 3 or more letters (if a line has none, every token is a candidate). Variant 2 blanks the second longest candidate, first occurrence on a tie.
- Confirm that the dojo-kun entry field used for the cloze is `romaji` (the story 1.2 schema holds it); if the schema differs, record the actual field name in the Dev Agent Record and tell the architect.
- Planner decision, to confirm: the architecture does not say how long a lesson's practice sequence is. This story uses 2 questions per vocabulary item (a 5-item lesson gives 10 questions, the "question 4 of 10" of the lesson-resume stories) and, for the dojo-kun, 7 cloze plus 1 ordering.
- Type rotation (readiness round 2): item i gets types (i mod 3) and ((i + 1) mod 3), so any lesson of 3 or more items covers all three types, which story 2.2 AC-2 and the lessons spec require. A hash-only choice of two types per item would not guarantee it.
- Options for item-based questions are item references; the apps render the field and language, which keeps the bank neutral for the UI-language decision (OPEN-05).
- The guess model (p = 0.25) is weaker for cloze because only six other lines supply distractors (architecture risk 17); the `distractors:` override exists for that.
- No runtime randomness: every choice comes from FNV-1a (architecture 6.3).
- Keep the package small: a bank for about 150 entries stays far below 5 MB.

### References
- [Source: docs/prd.md#FR-012]
- [Source: docs/prd.md#FR-013]
- [Source: docs/prd.md#NFR-002]
- [Source: docs/architecture.md#5.3 The build]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/architecture.md#6.3 Selection hash]
- [Source: docs/adr/0004-content-format-and-pipeline.md]
- [Source: docs/adr/0008-exam-construction.md]
- [Source: openspec/changes/white-belt-release-1/specs/content-model/spec.md]
- [Source: openspec/changes/white-belt-release-1/specs/lessons/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
