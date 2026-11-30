## ADDED Requirements

### Requirement: Local progress record
The system SHALL record per item its learned state and review schedule, per module its completion, and per belt the current belt and graduation, and SHALL store this only on the student's own device. The record SHALL hold no device identifier and no timestamp finer than a calendar date. (PRD FR-050, FR-054, NFR-020)

#### Scenario: Lesson done survives reopening
- **WHEN** a student finishes a lesson and reopens the app
- **THEN** the lesson is shown as done

#### Scenario: Saved offline
- **WHEN** a lesson ends in airplane mode
- **THEN** progress is saved

#### Scenario: Kill during a lesson
- **WHEN** the app is force-closed mid-lesson and reopened
- **THEN** progress up to the last completed answer is kept

### Requirement: Items are learned when their lesson finishes
The system SHALL mark the items of a lesson as learned, with the local date, when that lesson finishes, and not when an item is first shown or answered. A lesson left part way, or discarded after a content update, SHALL learn nothing. How the lesson questions were answered SHALL NOT affect this. A module SHALL count as complete when every item in it is learned. (PRD FR-016, FR-030)

#### Scenario: Lesson finishes
- **WHEN** a student finishes a lesson of 5 items on 2026-12-01
- **THEN** each of the 5 items is learned with the date 2026-12-01

#### Scenario: Lesson abandoned
- **WHEN** a student answers most questions of a lesson correctly and then leaves without finishing
- **THEN** none of its items is learned

### Requirement: Progress by belt on the home screen
The system SHALL show on the home screen, for each belt, the modules complete over the total and the current module. (PRD FR-051)

#### Scenario: Two of five
- **WHEN** 2 of 5 modules are complete
- **THEN** home reads 2 of 5

### Requirement: Weak items
The system SHALL let the student see which items have the most wrong answers. (PRD FR-052)

#### Scenario: Ordering by misses
- **WHEN** the weak list is opened and one item was missed 3 times and another 0 times
- **THEN** the item missed 3 times appears above the other

### Requirement: Optional streak
The system SHALL keep any daily-practice indicator off by default and easy to hide. (PRD FR-053)

#### Scenario: Setting off
- **WHEN** the streak setting is off
- **THEN** no streak is shown anywhere

### Requirement: Progress survives updates
The system SHALL preserve existing progress across app updates and content updates. A text edit SHALL leave progress on the item intact; a removed item SHALL be dropped from review without error; a retired item with a replacement SHALL carry its record to the replacement; progress written by a newer app version SHALL NOT be opened or downgraded. (PRD FR-062)

#### Scenario: Edited text
- **WHEN** a content update edits the text of an item the student has progress on
- **THEN** progress on that item remains

#### Scenario: Removed item
- **WHEN** a content update removes an item
- **THEN** progress on other items is intact and the removed item is dropped from review without error

#### Scenario: Newer progress
- **WHEN** the stored progress has a schema version newer than the app supports
- **THEN** the app does not open it for writing and says so

### Requirement: Reset, export and import
The system SHALL let the student reset all progress, export progress as a file, and import such a file, each after confirmation where data would be replaced. Import SHALL validate the file strictly and replace current progress; the exported format SHALL be the stored format, usable across web and iOS. (PRD FR-063)

#### Scenario: Round trip across platforms
- **WHEN** progress exported on one platform is imported on the other
- **THEN** belt, completion and review state match

#### Scenario: Invalid import
- **WHEN** a file that fails validation is imported
- **THEN** it is rejected and current progress is unchanged
