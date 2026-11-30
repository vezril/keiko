## ADDED Requirements

### Requirement: Lesson size
The system SHALL study each module through lessons that introduce 3 to 10 new items each. (PRD FR-010)

#### Scenario: Lessons for a 9-entry module
- **WHEN** lessons are built for a module of 9 entries
- **THEN** there are two lessons of 5 and 4 new items

### Requirement: Lesson structure
The system SHALL present every new item with all its required fields before any exercise tests it, then practise the items with exercises, then show a recap with the score. (PRD FR-011)

#### Scenario: Present before practise
- **WHEN** a lesson starts
- **THEN** each new item is presented before any question about it is asked

#### Scenario: Recap
- **WHEN** the last question of a lesson is answered
- **THEN** a recap with the score is shown

### Requirement: Vocabulary exercises
The system SHALL offer at least three vocabulary exercise types (kanji to meaning, romaji to meaning, English or French to romaji), all answered by selection with no keyboard input. (PRD FR-012)

#### Scenario: Three exercise types
- **WHEN** a vocabulary lesson runs through its practice
- **THEN** at least three distinct exercise types appear and each can be answered without a keyboard

### Requirement: Dojo-kun exercises
The system SHALL offer, for the dojo-kun module, an exercise that orders the seven lines and an exercise that completes a line with a missing word. The completion exercise SHALL show the line's English meaning as the prompt and the line's romaji with one word blanked, and SHALL offer four literal word options, of which the other three come from the other lines. The ordering exercise SHALL score all or nothing. (PRD FR-013)

#### Scenario: Completing a line
- **WHEN** a dojo-kun completion question is asked
- **THEN** the English meaning is shown, one word of the romaji line is blanked, and four word options are offered

#### Scenario: Ordering the seven lines
- **WHEN** the student arranges all seven lines in numbered order
- **THEN** the answer is marked correct

#### Scenario: Wrong order
- **WHEN** the student submits any other order
- **THEN** it is marked wrong and the correct order is shown

### Requirement: Immediate feedback
The system SHALL give feedback on every answer as soon as it is submitted, showing the correct answer and the full item entry when the answer is wrong, and SHALL convey right and wrong by text or icon as well as colour. (PRD FR-014, NFR-011)

#### Scenario: Wrong answer
- **WHEN** a wrong answer is submitted
- **THEN** the correct answer and the item's full entry are shown before the student continues

#### Scenario: Feedback not by colour alone
- **WHEN** feedback is shown for a right or wrong answer
- **THEN** a text label or icon states the result

### Requirement: Lesson resume
The system SHALL let a student resume an interrupted lesson at the question where it stopped. A saved lesson position from an earlier content version SHALL be discarded without losing completed progress. (PRD FR-015)

#### Scenario: Resume at question 4
- **WHEN** the app is closed at question 4 of 10 and reopened
- **THEN** the student can resume at question 4

#### Scenario: Content updated meanwhile
- **WHEN** the content version differs on reopening
- **THEN** the saved position is discarded and earlier completed progress remains

### Requirement: Module completion and unlock
The system SHALL unlock the modules of a belt in order, SHALL count a module complete only when every lesson in it is finished, and SHALL NOT offer a preview of a locked module. (PRD FR-016)

#### Scenario: Next module unlocks
- **WHEN** the last lesson of module 1 is finished
- **THEN** module 2 unlocks

#### Scenario: Locked module
- **WHEN** the student opens a locked module
- **THEN** it is not playable and the module that must be finished first is named

#### Scenario: Unfinished lesson
- **WHEN** one lesson of a two-lesson module is finished and the other is not
- **THEN** the module is not complete and the next module stays locked

### Requirement: Accessible exercises
The system SHALL make every exercise operable by touch, keyboard (web) and screen reader, SHALL work with reduced motion, SHALL use tap-to-place rather than drag and drop for ordering, and SHALL tag Japanese text with its language. (PRD NFR-010, NFR-012, NFR-013)

#### Scenario: Keyboard-only ordering
- **WHEN** a student arranges steps using only the keyboard
- **THEN** the exercise can be completed and submitted

#### Scenario: Language tagging
- **WHEN** a Japanese term is rendered
- **THEN** its kanji and romaji carry language tags so a screen reader does not read them as English
