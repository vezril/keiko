## ADDED Requirements

### Requirement: Belt and module structure
The system SHALL represent belts in the fixed order White, Orange, Blue, Yellow, Green, Brown, Shodan. Each belt SHALL have a stable ID, a name in English and French, a rank order and an ordered list of modules. Each module SHALL have a stable ID, a title in English and French, a type (vocabulary, dojo-kun or kata), a position that is unique and contiguous within its belt, and an ordered list of items. Vocabulary and dojo-kun modules SHALL precede every kata module of the same belt. (PRD FR-001, FR-002, FR-017)

#### Scenario: Release 1 belts
- **WHEN** the belts of the release 1 content are listed
- **THEN** White appears before Orange, and Orange has no modules

#### Scenario: Module positions
- **WHEN** the modules of one belt are compared by position
- **THEN** the positions are unique and contiguous, and items appear in authored order

#### Scenario: Kata module placed too early
- **WHEN** a belt lists a kata module before a vocabulary or dojo-kun module
- **THEN** the content check fails and names the module

### Requirement: Vocabulary entries
The system SHALL represent a vocabulary entry with a stable ID, kanji, romaji, English, French and a category, and optionally hiragana, notes in English and French, and a verification status of verified or unverified. All text fields SHALL be strings. (PRD FR-003)

#### Scenario: Entry display fields
- **WHEN** an entry is displayed
- **THEN** kanji, romaji, English and French are all shown, with hiragana and notes when present

#### Scenario: Missing required field
- **WHEN** the content check runs on an entry with no French text
- **THEN** it fails and names the entry ID and the field

#### Scenario: Romaji read as a boolean
- **WHEN** a romaji value such as `no` is parsed as a boolean
- **THEN** the content check fails and states that the field must be a string

### Requirement: Verification gate for release builds
The system SHALL refuse a release build that contains an entry marked unverified, unless the entry carries an explicit owner waiver. Waived entries SHALL be listed in the release report. (PRD FR-004)

#### Scenario: Unverified entry blocks release
- **WHEN** the release check runs on a belt containing an unverified entry with no waiver
- **THEN** it fails and lists that entry

#### Scenario: Waived entry is reported
- **WHEN** the release check runs and the unverified entry carries a waiver
- **THEN** it passes and the report lists the waived entry

### Requirement: Dojo-kun lines
The system SHALL represent the dojo-kun as exactly seven lines numbered 1 to 7, each with Japanese text, romaji, French and English, and an optional recorded dojo variant. (PRD FR-005)

#### Scenario: Seven lines
- **WHEN** the dojo-kun module is loaded
- **THEN** exactly seven lines exist, numbered 1 to 7, each with all four languages

#### Scenario: Wrong line count
- **WHEN** the content check runs on a dojo-kun module with six lines
- **THEN** it fails and names the module

### Requirement: Dojo-kun fill-in-the-blank derivation
The system SHALL derive each dojo-kun fill-in-the-blank question from the line's romaji text: the first variant blanks the longest word of three or more letters (the first such word on a tie), the second variant blanks the second longest, and the three wrong options come from the words of the other six lines, chosen by a fixed hash so that a rebuild picks the same ones. Content MAY override the blanked word and the wrong options per line. The content check SHALL fail for a line that has no blankable word or fewer than three distinct wrong options and no override. (PRD FR-013, FR-071)

#### Scenario: Blank choice
- **WHEN** the line `kokoro wo kitaeru koto` is built into questions
- **THEN** the first variant blanks `kitaeru` and the second blanks `kokoro`

#### Scenario: Too few wrong options
- **WHEN** the check runs on a line with fewer than three distinct candidate words elsewhere and no override
- **THEN** it fails and names the line

### Requirement: Kata as ordered steps
The system SHALL represent a kata as an ordered list of steps. Each step SHALL have a stable ID, an index, instruction text in English and French, and optional structured parts (stance, technique, direction, kiai flag). A step MAY bundle several techniques as parts. (PRD FR-006)

#### Scenario: Contiguous steps
- **WHEN** a kata with 21 steps is loaded
- **THEN** the steps appear in index order with no gaps or duplicates

#### Scenario: Gap in step indices
- **WHEN** the content check runs on a kata whose indices skip a number
- **THEN** it fails and names the kata and the missing index

### Requirement: Syllabus requirements link items
The system SHALL let a belt list its requirements, each grouped by a syllabus category and linked to the vocabulary entries, kata and dojo-kun it demands. Category labels SHALL come from content. (PRD FR-007)

#### Scenario: Requirement list
- **WHEN** the requirement list of a belt is shown
- **THEN** each requirement displays its category and its linked items

### Requirement: Stable identifiers
The system SHALL give every content item a stable ID that does not change when its text is edited. A released ID SHALL NOT disappear unless it is marked retired, optionally with a replacement ID. (PRD FR-008)

#### Scenario: Text edit keeps the ID
- **WHEN** the French text of an entry is corrected
- **THEN** its ID is unchanged and the ID ledger check passes

#### Scenario: Silent removal
- **WHEN** a released ID is absent from content and not marked retired
- **THEN** the content check fails and names the ID

### Requirement: Scheduling parameters are content
The system SHALL keep the review scheduling parameters in content and compile them into the package, with short-term scheduling off, empty learning and relearning steps, random variation off and the full weight set, so that both applications schedule in whole days from the same values. (PRD FR-031, FR-073)

#### Scenario: Whole-day settings
- **WHEN** the package is built from the release 1 content
- **THEN** its scheduling block has short-term scheduling off, empty learning and relearning steps and 21 weights

#### Scenario: Short-term scheduling switched on
- **WHEN** the content check runs on scheduling parameters with short-term scheduling on
- **THEN** it fails and names the setting

### Requirement: Content as data with one package
The system SHALL define belts, modules, entries, dojo-kun, kata and exam rules as data separate from application code, SHALL compile them into one versioned content package, and SHALL feed that same package to both applications. Adding a belt within the existing module and exercise types SHALL need no source-code change. (PRD FR-070, FR-073)

#### Scenario: New belt by content only
- **WHEN** a synthetic belt that follows the schema is added using only content files and the package is rebuilt
- **THEN** the belt appears in order, its modules have lessons, and the diff shows content paths only

#### Scenario: Reproducible version
- **WHEN** the package is built twice from identical content
- **THEN** both builds carry the same content version, and a one-character text edit changes it

### Requirement: Content check
The system SHALL provide a content check that validates the whole package (required fields, unique stable IDs, valid cross-references, contiguous steps and positions, seven dojo-kun lines, fill-in-the-blank feasibility, belt order, verification status, provenance, lesson size, exam feasibility, scheduling parameters, package size) and SHALL report each error by item and field. (PRD FR-071)

#### Scenario: Dangling reference
- **WHEN** the check runs on a requirement that links a missing entry
- **THEN** it fails and names the reference

#### Scenario: Seeded errors
- **WHEN** the check runs on each package in the seeded-error corpus
- **THEN** every package fails

### Requirement: Documented content schema
The system SHALL document the content schema so that the owner can author content without reading code. (PRD FR-072)

#### Scenario: Schema documentation is complete
- **WHEN** the documentation test compares schema properties with the schema document
- **THEN** every property is documented

### Requirement: No third-party text
The system SHALL fail the release check for any entry marked as third-party provenance. (PRD constraint C-2, NFR-060)

#### Scenario: Third-party entry
- **WHEN** the release check runs on an entry whose provenance is third-party
- **THEN** it fails and names the entry
