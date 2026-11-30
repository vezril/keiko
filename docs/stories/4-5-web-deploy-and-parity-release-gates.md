# Story 4.5: Web deploy to GitHub Pages and parity release gates
Status: ready-for-dev

## Story
As a project owner, I want the web app published automatically from the main branch and a release gate that blocks mismatched or unverified builds, so that students get a consistent app and nothing unverified is released.

## Acceptance Criteria
- AC-1: Given a commit on the main branch whose required checks pass, when the deploy workflow runs, then the web app is published to GitHub Pages under the repository sub-path, loads there, and works offline after the first load.
- AC-2: Given a commit whose content check, release check, vectors, scenarios or tests fail, when the workflow runs, then nothing is deployed.
- AC-3: Given the web build and the iOS build of one commit, when the release gate compares their `contentVersion`, then it blocks the release if they differ and passes if they are equal.
- AC-4: Given a release build of the fixture package, when the gate runs, then an unverified entry without a waiver blocks the release and the report lists it.
- AC-5: Given the published site, when `privacy.html` is requested, then a static page states that the app collects no data, creates no account and sends no data off the device.
- AC-6: Given the web app, when its footer or settings are opened, then a link to the privacy page is present.
- AC-7: Given the release gate, when real syllabus content is about to be published and no owner confirmation of provenance and licence is recorded in `docs/release-checklist.md`, then the gate fails and names the missing confirmation.

## Tasks / Subtasks
- [ ] Add the deploy workflow with the build base path for the project sub-path (AC: 1, 2)
- [ ] Add the release gate script comparing the two builds' `contentVersion` and running the release content check (AC: 2, 3, 4)
- [ ] Write the static `privacy.html` and link it from the web app (AC: 5, 6)
- [ ] Write `docs/release-checklist.md` with the provenance and licence confirmation and the gate check for it (AC: 7)
- [ ] Verify the deployed site under the sub-path, including the service worker scope (AC: 1)

## Dev Notes
- Traces: FR-060, FR-073, NFR-020, NFR-023, NFR-041, NFR-060, SM-4, SM-6.
- Depends on stories 2.6, 4.2, 4.3 and 4.4 (the gates need both platforms' results); stories 5.1 and 5.2 for real content. The mechanics are tested with synthetic content; publishing real content waits for the owner's content and the AC-7 confirmation.
- GitHub Pages is limited to non-commercial use (a monetisation decision would move hosting to Cloudflare Pages; static files move unchanged).
- Release gate and CI required checks: content check, release check, vectors, scenarios on both platforms, equal `contentVersion`, no foreign-origin or non-GET requests (story 2.6).
- The licence for code and for content in the public repository and the provenance of every text are still open (design.md, open question 4). AC-7 keeps the open question from being forgotten.
- Record the iOS privacy-policy link in story 4.6.

### References
- [Source: docs/prd.md#NFR-041]
- [Source: docs/prd.md#NFR-023]
- [Source: docs/prd.md#FR-073]
- [Source: docs/architecture.md#10. Hosting, distribution and cost]
- [Source: docs/adr/0009-hosting-and-distribution.md]
- [Source: openspec/changes/white-belt-release-1/design.md#Open Questions]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
