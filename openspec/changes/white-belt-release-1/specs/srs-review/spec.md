## ADDED Requirements

### Requirement: Review pool
The system SHALL add every learned item to the spaced repetition review pool with a due date. (PRD FR-030)

#### Scenario: Finished lesson feeds the pool
- **WHEN** a student finishes a lesson with 5 items and the review pool is read
- **THEN** those 5 items are in it, each with a due date

### Requirement: Initial scheduling state
The system SHALL give a newly learned item its first schedule as a new card graded correct on the date its lesson finished, whatever the lesson answers were, so that its first due date is at least one day later. (PRD FR-030, FR-031)

#### Scenario: First due date
- **WHEN** an item was learned on 2026-12-01 and has not been reviewed
- **THEN** its due date is 2026-12-02 or later

#### Scenario: Lesson mistakes do not matter
- **WHEN** two items were learned on the same date, one answered wrongly several times in its lesson and one never wrongly
- **THEN** both have the same initial schedule

### Requirement: Whole-day scheduling
The system SHALL schedule reviews in whole calendar days, with no minute-scale learning steps and no random variation, so that the same dates give the same due dates on both platforms. (PRD FR-031, NFR-040)

#### Scenario: New card graded correct
- **WHEN** a new card is first graded correct on a given date
- **THEN** its due date is at least one day after that date

### Requirement: Scheduling behaviour
The system SHALL schedule reviews so that a correct answer pushes the next due date later than the previous interval and consecutive correct answers lengthen the interval each time. A wrong answer SHALL make the item due again in the same session, SHALL give a next interval that is not longer than the previous interval and not longer than a correct answer would have given from the same state, and SHALL give a strictly shorter interval when the previous interval is more than one day. An item SHALL NOT be shown before its due date except in an explicit practise-anyway mode. Scheduling SHALL be deterministic for the same inputs on both platforms. (PRD FR-031)

#### Scenario: Correct answer
- **WHEN** an item with a 2-day interval is answered correctly
- **THEN** its new interval is greater than 2 days

#### Scenario: Wrong answer after a long interval
- **WHEN** an item with an interval of more than one day is answered wrongly
- **THEN** it is asked again in the same session and its next interval is shorter than before

#### Scenario: Wrong answer after a one-day interval
- **WHEN** an item with a 1-day interval is answered wrongly
- **THEN** its next interval is not longer than 1 day

#### Scenario: Only the first answer counts
- **WHEN** an item answered wrongly is asked again in the same session and then answered correctly
- **THEN** only the first answer changes its schedule

#### Scenario: Not yet due
- **WHEN** a normal review session is built and an item is not yet due
- **THEN** the item does not appear

#### Scenario: Practise anyway
- **WHEN** the student starts practise-anyway mode
- **THEN** items that are not due may appear

### Requirement: Ordering questions never change a schedule
The system SHALL NOT change any item's schedule because of an ordering question, in a lesson, a review or an exam, and SHALL draw review questions only from questions that grade a single item. A dojo-kun line SHALL be reviewed through its fill-in-the-blank questions and a kata step through its "what is move N" questions. (PRD FR-030)

#### Scenario: Ordering in a lesson
- **WHEN** a student answers an ordering question in a lesson
- **THEN** no item's review schedule changes because of it

#### Scenario: Review draws graded questions only
- **WHEN** a review session is built for a module whose bank holds ordering questions
- **THEN** none of the session's questions is an ordering question

### Requirement: Cross-belt review and filter
The system SHALL include items from every belt the student has graduated from, and from the current belt, in review, and SHALL let the student filter by belt. (PRD FR-032)

#### Scenario: No filter
- **WHEN** a student who graduated from White and learned 3 Orange items starts review with no filter
- **THEN** due items from both belts can appear

#### Scenario: Belt filter
- **WHEN** the student filters by White
- **THEN** only White items appear

### Requirement: Due count
The system SHALL show on the review home how many items are due now. (PRD FR-033)

#### Scenario: Twelve due
- **WHEN** 12 items are due and the review tab opens
- **THEN** it shows 12

### Requirement: Session cap
The system SHALL limit a review session to a configurable maximum number of items, with a default of 20. Items beyond the cap SHALL stay due. (PRD FR-034)

#### Scenario: Sixty due
- **WHEN** 60 items are due and a session starts with the default cap
- **THEN** at most 20 are asked and the rest stay due

### Requirement: Reproducible review questions
The system SHALL choose the question variant for an item from its review count, and SHALL give the same questions for the same content, progress and date on both platforms. (PRD NFR-040)

#### Scenario: Same inputs
- **WHEN** the same content, progress and date are used twice
- **THEN** the same question IDs are chosen in the same order
