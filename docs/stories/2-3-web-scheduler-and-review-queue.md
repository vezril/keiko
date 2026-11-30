# Story 2.3: Web: scheduler and review queue
Status: ready-for-dev

## Story
As a student, I want learned items scheduled so that each one comes back just before I forget it, including items from earlier belts, so that I keep what I learn long term.

## Acceptance Criteria
- AC-1: Given the `srs` block of the `base` package (FSRS-6, 21 weights, fuzz off, short-term scheduling off, empty learning and relearning steps), when the shell builds the scheduler once at bootstrap and injects it into the core, then `schedule(state or none, grade, today)` is a pure function that uses those parameters and no library default, changing one weight in the package changes a computed interval, and a new card first graded Good on a date has a `due` at least 1 day after that date in whole days.
- AC-2: Given the progress fixture `base/sixty-learned` (60 vocabulary items learned, none with an `fsrs` state), when the review pool is read, then each item has a due date computed as `schedule(none, Good, learnedDate)`, and two items learned the same day have the same due date however their lesson answers went.
- AC-3: Given an item with a 2-day interval answered correctly, when it is rescheduled, then the new interval is greater than 2 days, consecutive correct answers each lengthen the interval, and `fsrs` and `right` are saved after the answer.
- AC-4: Given an item answered wrongly, when the session continues, then it is asked again once more in the same session and only the first answer is scheduled; and given its previous interval above 1 day, then its next interval is strictly shorter and not longer than a correct answer would have given from the same state; and given a previous interval of 1 day, a same-day review or practise-anyway, then it is not longer; and `fsrs` and `wrong` are saved.
- AC-5: Given an item not yet due, when a normal review session is built, then it does not appear; and given practise-anyway mode, then it may appear.
- AC-6: Given `base/sixty-learned` with every item due and the default session size, when a session starts, then at most 20 items are asked and the rest stay due, and a different `settings.sessionSize` in the progress document is honoured by the next session.
- AC-7: Given `two-belt/graduated-three-orange` (White graduated, every White item and 3 Orange items learned), when a session is built with no filter, then due items from both belts can appear, and given a belt filter of White, then only White items appear.
- AC-8: Given a bank that holds ordering questions, when a session is built, then every question has a non-null `gradedItem` and no ordering question is drawn; and given the same content, progress, date and attempt, when two sessions are built, then the same question IDs are chosen in the same order, with the variant for an item chosen by its review count modulo the number of its graded variants.

## Tasks / Subtasks
- [ ] Add the pinned `ts-fsrs`, build the scheduler once at bootstrap from the package `srs` block (explicit `enableShortTerm`, `learningSteps`, `relearningSteps`, `enableFuzz`, retention, maximum interval, weights and FSRS-6 selection), and wrap it in the pure `schedule(state or none, grade, today)` with wrong = Again and right = Good (AC: 1, 3, 4)
- [ ] Derive the initial state of a learned item with no `fsrs` from its `learned` date and create the fixtures `base/sixty-learned` and `two-belt/graduated-three-orange` (AC: 2, 6, 7)
- [ ] Implement `ReviewQueue`: due selection, practise-anyway, session cap from `settings.sessionSize`, belt filter, same-session retry with first answer only (AC: 4, 5, 6, 7)
- [ ] Implement the selection hash, the variant rule and the non-null `gradedItem` filter in the pure core (AC: 8)
- [ ] Persist `fsrs`, `right` and `wrong` per item after every answer (AC: 3, 4)
- [ ] Write property tests for the four scheduling rules of FR-031, including the reworded wrong-answer rule and the first-review whole-day check (AC: 1, 3, 4, 5)

## Dev Notes
- Traces: FR-030, FR-031, FR-032, FR-034, NFR-040.
- Depends on stories 2.1 and 2.2. This is the core only; the review screens are story 2.4. Story 4.1 later generates the 200-plus SRS vectors from this reference; write the scheduler so a vector is `(initial state, [grade, date] list) -> states`.
- Whole-day configuration is pinned (architecture 7.1, ADR-0005): `enableShortTerm: false`, `learningSteps: []`, `relearningSteps: []`, `enableFuzz: false`, FSRS-6 weights passed explicitly. Map the package's camelCase keys to the library's option names in one wrapper file. Known ts-fsrs v6 names: `enableShortTerm`, `learningSteps`, `relearningSteps`, `enableFuzz`, `desiredRetention`, `maximumInterval`, `weights`. Unconfirmed: the library defaults, and the option that selects FSRS-6 (ts-fsrs v6 defaults to FSRS-7). Look up the real option names in the pinned version's types at the start of this story and record them in the Dev Agent Record.
- The proof is the first-review check in AC-1, not an assumption: a new card graded Good must give `due` at least 1 day after `last`. The wrapper never clamps or repairs a library result. If the library cannot be configured to whole days, stop and use the ADR-0005 fallback (vendor the code or SM-2 behind the same interface) and record the decision.
- Async: ts-fsrs v6 builds its default scheduler with `await DefaultScheduler()`, so construct it once at bootstrap in the shell and inject it. Its review calls look synchronous in the README examples but this is not stated. If the pinned review call is asynchronous, only the web `Scheduler` return type becomes a promise; the state shape and vectors do not change.
- Pin ts-fsrs to an exact version; Node 24 is required. Feed local dates as UTC midnight so time of day and time zone cannot matter.
- Rule: initial state of a learned item is `schedule(none, Good, learnedDate)`, ignoring lesson-answer correctness (architecture 7.3). It is derived on read; the first review answer writes the `fsrs` block.
- Wrong-answer rule (architecture 7.3, replaces "shorter interval"): not longer than the previous interval, never longer than a correct answer's interval from the same state, strictly shorter when the previous interval is above 1 day, equality allowed for same-day, practise-anyway and 1-day cases. If rounding makes the strict part tie in the property tests, relax the rule to equality and record it; do not alter the algorithm.
- Ordering questions never grade SRS (`gradedItem` is null). The queue draws only questions with a non-null `gradedItem`, so a dojo-kun line is reviewed through its cloze variants and a kata step through its "what is move N" variants (story 6.2). In a session a wrong item is asked once more; only the first answer is scheduled.
- Selection: review variant is `reviewCount mod variants` over the item's questions with a non-null `gradedItem`; FNV-1a is already specified in story 1.4.
- Fixtures: `base/sixty-learned` sets `settings.sessionSize: 20` and a `today` well after every learned date, so all 60 items are due.
- Fallback if the library fails the property tests: vendor the MIT code or switch to SM-2 behind the same interface (ADR-0005); record the decision.

### References
- [Source: docs/prd.md#FR-031]
- [Source: docs/prd.md#FR-032]
- [Source: docs/prd.md#FR-034]
- [Source: docs/architecture.md#7. SRS algorithm]
- [Source: docs/architecture.md#7.1 Whole-day intervals]
- [Source: docs/architecture.md#7.2 Async construction]
- [Source: docs/architecture.md#7.3 Initial state and the interval rule]
- [Source: docs/architecture.md#6.3 Selection hash]
- [Source: docs/adr/0005-srs-algorithm.md]
- [Source: openspec/changes/white-belt-release-1/specs/srs-review/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
