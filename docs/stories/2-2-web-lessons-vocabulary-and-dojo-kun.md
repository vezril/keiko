# Story 2.2: Web: lessons with vocabulary and dojo-kun exercises
Status: ready-for-dev

## Story
As a student, I want short lessons that show me new terms and then practise them with immediate feedback, so that I can learn the vocabulary and the dojo-kun in small steps.

## Acceptance Criteria
- AC-1: Given module 1 of the `base` fixture package (9 entries, lessons of 5 and 4), when lesson 1 starts, then every new item is presented with kanji, romaji, English and French (and hiragana and notes when present) before any question about it is asked.
- AC-2: Given a vocabulary lesson, when its practice runs, then at least 3 distinct exercise types appear (kanji to meaning, romaji to meaning, English or French to romaji) and every question is answered by selection with no keyboard input.
- AC-3: Given any answer, when it is submitted, then feedback shows within 100 ms at the 95th percentile, states the result with text or an icon as well as colour, and for a wrong answer shows the correct answer and the item's full entry before the student continues.
- AC-4: Given a wrong answer in a lesson, when the practice sequence continues, then that question is asked again once before the recap, and the recap shows the score.
- AC-5: Given the `base` dojo-kun module, when its lesson practice runs, then each cloze question shows the line's English meaning as the prompt and the romaji line with one blank, offers 4 literal text options, and shows the full line on a wrong answer, and the ordering question is arranged by tap-to-place (select to append, remove to undo), scores all or nothing, marks order 1 to 7 correct and any other order wrong with the correct order shown.
- AC-6: Given the progress fixture `base/resume-lesson` (lesson 1 of module 1 at question 4 of 10), when the app is opened, then the student can resume at question 4; and given the content version changed in between, then the saved position is discarded and completed progress remains.
- AC-7: Given a lesson reaching its recap, when it finishes, then each of its items is marked learned with the local date, the module counts as complete only when every lesson in it is finished, and the next module unlocks; given a lesson left before its recap, then none of its items is learned however many answers were right; and given a forced close mid-lesson, then answers up to the last completed one are kept.
- AC-8: Given Japanese terms on screen, when they render, then kanji is tagged as Japanese and romaji as Latin-script Japanese so a screen reader does not read them as English.

## Tasks / Subtasks
- [ ] Implement `LessonRunner` in the pure core: present phase, practice sequence from the package, grading, wrong-answer requeue, recap, snapshot (AC: 1, 2, 4, 6)
- [ ] Build the lesson screens: presentation, multiple-choice exercises, feedback with text or icon, recap, and a feedback timing test (AC: 1, 2, 3, 4)
- [ ] Build the tap-to-place ordering and the cloze exercises for the dojo-kun (AC: 5)
- [ ] Write `inProgress.lesson` after every completed answer, resume it, discard it on `contentVersion` change, and create the fixture `base/resume-lesson` (AC: 6, 7)
- [ ] On lesson finish mark items learned and update module completion and unlock; a left lesson learns nothing (AC: 7)
- [ ] Add language tags and extend `spec/test-ids.json` for the lesson screens (AC: 8)

## Dev Notes
- Traces: FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, NFR-004, NFR-011, NFR-012.
- Depends on stories 2.1 (store, catalog, progress document) and 1.5 (bank and practice sequences). Practice sequences are precomputed question IDs in the package; the runtime only grades and requeues wrong answers. In `base`, lesson 1 of module 1 has 10 practice questions (story 1.5 AC-6), which is the "question 4 of 10" fixture.
- Rule (architecture 6.4): an item becomes `learned` when the lesson that contains it finishes, not when first shown and not per answer. How the lesson was answered does not matter. A lesson left part way, or discarded after a content update, learns nothing; mid-lesson answers live in the `inProgress.lesson` snapshot, which satisfies NFR-050. The initial SRS state is `schedule(none, Good, learnedDate)`, which depends only on the learned date, so this story sets only `learned` and story 2.3 derives the schedule from it.
- Ordering questions in lessons grade nothing in SRS (`gradedItem` is null). Ordering uses tap-to-place, not drag and drop (WCAG 2.2 expects a non-drag alternative).
- Question shapes: item-based questions have `optionKind: item` (render the field and language chosen by the question type; show English and French of the item in feedback); cloze questions have `optionKind: text` (literal romaji options) and a `blank` token index (architecture 5.6).
- Make every exercise operable by keyboard and screen reader and honour reduced motion while building them. The automated accessibility audit, keyboard-only and reduced-motion tests across all exercise types are story 4.3, so this story carries no audit task.
- Kata items are out of scope here (story 6.2); the runner should treat the presentation of an item generically so it can render kata steps later.

### References
- [Source: docs/prd.md#FR-011]
- [Source: docs/prd.md#FR-013]
- [Source: docs/prd.md#FR-015]
- [Source: docs/prd.md#NFR-010]
- [Source: docs/architecture.md#5.3 The build]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0002-web-stack.md]
- [Source: openspec/changes/white-belt-release-1/specs/lessons/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
