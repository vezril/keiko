## ADDED Requirements

### Requirement: Kata exercise types
The system SHALL offer a "what is move N" exercise (choose the step given its index) and a "put these in order" exercise (arrange shuffled steps). A shuffle SHALL never equal the correct order. (PRD FR-020)

#### Scenario: Move N
- **WHEN** a "what is move N" question is asked
- **THEN** the correct answer is step N of the stored kata

#### Scenario: Ordering marked correct
- **WHEN** the student's order equals the stored order
- **THEN** the answer is marked correct

#### Scenario: Ordering marked wrong
- **WHEN** the student's order differs from the stored order
- **THEN** it is marked wrong and the correct order is shown

### Requirement: Windows of consecutive steps
The system SHALL generate kata exercises over windows of 3 to 8 consecutive steps as well as over the whole kata. (PRD FR-021)

#### Scenario: Window size
- **WHEN** a window exercise is generated for a 21-step kata
- **THEN** it uses between 3 and 8 consecutive steps

### Requirement: Kata in lessons and review
The system SHALL present each kata step before testing it in a lesson, and SHALL add learned kata steps to the review pool like any other learned item. (PRD FR-011, FR-017)

#### Scenario: Kata lesson
- **WHEN** a kata lesson starts
- **THEN** each step in it is presented before an exercise asks about it

#### Scenario: Kata steps in review
- **WHEN** a kata lesson is finished
- **THEN** its steps are in the review pool with due dates

### Requirement: Kata exercises work offline and on both platforms
The system SHALL deliver the same kata questions on web and iOS for the same content, progress, date and attempt. (PRD NFR-040)

#### Scenario: Same question set
- **WHEN** the same package and progress are loaded on both platforms
- **THEN** the same kata question IDs are selected
