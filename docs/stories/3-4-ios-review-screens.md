# Story 3.4: iOS: review screens
Status: ready-for-dev

## Story
As a student, I want the same review home, sessions, filter and weak list on iOS as on the web, so that I can review on my phone and see what I keep missing.

## Acceptance Criteria
- AC-1: Given the progress fixture `base/twelve-due`, when the review tab opens, then it shows 12, and given no items due, then a practise-anyway action is offered.
- AC-2: Given a review session, when the student answers, then each question reuses the lesson exercise views with the same feedback rules, no ordering question appears, and the session ends with a score summary.
- AC-3: Given `two-belt/graduated-three-orange`, when the student sets the belt filter to White, then only White items are asked, and given no filter, then items from both belts can be asked.
- AC-4: Given the settings screen, when the student sets the session size to 10, then the next session asks at most 10 items and the value is stored in `settings.sessionSize`.
- AC-5: Given the progress fixture `base/weak-items`, when the weak list is opened, then the item missed 3 times is above the item missed 0 times.
- AC-6: Given the progress fixture `base/review-in-progress`, when the app is relaunched, then the session resumes at the next unanswered question, and given the content version changed, then the saved session is discarded and answered items stay saved.
- AC-7: Given the review screens, when VoiceOver is used, then every question and option is announced and the due count, filter and weak list are reachable, and the shared test identifiers are present.

## Tasks / Subtasks
- [ ] Build the SwiftUI review home with the due count, practise-anyway action and belt filter (AC: 1, 3)
- [ ] Build the session screens on the lesson exercise views and the `ReviewQueue` from story 3.3 (AC: 2)
- [ ] Build the session-size setting and the weak-items list (AC: 4, 5)
- [ ] Persist the review snapshot after every answer, resume it and discard it on `contentVersion` change (AC: 6)
- [ ] Add accessibility labels and the shared identifiers from `spec/test-ids.json` (AC: 7)

## Dev Notes
- Traces: FR-033, FR-034, FR-052, FR-015, NFR-010, NFR-040.
- Depends on story 3.3. Behaviour mirrors story 2.4. The fixtures `base/twelve-due`, `base/weak-items` and `base/review-in-progress` are created by story 2.4; both platforms use the same files.
- Scheduling, cap and selection logic are tested in story 3.3 and are not repeated here.
- The largest Dynamic Type check on the review journey runs in the iOS acceptance runner (story 4.4).

### References
- [Source: docs/prd.md#FR-033]
- [Source: docs/prd.md#FR-052]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]
- [Source: openspec/changes/white-belt-release-1/specs/srs-review/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
