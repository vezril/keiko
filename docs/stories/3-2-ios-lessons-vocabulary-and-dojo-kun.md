# Story 3.2: iOS: lessons with vocabulary and dojo-kun exercises
Status: ready-for-dev

## Story
As a student, I want the same short lessons on iOS as on the web, so that I can learn the vocabulary and the dojo-kun on my phone.

## Acceptance Criteria
- AC-1: Given module 1 of the `base` fixture package (9 entries), when lesson 1 starts, then every new item is presented with kanji, romaji, English and French (and hiragana and notes when present) before any question about it is asked.
- AC-2: Given a vocabulary lesson, when its practice runs, then at least 3 distinct exercise types appear and each is answered by selection with no keyboard.
- AC-3: Given any answer, when it is submitted, then feedback shows within 100 ms at the 95th percentile, states the result with text or an icon as well as colour, and for a wrong answer shows the correct answer and the item's full entry before the student continues.
- AC-4: Given a wrong answer, when the practice sequence continues, then the question is asked again once before the recap, and the recap shows the score.
- AC-5: Given the `base` dojo-kun module, when its lesson practice runs, then each cloze question shows the line's English meaning as the prompt and the romaji line with one blank, offers 4 literal text options and shows the full line on a wrong answer, and the ordering question is arranged by tap-to-place, scores all or nothing, marks order 1 to 7 correct and any other order wrong with the correct order shown.
- AC-6: Given the progress fixture `base/resume-lesson` (lesson 1 of module 1 at question 4 of 10), when the app is killed and relaunched, then the student can resume at question 4, and given the content version changed, then the saved position is discarded and completed progress remains.
- AC-7: Given a lesson reaching its recap, when it finishes, then its items are marked learned with the local date, the module completes only when every lesson in it is finished, and the next module unlocks; and given a lesson left before its recap, then none of its items is learned.
- AC-8: Given Japanese terms on screen, when VoiceOver reads them, then they carry an accessibility language of Japanese so they are not read as English.
- AC-9: Given the same `base` package as the web, when lesson 1 runs, then it asks the same question IDs in the same order as the web lesson.

## Tasks / Subtasks
- [ ] Implement `LessonRunner` in `KeikoCore`: present phase, precomputed practice sequence, grading, requeue of wrong answers, recap, snapshot (AC: 1, 2, 4, 6, 9)
- [ ] Build the SwiftUI lesson screens and feedback with text or icon (AC: 1, 2, 3, 4)
- [ ] Build the tap-to-place ordering and the cloze exercises (AC: 5)
- [ ] Persist the lesson snapshot after each answer, resume, discard on version change, mark items learned only when the lesson finishes (AC: 6, 7)
- [ ] Set the accessibility language on Japanese text and extend the shared identifiers (AC: 8)
- [ ] Add XCTest cases for the runner and a test that compares the question order with the web fixture expectation (AC: 9)

## Dev Notes
- Traces: FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, NFR-004, NFR-010, NFR-012, NFR-040.
- Depends on stories 3.1 and 1.5 (bank and practice sequences). Behaviour mirrors story 2.2 exactly, including the rule that an item is `learned` when its lesson finishes (a lesson left part way learns nothing) and that ordering questions grade nothing in SRS; read story 2.2's Dev Notes and architecture 5.6 for the cloze and ordering shapes.
- The `base/resume-lesson` fixture is created by story 2.2; both platforms use the same file.
- Practice sequences are precomputed question IDs in the package, so question order matches web by construction. Only grading and wrong-answer requeue run on device.
- Ordering is tap-to-place for VoiceOver operability; no drag and drop.
- Keep `LessonRunner` free of SwiftUI imports.
- The XCUITest scenario runner arrives in story 4.4, which also checks the largest Dynamic Type size on the lesson and review journeys; this story needs XCTest unit coverage and manual VoiceOver checks recorded in the Dev Agent Record.

### References
- [Source: docs/prd.md#FR-011]
- [Source: docs/prd.md#FR-013]
- [Source: docs/prd.md#NFR-010]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]
- [Source: openspec/changes/white-belt-release-1/specs/lessons/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
