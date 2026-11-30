# Story 7.2: Web: exam, graduation and the orange "content coming" state
Status: ready-for-dev

## Story
As a student, I want to sit the white belt exam when I have finished every module and graduate to orange when I pass, so that my progress is recognized in the app.

## Acceptance Criteria
- AC-1: Given the progress fixture `exam/one-module-incomplete` and the exam enabled, when the student opens the exam, then it is unavailable and the incomplete modules are listed, and given `exam/all-modules-complete`, then the exam is available.
- AC-2: Given the exam, when it runs, then it shows the sections in order with the questions of the selected attempt, cloze questions show their literal text options, ordering questions use tap-to-place and score all or nothing, and every question traces to a White belt item.
- AC-3: Given a passing result (overall mark and every section minimum), when it is recorded, then the current belt becomes Orange, the graduation is stored in progress and a graduation screen is shown.
- AC-4: Given a failing result, when it is recorded, then the belt does not change, and the result shows each section's score against its minimum.
- AC-5: Given a failed exam, when the student tries to retake without having reviewed the missed items, then the retake is not offered, and given the review pass is done, then the retake starts with a different question set (attempt number incremented).
- AC-6: Given a graduated student, when the app restarts, then the current belt is still Orange, and only an explicit reset reverses it.
- AC-7: Given a graduated student, when the Orange belt is opened, then a "no content yet" screen is shown, no exam is offered, and White review is still available and includes White items.
- AC-8: Given the exam vectors, when the web suite runs, then scoring, selection and graduation match them.
- AC-9: Given the network disabled after first load, when the student completes the exam and graduates, then no connectivity error appears.
- AC-10: Given an exam answer, when it is recorded, then no item's `fsrs` state changes because of it.

## Tasks / Subtasks
- [ ] Implement `ExamEngine` in the core: eligibility, per-type attempt selection, scoring against content rules, graduation decision, retake rule with `needsMissedReview` (AC: 1, 3, 4, 5, 10)
- [ ] Build the exam screens, result screen, missed-items review pass and graduation screen (AC: 2, 3, 4, 5)
- [ ] Store `exam` and `graduated` in the progress document and survive restart, and create the fixtures `exam/all-modules-complete` and `exam/one-module-incomplete` (AC: 1, 3, 6)
- [ ] Build the Orange "content coming" screen and keep White review available (AC: 7)
- [ ] Add the exam vector consumer and an offline test of the exam flow (AC: 8, 9)
- [ ] Extend `spec/test-ids.json` for the new screens (AC: 1, 2)

## Dev Notes
- Traces: FR-040, FR-042, FR-043, FR-044, FR-046, FR-047, FR-060.
- Depends on stories 2.5, 6.2 and 7.1. Use the synthetic `exam` fixture tree (exam enabled); real content is enabled in story 8.1.
- The progress document already reserves `exam` and `graduated` (architecture 6.4), so there is no progress migration.
- Exam questions follow architecture section 5.6: item-based questions use `optionKind: item`, cloze uses `optionKind: text`, ordering has `steps` and `answer` and no `item`. Ordering scores all or nothing and exam answers never touch SRS.
- Assumption to confirm with the architect: `needsMissedReview` holds item IDs, but an ordering question has no graded item. This story adds all the steps' items of a missed ordering question (the kata window's steps, or the seven dojo-kun lines) to `needsMissedReview`, and the missed-items review pass asks their move N or cloze questions.
- FR-032 note: in release 1 earlier-belt review is exercised through White items after graduation, because Orange has no modules.
- Retake rule values come from content (`requireMissedReview`, `cooldownHours`); do not hard-code them. The proposed default has no clock cooldown, to avoid time-zone differences between platforms.
- Graduation is never reversed by content updates (story 2.5). Confirmations use the test ID `dialog.confirm`.

### References
- [Source: docs/prd.md#FR-040]
- [Source: docs/prd.md#FR-042]
- [Source: docs/prd.md#FR-046]
- [Source: docs/architecture.md#8. Exam construction]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/adr/0008-exam-construction.md]
- [Source: openspec/changes/white-belt-release-1/specs/belt-exam/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
