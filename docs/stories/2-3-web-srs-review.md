# Story 2.3: Web: spaced repetition review
Status: ready-for-dev

## Story
As a student, I want short review sessions that bring back what I have learned just before I forget it, so that I keep it long term, including items from earlier belts.

## Acceptance Criteria
- AC-1: Given items marked learned by lessons with no scheduling state, when the review pool is read, then each of them has a due date, computed as a new card first graded Good on its learned date.
- AC-2: Given the package `srs` block, when the scheduler is constructed, then it uses the FSRS-6 parameters from the package with fuzz disabled and whole-day intervals from local dates, and changing a weight in the package changes the computed interval.
- AC-3: Given an item with a 2-day interval answered correctly, when it is rescheduled, then the new interval is greater than 2 days; and given consecutive correct answers, then each interval is longer than the one before.
- AC-4: Given an item answered wrongly, when the session ends, then it was asked again in the same session and its next interval is shorter than before.
- AC-5: Given an item not yet due, when a normal review session is built, then it does not appear; and given practise-anyway mode, then it may appear.
- AC-6: Given 60 items due and the default session size, when a session starts, then at most 20 items are asked and the rest stay due, and the session size is a setting honoured by the next session.
- AC-7: Given 12 items due, when the review tab opens, then it shows 12.
- AC-8: Given a graduated White belt and 3 learned Orange items, when review runs with no filter, then due items from both belts can appear, and given a belt filter of White, then only White items appear.
- AC-9: Given the same content, progress, date and attempt, when two sessions are built, then the same question IDs are chosen in the same order, with the variant for an item chosen by its review count modulo the number of variants.
- AC-10: Given an item missed 3 times and an item missed 0 times, when the weak list is opened, then the first appears above the second.
- AC-11: Given a review session left half done, when the app is reopened, then the session resumes; and given the content version changed, then the saved session is discarded and answered items stay saved.

## Tasks / Subtasks
- [ ] Add the pinned FSRS library, wrap it in a `Scheduler` with the pure signature `(state, grade, today) -> state`, configure it from the package `srs` block, wrong = Again and right = Good (AC: 1, 2, 3, 4)
- [ ] Implement `ReviewQueue`: due selection, belt filter, session cap, same-session retry, practise-anyway (AC: 4, 5, 6, 8)
- [ ] Implement the selection hash and the variant rule in the pure core (AC: 9)
- [ ] Build the review home with the due count, the filter and the session screens, reusing the exercise components (AC: 6, 7, 8)
- [ ] Persist `fsrs`, `right`, `wrong` per item after every answer and the `inProgress.review` snapshot (AC: 1, 11)
- [ ] Build the weak-items list and the session-size setting; extend `spec/test-ids.json` (AC: 6, 10)
- [ ] Write property tests for the four scheduling rules of FR-031 (AC: 3, 4, 5)

## Dev Notes
- Traces: FR-030, FR-031, FR-032, FR-033, FR-034, FR-052, FR-015.
- Depends on stories 2.1 and 2.2. Story 4.1 later generates the 200-plus SRS vectors from this reference; write the Scheduler so a vector is `(initial state, [grade, date] list) -> states`.
- Pin ts-fsrs to an exact version and configure it explicitly: it defaults to FSRS-7, and the package asks for FSRS-6. Feed local dates as UTC midnight so time of day and time zone cannot matter.
- Decision to confirm: a learned item with no `fsrs` state is treated as a new card graded Good on its `learned` date. This is not in the PRD or the architecture; if the owner or architect prefers another rule, change it here and in story 4.1.
- Selection: review variant is `reviewCount mod variants`; FNV-1a is already specified in story 1.4.
- Fallback if the library fails the property tests: vendor the MIT code or switch to SM-2 behind the same interface (ADR-0005); record the decision.
- Whether kata steps are reviewed is handled in story 6.2.

### References
- [Source: docs/prd.md#FR-031]
- [Source: docs/prd.md#FR-032]
- [Source: docs/prd.md#FR-034]
- [Source: docs/architecture.md#7. SRS algorithm]
- [Source: docs/architecture.md#6.3 Selection hash]
- [Source: docs/adr/0005-srs-algorithm.md]
- [Source: openspec/changes/white-belt-release-1/specs/srs-review/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
