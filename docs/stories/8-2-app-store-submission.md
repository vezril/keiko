# Story 8.2: App Store submission
Status: ready-for-dev

## Story
As a project owner, I want the iOS app submitted to the App Store with an accurate privacy disclosure, so that every student at the dojo can install it.

## Acceptance Criteria
- AC-1: Given a release build that passed the release gate, when the App Store workflow runs, then it archives and uploads the build for App Store review with the same `contentVersion` as the published web build.
- AC-2: Given App Store Connect, when the privacy details are entered, then the answer is "no data collected", the privacy policy URL is the hosted `privacy.html`, and `docs/release-checklist.md` records the justification (data processed only on the device and never sent to a server).
- AC-3: Given the app's behaviour, when it is compared with App Review guideline 4.2 and 2.5.2, then the release checklist records that the app is native SwiftUI and downloads data only, never code.
- AC-4: Given the owner's decision on audience age (OPEN-07) and cost (OPEN-12), when the store listing is prepared, then the age rating and price are set consistently with that decision and recorded in the checklist.
- AC-5: Given the release checklist, when it is read, then it lists the screenshots, description and review notes (including that there is no account and no login), and the owner's sign-off.
- AC-6: Given the web deploy and the App Store build, when the release gate runs, then the equal `contentVersion` check passes before submission.

## Tasks / Subtasks
- [ ] Add the App Store upload workflow reusing the signing secrets from story 4.6 (AC: 1, 6)
- [ ] Complete the privacy details, policy URL and justification in the release checklist (AC: 2)
- [ ] Record the guideline 4.2 and 2.5.2 review (AC: 3)
- [ ] Record the age rating and price decisions with the owner (AC: 4)
- [ ] Prepare the listing text, screenshots list, review notes and owner sign-off (AC: 5)

## Dev Notes
- Traces: FR-060, FR-073, NFR-020, NFR-023, NFR-041.
- Depends on story 8.1 and on story 4.6 (signing and App Store Connect access). Owner dependency: Apple Developer Program enrolment, App Store Connect access, and decisions on audience (OPEN-07) and cost (OPEN-12). Actual App Review timing is outside our control and can slip R1b; submit as early as the gate allows.
- Everything that needs a human click in App Store Connect is a checklist item for the owner; the agent prepares the build, the text and the evidence.
- Keep the review notes plain: no login, offline, no data collected, content is bundled data.

### References
- [Source: docs/prd.md#NFR-023]
- [Source: docs/prd.md#OPEN-07]
- [Source: docs/prd.md#OPEN-12]
- [Source: docs/architecture.md#10. Hosting, distribution and cost]
- [Source: docs/architecture.md#11. Privacy and security]
- [Source: docs/adr/0009-hosting-and-distribution.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
