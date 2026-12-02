# Story 7.4: iOS: exam, missed-item review pass, graduation and the orange "content coming" state
Status: ready-for-dev

## Story
As a student, I want the same exam, graduation and orange state on iOS as on the web, so that my belt progress works the same on either device.

## Acceptance Criteria
- AC-1: Given the progress fixture `exam/one-module-incomplete` and the exam enabled, when the student opens the exam, then it is unavailable and the incomplete modules are listed, and given `exam/all-modules-complete`, then it is available.
- AC-2: Given every vector in `spec/vectors/exam/`, when the `KeikoCore` tests run, then scoring, attempt selection, graduation decisions and the `needsMissedReview` derivation match the vectors.
- AC-3: Given a passing result, when it is recorded, then the current belt becomes Orange, graduation is stored in the progress file and a graduation screen is shown; given a failing result, then the belt does not change, each section's score is shown against its minimum and `needsMissedReview` is stored; and given any exam answer, then no item's `fsrs` state changes because of it.
- AC-4: Given a failed exam with a non-empty `needsMissedReview` list, when the student tries to retake, then the missed-item review pass is offered instead, and it asks one graded question per listed item scheduled as normal SRS review, re-asks a wrong answer once without scheduling the re-ask, and removes each item from the list when its first answer is saved.
- AC-5: Given a review pass of 12 items killed after 5 answers, when the app is relaunched, then the pass resumes with the 7 remaining items and the retake is still locked; and given every item answered once, then the retake is offered and uses a different question set.
- AC-6: Given a graduated student, when the app is relaunched, then the current belt is still Orange, and when the Orange belt is opened, then a "no content yet" screen is shown with no exam offered and White review available.
- AC-7: Given the exam and review pass screens, when VoiceOver and the largest Dynamic Type size are used, then every question and option is announced and none is truncated, cloze text options are readable, and ordering questions work by tap-to-place.
- AC-8: Given the network off from first launch, when the student completes the exam and graduates, then no connectivity error appears.

## Tasks / Subtasks
- [ ] Implement `ExamEngine` in `KeikoCore`, including the `needsMissedReview` derivation, and the XCTest runner for `spec/vectors/exam/` (AC: 1, 2, 3)
- [ ] Build the SwiftUI exam, result and graduation screens (AC: 1, 3, 7)
- [ ] Build the missed-item review pass on `ReviewQueue` and `Scheduler`, persisted per answer, with the forced-kill resume test (AC: 4, 5, 7)
- [ ] Persist `exam` and `graduated` in the progress file and keep graduation across relaunch (AC: 3, 6)
- [ ] Build the Orange "content coming" screen and keep White review available (AC: 6)
- [ ] Add accessibility identifiers, VoiceOver labels and the Dynamic Type check (AC: 7)
- [ ] Add an offline run of the exam flow (AC: 8)

## Dev Notes
- Traces: FR-040, FR-042, FR-043, FR-044, FR-046, FR-047, FR-060, NFR-040.
- Depends on stories 3.3, 3.4, 6.3, 7.2 (vectors) and 7.3. Behaviour mirrors story 7.3, including the missed-item review pass of architecture section 8.1; the fixtures `exam/all-modules-complete` and `exam/one-module-incomplete` are created by story 7.3.
- `needsMissedReview` (architecture section 8.1): a missed item-based question adds its graded item; a missed ordering question adds every item it covers (all steps of a kata window, or all seven dojo-kun lines); the list is deduplicated in question order and replaces any earlier list. The pass is graded as normal SRS review, ignores due dates and the session cap, and is complete when every item has been answered once.
- Use the compiled `exam` fixture package from `spec/fixtures/packages/exam/` with `exam.enabled: true`; real content is enabled in story 8.1.
- iOS content is bundled, so the exam works offline from first launch.

### References
- [Source: docs/prd.md#FR-042]
- [Source: docs/prd.md#FR-046]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#8. Exam construction]
- [Source: docs/architecture.md#8.1 needsMissedReview and the missed-item review pass]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/adr/0007-parity-conformance-suite.md]
- [Source: openspec/changes/white-belt-release-1/specs/belt-exam/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
