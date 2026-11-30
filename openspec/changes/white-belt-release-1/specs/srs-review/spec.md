## ADDED Requirements

### Requirement: Review pool
The system SHALL add every learned item to the spaced repetition review pool with a due date. (PRD FR-030)

#### Scenario: Finished lesson feeds the pool
- **WHEN** a student finishes a lesson with 5 items and the review pool is read
- **THEN** those 5 items are in it, each with a due date

### Requirement: Scheduling behaviour
The system SHALL schedule reviews so that a correct answer pushes the next due date later than the previous interval, consecutive correct answers lengthen the interval each time, a wrong answer makes the item due again in the same session and shortens its next interval, and an item is not shown before its due date except in an explicit practise-anyway mode. Scheduling SHALL be deterministic for the same inputs on both platforms. (PRD FR-031)

#### Scenario: Correct answer
- **WHEN** an item with a 2-day interval is answered correctly
- **THEN** its new interval is greater than 2 days

#### Scenario: Wrong answer
- **WHEN** an item is answered wrongly
- **THEN** it is asked again in the same session and its next interval is shorter than before

#### Scenario: Not yet due
- **WHEN** a normal review session is built and an item is not yet due
- **THEN** the item does not appear

#### Scenario: Practise anyway
- **WHEN** the student starts practise-anyway mode
- **THEN** items that are not due may appear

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
