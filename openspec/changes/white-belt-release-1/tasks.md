# Tasks: white-belt-release-1

Rules:
- Work the list in order. Each task is one story; its title starts with the story ID and the story file holds the acceptance criteria. Task numbers are phase positions, not story numbers, so always go by the story ID in the title.
- A task marked BLOCKED waits on the owner. Skip it and continue with the next unblocked task; a blocked task never stops the sequence. Code stories use the synthetic fixtures until the blocked content arrives.
- A task that depends on blocked content (Story 8.1) stays open until that content exists; do the rest of it and leave it unchecked.

## 1. R1a Foundation and content tooling (epic E1)

- [ ] 1.1 Story 1.1: Repo scaffold, CI and repository hygiene (docs/stories/1-1-repo-scaffold-and-ci.md)
- [ ] 1.2 Story 1.2: Content schema, structural check, seeded-error corpus and the fixture family (docs/stories/1-2-content-schema-and-structural-check.md)
- [ ] 1.3 Story 1.3: Release checks, ID ledger and provenance gate (docs/stories/1-3-release-checks-and-id-ledger.md)
- [ ] 1.4 Story 1.4: Content build: package, version hash, lessons, SRS settings and fixture packages (docs/stories/1-4-content-build-package-version-and-lessons.md)
- [ ] 1.5 Story 1.5: Exercise bank: vocabulary and dojo-kun questions, distractors, practice sequences (docs/stories/1-5-exercise-bank-vocabulary-and-dojo-kun.md)

## 2. R1a Web study loop (epic E2)

- [ ] 2.1 Story 2.1: Web content load, home, local progress and module unlock (docs/stories/2-1-web-home-progress-and-module-unlock.md)
- [ ] 2.2 Story 2.2: Web lessons with vocabulary and dojo-kun exercises (docs/stories/2-2-web-lessons-vocabulary-and-dojo-kun.md)
- [ ] 2.3 Story 2.3: Web scheduler and review queue (docs/stories/2-3-web-scheduler-and-review-queue.md)
- [ ] 2.4 Story 2.4: Web review screens, filter, session size and weak items (docs/stories/2-4-web-review-screens.md)
- [ ] 2.5 Story 2.5: Web progress safety, migration, export, import, reset (docs/stories/2-5-web-progress-safety-migration-export-import-reset.md)
- [ ] 2.6 Story 2.6: Web offline operation and privacy fitness checks (docs/stories/2-6-web-offline-operation.md)

## 3. R1a Parity contract (epic E4, first half)

- [ ] 3.1 Story 4.1: Conformance vectors for SRS, selection, migration and import (docs/stories/4-1-conformance-vectors-srs-selection-migration-import.md)
- [ ] 3.2 Story 4.2: Scenario format, compiler and the web runner (docs/stories/4-2-acceptance-scenarios-and-web-runner.md)
- [ ] 3.3 Story 4.3: Web accessibility audit and FR coverage report (docs/stories/4-3-web-accessibility-audit-and-fr-coverage.md)

## 4. R1a iOS study loop (epic E3, with the iOS runner from E4)

- [ ] 4.1 Story 3.1: iOS home, local progress, module unlock and bundled offline content (docs/stories/3-1-ios-home-progress-unlock-and-bundled-offline.md)
- [ ] 4.2 Story 3.2: iOS lessons with vocabulary and dojo-kun exercises (docs/stories/3-2-ios-lessons-vocabulary-and-dojo-kun.md)
- [ ] 4.3 Story 3.3: iOS scheduler and review queue against the vectors (docs/stories/3-3-ios-scheduler-and-review-queue.md)
- [ ] 4.4 Story 3.4: iOS review screens (docs/stories/3-4-ios-review-screens.md)
- [ ] 4.5 Story 3.5: iOS progress safety, migration, export, import, reset (docs/stories/3-5-ios-progress-safety-migration-export-import-reset.md)
- [ ] 4.6 Story 4.4: iOS acceptance runner (XCUITest) (docs/stories/4-4-ios-acceptance-runner.md)

## 5. R1a Delivery and pilot (epic E4, second half)

- [ ] 5.1 Story 4.5: Web deploy to GitHub Pages and parity release gates (docs/stories/4-5-web-deploy-and-parity-release-gates.md)
- [ ] 5.2 Story 4.6: TestFlight pilot build, needs the owner's Apple Developer enrolment for the first upload (docs/stories/4-6-testflight-pilot-build.md)

## 6. R1a Owner-supplied white belt content (epic E5, gates the pilot)

- [ ] 6.1 Story 5.1: White belt vocabulary content, BLOCKED on the owner's list and French (docs/stories/5-1-white-belt-vocabulary-content.md)
- [ ] 6.2 Story 5.2: Dojo-kun content, BLOCKED on the owner's English text and variant ruling (docs/stories/5-2-dojo-kun-content.md)

## 7. R1b Kata (epic E6)

- [ ] 7.1 Story 6.1: Kata content for Taikyoku Sono Ichi and Ni, BLOCKED on the owner (docs/stories/6-1-kata-content.md)
- [ ] 7.2 Story 6.2: Kata exercises, build and web (docs/stories/6-2-kata-exercises-build-and-web.md)
- [ ] 7.3 Story 6.3: Kata exercises on iOS (docs/stories/6-3-kata-exercises-ios.md)

## 8. R1b Exam, graduation and release (epics E7 and E8)

- [ ] 8.1 Story 7.1: Exam definition, per-type pools and guess-pass check (docs/stories/7-1-exam-definition-pools-and-guess-pass-check.md)
- [ ] 8.2 Story 7.2: Exam selection, scoring, graduation decision and vectors, including `needsMissedReview` (docs/stories/7-2-exam-selection-scoring-and-vectors.md)
- [ ] 8.3 Story 7.3: Web exam, missed-item review pass, graduation and the orange "content coming" state (docs/stories/7-3-web-exam-graduation-and-orange-state.md)
- [ ] 8.4 Story 7.4: iOS exam, missed-item review pass, graduation and the orange "content coming" state (docs/stories/7-4-ios-exam-graduation-and-orange-state.md)
- [ ] 8.5 Story 8.1: R1b acceptance on both platforms and release readiness, needs the content from Stories 5.1, 5.2 and 6.1 (docs/stories/8-1-r1b-acceptance-and-release-readiness.md)
- [ ] 8.6 Story 8.2: App Store submission, needs the owner's App Store Connect access (docs/stories/8-2-app-store-submission.md)
