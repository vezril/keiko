## ADDED Requirements

### Requirement: Exam eligibility
The system SHALL offer the exam for the current belt only when every module of that belt is complete and the belt's exam is enabled in content. When modules are incomplete, the system SHALL list them. When the exam is not yet enabled, the system SHALL say that it arrives with the kata release. (PRD FR-040)

#### Scenario: Module incomplete
- **WHEN** the student opens the exam with one module incomplete
- **THEN** the exam is unavailable and the incomplete module is listed

#### Scenario: All modules complete
- **WHEN** the student opens the exam with every module complete
- **THEN** the exam is available

#### Scenario: Exam not enabled
- **WHEN** the belt's exam is disabled in content
- **THEN** no exam is offered and a message says it arrives with the kata release

### Requirement: Mixed exam with section minimums
The system SHALL build the exam from sections (vocabulary, dojo-kun, kata) defined in content, each with a question count, option count, minimum and a count of questions per question type, and SHALL pass a student only when the overall score reaches the pass mark and every section reaches its minimum. (PRD FR-041, OPEN-01 option C)

#### Scenario: Pass
- **WHEN** a student scores 31 of 38 overall and meets every section minimum under an 80% pass mark
- **THEN** the exam is passed

#### Scenario: Overall below the mark
- **WHEN** a student scores 30 of 38 under an 80% pass mark
- **THEN** the exam is failed

#### Scenario: Section below its minimum
- **WHEN** a student reaches 31 of 38 but falls below one section minimum
- **THEN** the exam is failed

### Requirement: Question types per section
The system SHALL let content state how many questions of each type a section holds, SHALL require those counts to add up to the section's question count, and SHALL draw at most one question per item in a section for item-based types. An ordering question SHALL score all or nothing as one question. (PRD FR-041, FR-044)

#### Scenario: Counts must add up
- **WHEN** the content check runs on a section whose type counts do not add up to its question count
- **THEN** it fails and names the section

#### Scenario: White dojo-kun mix
- **WHEN** the default White dojo-kun section is built
- **THEN** it holds 7 fill-in-the-blank questions, one per line, and 1 ordering question over the seven lines

#### Scenario: Ordering is all or nothing
- **WHEN** a student orders a window of steps with one step misplaced
- **THEN** the question scores 0 of 1

### Requirement: Question pools vary between attempts
The system SHALL warn when, for any question type of a section, the pool holds fewer than twice the number of questions drawn of that type (and fewer than 2 when one is drawn), and SHALL fail when the pool is smaller than the number drawn. (PRD FR-043)

#### Scenario: Small pool
- **WHEN** a type's pool is smaller than its question count
- **THEN** the content check fails and names the section and type

#### Scenario: Default White pools
- **WHEN** the check runs on the default White definition with its content
- **THEN** it reports no pool warning, and the dojo-kun section differs between attempts 1 and 2

### Requirement: Graduation
The system SHALL graduate the student to the next belt when the exam of the current belt is passed with all modules complete, and SHALL show a graduation screen. A failed exam SHALL NOT change the belt. (PRD FR-042)

#### Scenario: Pass White
- **WHEN** the White exam is passed with all modules complete
- **THEN** the current belt becomes Orange and the graduation screen is shown

#### Scenario: Fail White
- **WHEN** the White exam is failed
- **THEN** the current belt stays White

### Requirement: Retake rule from content
The system SHALL allow a failed exam to be retaken under a retake rule defined in content. The release 1 default SHALL be unlimited retakes with no clock cooldown, after the student completes a practice pass over the items missed in the last attempt. Each attempt SHALL draw a different question set. (PRD FR-043)

#### Scenario: Retake blocked until missed items are reviewed
- **WHEN** the student fails the exam and tries again without reviewing the missed items
- **THEN** the retake is not offered until the review is done

#### Scenario: Different questions
- **WHEN** a retake is started
- **THEN** its question set differs from the previous attempt

### Requirement: Exam content source
The system SHALL draw exam questions only from the belt's own content. (PRD FR-044)

#### Scenario: Traceable questions
- **WHEN** the White exam is built
- **THEN** every question traces to a White belt item

### Requirement: Guess-proof exam
The system SHALL ensure the probability of passing the exam by random guessing is at most 1%, computed by the content check from the per-question guess probabilities (one over the option count for choices, one over the factorial of the step count for orderings), the section minimums and the pass mark. (PRD FR-045)

#### Scenario: Default White definition
- **WHEN** the check computes the guess-pass probability for the default White definition
- **THEN** the probability is far below 1%

#### Scenario: Weak definition
- **WHEN** the check runs on a definition whose guess-pass probability exceeds 1%
- **THEN** it fails and names the belt

### Requirement: Orange content-coming state
The system SHALL show, to a graduated student who opens the Orange belt in release 1, a "no content yet" screen with no exam offered, while White review stays available. (PRD FR-046)

#### Scenario: Orange opened
- **WHEN** a graduated student opens the Orange belt
- **THEN** a "no content yet" screen is shown and no exam is offered

### Requirement: Graduation is durable
The system SHALL record graduation in progress and SHALL NOT reverse it except through an explicit reset. (PRD FR-047)

#### Scenario: Restart after graduation
- **WHEN** the app restarts after graduation
- **THEN** the current belt is still Orange
