# Story 7.3: iOS: exam, graduation and the orange "content coming" state
Status: ready-for-dev

## Story
As a student, I want the same exam, graduation and orange state on iOS as on the web, so that my belt progress works the same on either device.

## Acceptance Criteria
- AC-1: Given the progress fixture `exam/one-module-incomplete` and the exam enabled, when the student opens the exam, then it is unavailable and the incomplete modules are listed, and given `exam/all-modules-complete`, then it is available.
- AC-2: Given every vector in `spec/vectors/exam/`, when the `KeikoCore` tests run, then scoring, attempt selection and graduation decisions match the vectors.
- AC-3: Given a passing result, when it is recorded, then the current belt becomes Orange, graduation is stored in the progress file and a graduation screen is shown; and given a failing result, then the belt does not change and each section's score is shown against its minimum.
- AC-4: Given a failed exam, when the student tries to retake without reviewing the missed items, then the retake is not offered, and given the review pass is done, then the retake uses a different question set.
- AC-5: Given a graduated student, when the app is relaunched, then the current belt is still Orange, and when the Orange belt is opened, then a "no content yet" screen is shown with no exam offered and White review available.
- AC-6: Given the exam screens, when VoiceOver and the largest Dynamic Type size are used, then every question and option is announced and none is truncated, cloze text options are readable, and ordering questions work by tap-to-place.
- AC-7: Given the network off from first launch, when the student completes the exam and graduates, then no connectivity error appears.
- AC-8: Given an exam answer, when it is recorded, then no item's `fsrs` state changes because of it.

## Tasks / Subtasks
- [ ] Implement `ExamEngine` in `KeikoCore` and the XCTest runner for `spec/vectors/exam/` (AC: 1, 2, 3, 4, 8)
- [ ] Build the SwiftUI exam, result, missed-items review and graduation screens (AC: 1, 3, 4, 6)
- [ ] Persist `exam` and `graduated` in the progress file and keep graduation across relaunch (AC: 3, 5)
- [ ] Build the Orange "content coming" screen and keep White review available (AC: 5)
- [ ] Add accessibility identifiers, VoiceOver labels and the Dynamic Type check (AC: 6)
- [ ] Add an offline run of the exam flow (AC: 7)

## Dev Notes
- Traces: FR-040, FR-042, FR-043, FR-044, FR-046, FR-047, FR-060, NFR-040.
- Depends on stories 3.3, 3.4, 6.3 and 7.1 (vectors). Behaviour mirrors story 7.2, including its assumption that a missed ordering question adds all its steps' items to `needsMissedReview`; the fixtures `exam/all-modules-complete` and `exam/one-module-incomplete` are created by story 7.2.
- Use the compiled `exam` fixture package from `spec/fixtures/packages/exam/` with `exam.enabled: true`; real content is enabled in story 8.1.
- iOS content is bundled, so the exam works offline from first launch.

### References
- [Source: docs/prd.md#FR-042]
- [Source: docs/prd.md#FR-046]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#8. Exam construction]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/adr/0007-parity-conformance-suite.md]
- [Source: openspec/changes/white-belt-release-1/specs/belt-exam/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
