## ADDED Requirements

### Requirement: Full offline operation
The system SHALL, after the first successful content load, support lessons, review, kata practice, the exam, graduation and progress with no network on both platforms. On iOS the content SHALL be present from first launch after installation. (PRD FR-060, NFR-001)

#### Scenario: Study with the network off
- **WHEN** the first load is done and the network is disabled
- **THEN** the student completes a lesson and a review session with no error about connectivity

#### Scenario: iOS first launch offline
- **WHEN** the iOS app is launched for the first time with no network
- **THEN** content is present and the home screen is usable

### Requirement: First launch offline on the web
The system SHALL, when the web app is opened for the first time with no network, state plainly that content is not yet available offline and offer a retry. (PRD FR-061)

#### Scenario: First load fails
- **WHEN** the web app is opened offline with nothing cached
- **THEN** a message says content is not yet available offline and a retry action is offered

### Requirement: Content updates at next launch
The system SHALL apply a new web content version at the next launch and never in the middle of a lesson, and SHALL refuse a package whose schema version is newer than the app supports, keeping the bundled one. (PRD FR-062)

#### Scenario: Update during a lesson
- **WHEN** a new content version is available while a lesson is in progress
- **THEN** the lesson continues on the old version and the new one applies at the next launch

### Requirement: No outbound user data
The system SHALL send no request that carries user data or identifiers, SHALL make only GET requests for static files to its own origin on the web, and SHALL include no third-party analytics, advertising or tracking code. (PRD NFR-020, NFR-021)

#### Scenario: Network inspection
- **WHEN** the shared acceptance scenarios run with request logging
- **THEN** every request is a GET to the app's own origin and none carries progress or an identifier
