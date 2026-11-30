# Story 2.2: Web: lessons with vocabulary and dojo-kun exercises
Status: ready-for-dev

## Story
As a student, I want short lessons that show me new terms and then practise them with immediate feedback, so that I can learn the vocabulary and the dojo-kun in small steps.

## Acceptance Criteria
- AC-1: Given a vocabulary module of 9 entries (lessons of 5 and 4), when lesson 1 starts, then every new item is presented with kanji, romaji, English and French (and hiragana and notes when present) before any question about it is asked.
- AC-2: Given a vocabulary lesson, when its practice runs, then at least 3 distinct exercise types appear (kanji to meaning, romaji to meaning, English or French to romaji) and every question is answered by selection with no keyboard input.
- AC-3: Given any answer, when it is submitted, then feedback shows within 100 ms at the 95th percentile, states the result with text or an icon as well as colour, and for a wrong answer shows the correct answer and the item's full entry before the student continues.
- AC-4: Given a wrong answer in a lesson, when the practice sequence continues, then that question is asked again once before the recap, and the recap shows the score.
- AC-5: Given the dojo-kun module, when the ordering exercise runs, then the student arranges the seven lines by tap-to-place (select to append, remove to undo), the order 1 to 7 is marked correct and any other order is marked wrong with the correct order shown, and the cloze exercise completes a line with a missing phrase.
- AC-6: Given a lesson at question 4 of 10, when the app is closed and reopened, then the student can resume at question 4; and given the content version changed in between, then the saved position is discarded and completed progress remains.
- AC-7: Given a lesson reaching its recap, when it finishes, then each of its items is marked learned with the local date, the module counts as complete only when every lesson in it is finished, and the next module unlocks; and given a forced close mid-lesson, then answers up to the last completed one are kept.
- AC-8: Given Japanese terms on screen, when they render, then kanji is tagged as Japanese and romaji as Latin-script Japanese so a screen reader does not read them as English.
- AC-9: Given the lesson screens, when the automated accessibility audit and the keyboard-only test run, then there are no WCAG 2.2 AA violations of serious or critical impact, every exercise is completable by keyboard, and reduced motion is respected.

## Tasks / Subtasks
- [ ] Implement `LessonRunner` in the pure core: present phase, practice sequence from the package, grading, wrong-answer requeue, recap, snapshot (AC: 1, 2, 4, 6)
- [ ] Build the lesson screens: presentation, multiple-choice exercises, feedback with text or icon, recap (AC: 1, 2, 3, 4)
- [ ] Build the tap-to-place ordering and the cloze exercises for the dojo-kun (AC: 5)
- [ ] Write `inProgress.lesson` after every completed answer, resume it, and discard it on `contentVersion` change (AC: 6, 7)
- [ ] On lesson completion mark items learned and update module completion and unlock (AC: 7)
- [ ] Add language tags and extend `spec/test-ids.json` for the lesson screens (AC: 8)
- [ ] Add the accessibility audit, keyboard-only and reduced-motion tests, and a feedback timing test (AC: 3, 9)

## Dev Notes
- Traces: FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, NFR-004, NFR-010, NFR-011, NFR-012, NFR-013.
- Depends on story 2.1 (store, catalog, progress document). Practice sequences are precomputed question IDs in the package (story 1.4); the runtime only grades and requeues wrong answers.
- Decision to confirm: an item becomes `learned` (and joins the review pool) when its lesson is finished, per FR-030 AC1 and FR-016. Mid-lesson answers live in the `inProgress.lesson` snapshot, which satisfies NFR-050. Review scheduling state is created lazily in story 2.3, so this story sets only `learned`.
- Ordering uses tap-to-place, not drag and drop (WCAG 2.2 expects a non-drag alternative).
- Options are item references; render the field and language chosen by the question type. Show English and French of the item in feedback.
- Accessibility audit: an axe-based check inside Playwright; fix at source, do not suppress rules.
- Kata items are out of scope here (story 6.2); the runner should treat the presentation of an item generically so it can render kata steps later.

### References
- [Source: docs/prd.md#FR-011]
- [Source: docs/prd.md#FR-013]
- [Source: docs/prd.md#FR-015]
- [Source: docs/prd.md#NFR-010]
- [Source: docs/architecture.md#5.3 The build]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0002-web-stack.md]
- [Source: openspec/changes/white-belt-release-1/specs/lessons/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
