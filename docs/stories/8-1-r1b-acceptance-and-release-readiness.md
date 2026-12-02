# Story 8.1: R1b acceptance on both platforms and release readiness
Status: ready-for-dev

## Story
As a project owner, I want kata, exam and graduation covered by the shared acceptance suite on both platforms with the real white belt content, so that I can release R1b knowing both apps behave identically.

## Acceptance Criteria
- AC-1: Given the real white belt content with kata modules and the exam enabled, when `tools/content release` runs, then it passes with 0 unverified entries, a vocabulary pool of at least 20, a guess-pass probability of at most 1%, and in every exam section and type a pool at least as large as the number of questions drawn, with the per-type pool warnings reviewed by the owner.
- AC-2: Given the shared scenarios, when kata, exam, graduation and orange scenarios are added (UJ-3 and UJ-4, tracing to FR-020, FR-021, FR-040 to FR-047), then all pass on web (three browsers) and on iOS (XCUITest).
- AC-3: Given the offline scenario, when it is extended to the exam, then the full path from first load through lessons, review, exam and graduation passes with `set-network off` on web and with no network on iOS.
- AC-4: Given the FR coverage report, when it runs, then every R1b FR (FR-017, FR-020, FR-021, FR-040 to FR-047) has at least one scenario.
- AC-5: Given a web build and an iOS build of one commit, when the release gate compares them, then the `contentVersion` is equal and every shared scenario result is identical.
- AC-6: Given the manual VoiceOver checklist and the web screen-reader pass, when they are completed for the kata, exam and graduation journeys, then the results are recorded in `docs/voiceover-checklist.md`, and 10 sample entries have been checked for Japanese text announced correctly.
- AC-7: Given `docs/release-checklist.md`, when it is read, then it lists the allowed platform differences, the owner's provenance and licence confirmation, and the date by which a TestFlight build expires.

## Tasks / Subtasks
- [ ] Set `exam.enabled: true` for White with the real content and fix every release-check report (AC: 1)
- [ ] Write the kata, exam, graduation and orange scenarios and extend the offline scenario (AC: 2, 3, 4)
- [ ] Run both runners and compare results through the release gate (AC: 2, 5)
- [ ] Complete the VoiceOver and screen-reader passes and the 10-entry Japanese check (AC: 6)
- [ ] Update the release checklist and the allowed-differences document (AC: 7)

## Dev Notes
- Traces: FR-017, FR-020, FR-021, FR-040, FR-041, FR-042, FR-043, FR-044, FR-045, FR-046, FR-047, FR-060, NFR-040, SM-4.
- Depends on stories 5.1, 5.2 and 6.1 (owner-supplied real content), 6.2, 6.3, 7.1 to 7.4, 4.2 to 4.5. This is the first story that needs all owner content at once. If an owner story is still blocked, do the parts that do not need it and leave the story open.
- If the vocabulary pool is under 20 verified entries the exam cannot be enabled; escalate to the owner, do not lower the exam counts silently. With real dojo-kun content the cloze pool depends on the owner's lines; a pool warning there is resolved with `cloze:` or `distractors:` overrides (story 5.2), not by lowering counts.
- The pilot (8 to 10 students, SM-2 and SM-3) is run by the owner and is not an agent task; its results inform whether to tune counts, which are content values.
- Scenario steps are the fixed vocabulary of story 4.2; offline uses `set-network off` on web, and iOS rests on the no-network grep and the scenario passing.

### References
- [Source: docs/prd.md#FR-045]
- [Source: docs/prd.md#NFR-040]
- [Source: docs/prd.md#SM-4]
- [Source: docs/architecture.md#12. Parity governance]
- [Source: docs/architecture.md#8. Exam construction]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
