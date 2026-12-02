# Story 7.3: Web: exam, missed-item review pass, graduation and the orange "content coming" state
Status: ready-for-dev

## Story
As a student, I want to sit the white belt exam when I have finished every module and graduate to orange when I pass, so that my progress is recognized in the app.

## Acceptance Criteria
- AC-1: Given the progress fixture `exam/one-module-incomplete` and the exam enabled, when the student opens the exam, then it is unavailable and the incomplete modules are listed, and given `exam/all-modules-complete`, then the exam is available.
- AC-2: Given the exam, when it runs, then it shows the sections in order with the questions of the selected attempt, cloze questions show their literal text options, ordering questions use tap-to-place and score all or nothing, every question traces to a White belt item, and no exam answer changes any item's `fsrs` state.
- AC-3: Given a passing result (overall mark and every section minimum), when it is recorded, then the current belt becomes Orange, the graduation is stored in progress and a graduation screen is shown.
- AC-4: Given a failing result, when it is recorded, then the belt does not change, the result shows each section's score against its minimum, `needsMissedReview` is stored as derived by story 7.2, and the exam offers the missed-item review pass instead of a retake.
- AC-5: Given a non-empty `needsMissedReview` list, when the student takes the review pass, then it asks one graded question per listed item by the normal review-variant rule, ignoring due dates and the session cap, schedules the first answer as normal SRS review (wrong = Again, right = Good), re-asks a wrong answer once later in the pass without scheduling the re-ask, and removes each item from the list when its first answer is saved.
- AC-6: Given a review pass of 12 items killed after 5 answers (`relaunch kill`), when the app reopens, then the pass resumes with the 7 remaining items and the retake is still locked; and given every item answered once, then the list is empty and the retake starts with a different question set (`attempts` incremented, next k in the selection hash), even if a final re-ask was not reached.
- AC-7: Given a graduated student, when the app restarts, then the current belt is still Orange and only an explicit reset reverses it, and when the Orange belt is opened, then a "no content yet" screen is shown, no exam is offered, and White review is still available and includes White items.
- AC-8: Given the network disabled after first load, when the student completes the exam and graduates, then no connectivity error appears.

## Tasks / Subtasks
- [ ] Wire the story 7.2 core into the web app: eligibility, attempt flow, recording results, `needsMissedReview` storage and the retake rule from content (AC: 1, 2, 3, 4)
- [ ] Build the exam screens, result screen and graduation screen (AC: 2, 3, 4)
- [ ] Build the missed-item review pass on `ReviewQueue` and `Scheduler`, persisted per answer, with the forced-kill resume test (AC: 5, 6)
- [ ] Store `exam` and `graduated` in the progress document and survive restart, and create the fixtures `exam/all-modules-complete` and `exam/one-module-incomplete` (AC: 1, 3, 7)
- [ ] Build the Orange "content coming" screen and keep White review available (AC: 7)
- [ ] Add an offline test of the exam flow (AC: 8)
- [ ] Extend `spec/test-ids.json` for the new screens (AC: 1, 2, 5)

## Dev Notes
- Traces: FR-040, FR-042, FR-043, FR-044, FR-046, FR-047, FR-060.
- Depends on stories 2.5, 6.2 and 7.2 (and through it 7.1). Use the synthetic `exam` fixture tree (exam enabled); real content is enabled in story 8.1. The exam vectors and their web consumer are story 7.2.
- The progress document already reserves `exam` and `graduated` (architecture 6.4), so there is no progress migration.
- Exam questions follow architecture section 5.6: item-based questions use `optionKind: item`, cloze uses `optionKind: text`, ordering has `steps` and `answer` and no `item`. Ordering scores all or nothing and exam answers never touch SRS.
- Missed-item review pass (architecture section 8.1): the pass is a review session whose queue is exactly `needsMissedReview`. Kata steps get their move N question, dojo-kun lines their cloze question, vocabulary its three types. Interval equality for not-yet-due items follows architecture section 7.3. The pass is complete when the list is empty; the retake unlocks then.
- FR-032 note: in release 1 earlier-belt review is exercised through White items after graduation, because Orange has no modules.
- Retake rule values come from content (`requireMissedReview`, `cooldownHours`); do not hard-code them. The proposed default has no clock cooldown, to avoid time-zone differences between platforms.
- Graduation is never reversed by content updates (story 2.5). Confirmations use the test ID `dialog.confirm`.

### References
- [Source: docs/prd.md#FR-040]
- [Source: docs/prd.md#FR-042]
- [Source: docs/prd.md#FR-046]
- [Source: docs/architecture.md#8. Exam construction]
- [Source: docs/architecture.md#8.1 needsMissedReview and the missed-item review pass]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/adr/0008-exam-construction.md]
- [Source: openspec/changes/white-belt-release-1/specs/belt-exam/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
