# Story 3.2: iOS: lessons with vocabulary and dojo-kun exercises
Status: ready-for-dev

## Story
As a student, I want the same short lessons on iOS as on the web, so that I can learn the vocabulary and the dojo-kun on my phone.

## Acceptance Criteria
- AC-1: Given a vocabulary module of 9 entries, when lesson 1 starts, then every new item is presented with kanji, romaji, English and French (and hiragana and notes when present) before any question about it is asked.
- AC-2: Given a vocabulary lesson, when its practice runs, then at least 3 distinct exercise types appear and each is answered by selection with no keyboard.
- AC-3: Given any answer, when it is submitted, then feedback shows within 100 ms at the 95th percentile, states the result with text or an icon as well as colour, and for a wrong answer shows the correct answer and the item's full entry before the student continues.
- AC-4: Given a wrong answer, when the practice sequence continues, then the question is asked again once before the recap, and the recap shows the score.
- AC-5: Given the dojo-kun module, when the ordering exercise runs, then the student arranges the seven lines by tap-to-place, order 1 to 7 is correct and any other order is wrong with the correct order shown, and the cloze exercise completes a line with a missing phrase.
- AC-6: Given a lesson at question 4 of 10, when the app is killed and relaunched, then the student can resume at question 4, and given the content version changed, then the saved position is discarded and completed progress remains.
- AC-7: Given a lesson reaching its recap, when it finishes, then its items are marked learned with the local date, the module completes only when every lesson in it is finished, and the next module unlocks.
- AC-8: Given Japanese terms on screen, when VoiceOver reads them, then they carry an accessibility language of Japanese so they are not read as English, and given the largest accessibility Dynamic Type size, then no question or answer option is truncated.
- AC-9: Given the same fixture package as the web, when lesson 1 runs, then it asks the same question IDs in the same order as the web lesson.

## Tasks / Subtasks
- [ ] Implement `LessonRunner` in `KeikoCore`: present phase, precomputed practice sequence, grading, requeue of wrong answers, recap, snapshot (AC: 1, 2, 4, 6, 9)
- [ ] Build the SwiftUI lesson screens and feedback with text or icon (AC: 1, 2, 3, 4)
- [ ] Build the tap-to-place ordering and the cloze exercises (AC: 5)
- [ ] Persist the lesson snapshot after each answer, resume, discard on version change, mark items learned on finish (AC: 6, 7)
- [ ] Set accessibility language and support Dynamic Type; extend the shared identifiers (AC: 8)
- [ ] Add XCTest cases for the runner and a test that compares the question order with the web fixture expectation (AC: 9)

## Dev Notes
- Traces: FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, NFR-004, NFR-010, NFR-012, NFR-040.
- Depends on story 3.1. Behaviour mirrors story 2.2 exactly, including the decision that an item is `learned` when its lesson finishes; read story 2.2's Dev Notes.
- Practice sequences are precomputed question IDs in the package, so question order matches web by construction. Only grading and wrong-answer requeue run on device.
- Ordering is tap-to-place for VoiceOver operability; no drag and drop.
- Keep `LessonRunner` free of SwiftUI imports.
- The XCUITest scenario runner arrives in story 4.3; this story needs XCTest unit coverage and manual VoiceOver checks recorded in the Dev Agent Record.

### References
- [Source: docs/prd.md#FR-011]
- [Source: docs/prd.md#FR-013]
- [Source: docs/prd.md#NFR-010]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]
- [Source: openspec/changes/white-belt-release-1/specs/lessons/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
