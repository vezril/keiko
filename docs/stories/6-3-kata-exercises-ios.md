# Story 6.3: Kata exercises on iOS
Status: ready-for-dev

## Story
As a student, I want the same kata lessons and exercises on iOS, so that I can memorize a kata on my phone.

## Acceptance Criteria
- AC-1: Given a kata lesson on iOS, when it starts, then each step is presented before any exercise asks about it.
- AC-2: Given a "what is move N" question, when the student chooses step N, then it is marked correct, and any other step is marked wrong with step N shown.
- AC-3: Given an ordering question of k shuffled steps, when the student arranges them by tap-to-place and the order equals the stored order, then it scores 1 and is marked correct, and otherwise it scores 0 and is marked wrong with the correct order shown.
- AC-4: Given the kata selection vectors, when the `KeikoCore` tests run, then they pass.
- AC-5: Given a finished kata lesson, when the review pool is read, then the kata steps are in it with due dates and appear in review through their "what is move N" variants, and given an ordering question answered in a lesson, then no step's `fsrs` state changes and no ordering question is drawn in review.
- AC-6: Given the kata exercises, when VoiceOver and the largest Dynamic Type size are used, then every question and option is announced and none is truncated.

## Tasks / Subtasks
- [ ] Add kata step presentation and the kata exercise types to the lesson runner and screens, reusing the tap-to-place component (AC: 1, 2, 3)
- [ ] Add the kata selection vector consumer (AC: 4)
- [ ] Add kata steps to the review pool through their move N variants only and test that orderings never change a schedule (AC: 5)
- [ ] Add accessibility identifiers, VoiceOver labels and a Dynamic Type check (AC: 6)

## Dev Notes
- Traces: FR-011, FR-020, FR-021, FR-030, NFR-010, NFR-040.
- Depends on stories 3.2, 3.3, 3.4 and 6.2 (the kata bank, the `kata` fixture tree and the vectors). Behaviour mirrors story 6.2; the package already carries the precomputed questions, so the work is rendering, grading and persistence.
- Use the compiled `kata` fixture package from `spec/fixtures/packages/kata/`; real kata content (story 6.1) is not required.
- Ordering questions never grade SRS (`gradedItem` is null); the review queue from story 3.3 already draws only graded questions.
- Keep the iOS scenario run in story 8.1 focused on key journeys.

### References
- [Source: docs/prd.md#FR-020]
- [Source: docs/prd.md#FR-021]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]
- [Source: openspec/changes/white-belt-release-1/specs/kata-practice/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
