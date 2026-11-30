# Story 1.4: Content build: compiled package, lessons and exercise bank
Status: ready-for-dev

## Story
As a project owner, I want one build that turns the content files into a single versioned package with its lessons and exercises precomputed, so that both apps consume identical content and a new belt needs no code change.

## Acceptance Criteria
- AC-1: Given the synthetic fixture content, when `tools/content build` runs, then it writes one JSON file `build/keiko-content.json` with `format: keiko-content`, `schemaVersion: 1`, a `contentVersion`, an `srs` block, and keyed maps for belts, modules, items, kata, requirements, lessons, bank and exam.
- AC-2: Given the same content built twice, when the two packages are compared, then the `contentVersion` (first 12 hex characters of SHA-256 over the canonical JSON excluding that field) is identical, and when one character of one entry changes, then it differs.
- AC-3: Given the FNV-1a 32-bit hash over UTF-8 bytes, when it hashes the empty string, `a` and `foobar`, then the results are `0x811c9dc5`, `0xe40c292c` and `0xbf9cf968`.
- AC-4: Given a vocabulary module of 9 entries and another of 10, when lessons are built, then the sizes are 5 and 4, and 5 and 5, and an explicit `lessons:` list overrides the default split.
- AC-5: Given any vocabulary entry, when the bank is built, then it has at least 2 variants of each of kanji to meaning, romaji to meaning, and English or French to romaji, each with 4 option item references, a precomputed option order and an answer index.
- AC-6: Given a vocabulary entry, when distractors are chosen, then they are drawn from the same category (falling back to other categories when fewer than 3 exist), exclude the answer and homonyms, and are the top 3 ranked by the FNV-1a hash of `itemId:variant:candidateId`, so a rebuild picks the same ones.
- AC-7: Given the dojo-kun module, when the bank is built, then it holds one ordering question over the 7 lines and one cloze question per line, and each lesson carries a precomputed list of question IDs as its practice sequence.
- AC-8: Given a synthetic Blue belt added only as files under `spec/fixtures/content/`, when the package is rebuilt, then Blue appears after Orange with its modules and lessons, and the diff of the change shows content paths only.
- AC-9: Given the package, when its size is measured, then the build fails above 5 MB, and given content that fails `check`, then no package is written.
- AC-10: Given `content/srs.yaml`, when the build runs, then the `srs` block carries `algorithm: fsrs-6`, `requestRetention: 0.9`, `maximumInterval: 365`, `enableFuzz: false` and 21 weights, and the package carries the retired-ID map from the ledger.

## Tasks / Subtasks
- [ ] Implement normalisation to the package shape, the canonical JSON writer and the `contentVersion` hash (AC: 1, 2)
- [ ] Implement FNV-1a 32-bit with the three known test values and a UTF-8 case (AC: 3)
- [ ] Implement lesson splitting with the override (AC: 4)
- [ ] Implement the vocabulary exercise bank, deterministic distractors and option order (AC: 5, 6)
- [ ] Implement the dojo-kun ordering and cloze questions and per-lesson practice sequences (AC: 7)
- [ ] Add the synthetic Blue belt fixture and the content-only-diff test (AC: 8)
- [ ] Add the size gate, the refuse-on-check-failure behaviour, `content/srs.yaml` and the retired map (AC: 9, 10)

## Dev Notes
- Traces: FR-010, FR-012, FR-013, FR-070, FR-073, NFR-002, SM-5.
- Depends on stories 1.2 and 1.3. This is the single implementation of everything precomputable; the apps only select and grade. No runtime randomness anywhere.
- Question shape: `{ id, type, item, options: [itemIds], answer: index }`. Options are item references; the apps render the field and language, which keeps the bank neutral for the UI-language decision (OPEN-05).
- Lesson split: `ceil(n / 8)` lessons with sizes as even as possible. Kata and exam pools are added in stories 6.2 and 7.1, but `schemaVersion` 1 already reserves the `kata` and `exam` keys (empty or disabled is valid), so R1b needs no package migration.
- FSRS-6 default weights are not in this repository yet: copy the 21 documented defaults of the pinned FSRS-6 reference into `content/srs.yaml` with a comment naming the source and version. Story 2.3 checks that the web scheduler matches them.
- Package schema changes need `schemaVersion` handling: an app refuses a newer `schemaVersion` and keeps its bundled package.
- Keep the package small: precomputed bank for about 150 entries stays far below 5 MB.

### References
- [Source: docs/prd.md#FR-070]
- [Source: docs/prd.md#FR-012]
- [Source: docs/prd.md#NFR-002]
- [Source: docs/architecture.md#5.3 The build]
- [Source: docs/architecture.md#6.3 Selection hash]
- [Source: docs/architecture.md#5.5 Adding a new belt]
- [Source: docs/adr/0004-content-format-and-pipeline.md]
- [Source: docs/adr/0005-srs-algorithm.md]
- [Source: openspec/changes/white-belt-release-1/design.md#Decisions]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
