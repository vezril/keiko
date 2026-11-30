# Story 4.6: TestFlight pilot build
Status: ready-for-dev

## Story
As a project owner, I want a repeatable pipeline that uploads the iOS app to TestFlight, so that pilot students can install it and I can rebuild within the 90-day build expiry.

## Acceptance Criteria
- AC-1: Given a tagged commit that passed the release gate, when the TestFlight workflow runs, then it archives the app, increments the build number and uploads it to TestFlight for the external pilot group.
- AC-2: Given the repository and workflow files, when the repository scan runs, then no signing certificate, key or App Store Connect credential is present; they exist only as CI secrets.
- AC-3: Given the uploaded build, when it is compared with the web build of the same commit, then both carry the same `contentVersion`.
- AC-4: Given the app, when a student opens its settings or about screen, then a link opens the hosted `privacy.html` and the app contains no network call.
- AC-5: Given `docs/release-checklist.md`, when it is read, then it records the App Privacy answer "no data collected" with its justification, the 90-day build expiry with the date by which a new build is due, and the tester invitation steps.
- AC-6: Given a debug-only test hook such as the `today` override, the fixture hook or the import hook, when the archive is inspected, then the hook is absent from the uploaded build.

## Tasks / Subtasks
- [ ] Add the archive and upload workflow using CI secrets for signing and App Store Connect access (AC: 1, 2)
- [ ] Add the build-number increment and the `contentVersion` equality check with the web build (AC: 1, 3)
- [ ] Add the privacy-policy link in the app (AC: 4)
- [ ] Extend `docs/release-checklist.md` with the privacy label, the expiry plan and tester steps (AC: 5)
- [ ] Add the archive inspection test for test hooks (AC: 6)

## Dev Notes
- Traces: NFR-020, NFR-023, NFR-041, NFR-060, FR-073, SM-6.
- Depends on stories 3.1 to 3.5, 4.4 and 4.5. Real content for the pilot needs stories 5.1 and 5.2.
- Owner dependency: enrolment in the Apple Developer Program (about 99 USD per year; a fee waiver may exist for eligible nonprofits) and App Store Connect access must exist before the first upload. This is a human step, not part of the agent's work; the story's pipeline is verified up to the first upload attempt when credentials are available.
- TestFlight external testing needs a first beta review; later builds may not. Builds expire after 90 days, so the pilot needs re-uploads.
- Signing material and credentials live in CI secrets only; the repository is public (NFR-060).

### References
- [Source: docs/prd.md#NFR-023]
- [Source: docs/prd.md#NFR-060]
- [Source: docs/architecture.md#10. Hosting, distribution and cost]
- [Source: docs/adr/0009-hosting-and-distribution.md]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
