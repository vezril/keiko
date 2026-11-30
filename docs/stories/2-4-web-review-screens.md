# Story 2.4: Web: review screens, filter, session size and weak items
Status: ready-for-dev

## Story
As a student, I want a review home that shows how many items are due and short sessions I can filter and resume, so that I can fit review into a spare few minutes and see what I keep missing.

## Acceptance Criteria
- AC-1: Given the progress fixture `base/twelve-due` (12 items due on the test `today`), when the review tab opens, then it shows 12, and given no items due, then a practise-anyway action is offered that starts a session of not-yet-due items.
- AC-2: Given a review session, when the student answers, then each question uses the lesson exercise components with the same feedback rules (text or icon as well as colour, the correct answer and full entry on a wrong answer), no ordering question appears, and the session ends with a score summary.
- AC-3: Given `two-belt/graduated-three-orange`, when the student sets the belt filter to White, then only White items are asked, and given no filter, then items from both belts can be asked.
- AC-4: Given the settings screen, when the student sets the session size to 10, then the next session asks at most 10 items and the value is stored in `settings.sessionSize`.
- AC-5: Given the progress fixture `base/weak-items` (one item missed 3 times, another missed 0 times), when the weak list is opened, then the first appears above the second.
- AC-6: Given the progress fixture `base/review-in-progress` (a review session half answered), when the app is reopened, then the session resumes at the next unanswered question; and given the content version changed, then the saved session is discarded and answered items stay saved.

## Tasks / Subtasks
- [ ] Build the review home with the due count, the practise-anyway action and the belt filter, and create the fixture `base/twelve-due` (AC: 1, 3)
- [ ] Build the session screens on top of the lesson exercise components and the `ReviewQueue` from story 2.3, with a score summary (AC: 2)
- [ ] Build the session-size setting (AC: 4)
- [ ] Build the weak-items list and create the fixture `base/weak-items` (AC: 5)
- [ ] Write `inProgress.review` after every answer, resume it, discard it on `contentVersion` change, and create the fixture `base/review-in-progress` (AC: 6)
- [ ] Extend `spec/test-ids.json` for the review screens (AC: 1, 2, 3, 4, 5, 6)

## Dev Notes
- Traces: FR-030, FR-032, FR-033, FR-034, FR-052, FR-015.
- Depends on stories 2.2 (exercise components) and 2.3 (scheduler and queue). This story is screens and persistence of the session; the scheduling rules, cap logic and question selection are tested in story 2.3 and are not repeated here.
- Review questions come from the queue and so always have a non-null `gradedItem`; dojo-kun lines appear as cloze questions only.
- Fixtures: `base/twelve-due` has 60 learned items of which exactly 12 have `fsrs.due` on or before the test `today`. `base/weak-items` sets `wrong` to 3 on one item and 0 on another. `base/review-in-progress` carries an `inProgress.review` snapshot with the question IDs and the `contentVersion`.
- Keep the review screens operable by keyboard and screen reader; the automated audit is story 4.3.
- Review resume uses the same discard rule as lessons: a snapshot from another `contentVersion` is dropped, answered items are already saved.

### References
- [Source: docs/prd.md#FR-033]
- [Source: docs/prd.md#FR-034]
- [Source: docs/prd.md#FR-052]
- [Source: docs/architecture.md#6.4 Progress]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/adr/0002-web-stack.md]
- [Source: openspec/changes/white-belt-release-1/specs/srs-review/spec.md]
- [Source: openspec/changes/white-belt-release-1/specs/progress/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
