# Story 2.6: Web: offline operation and privacy fitness checks
Status: ready-for-dev

## Story
As a student, I want the web app to work with no network after the first load, so that I can study in the dojo basement with no signal.

## Acceptance Criteria
- AC-1: Given the first load completed, when the network is disabled and the student finishes a lesson and a review session, then every step works with no error about connectivity and progress is saved.
- AC-2: Given the app opened for the first time with no network and nothing cached, when the page loads, then a message says content is not yet available offline and a retry action is offered.
- AC-3: Given a deployed build, when the service worker installs, then it precaches the app shell and `keiko-content.json` under a cache name that contains the `contentVersion`.
- AC-4: Given a new content version available while a lesson is in progress, when the lesson continues, then it stays on the old version, and the new version applies at the next launch.
- AC-5: Given the full set of shared scenarios run with request logging, when the run ends, then every request is a GET to the app's own origin, none carries progress or an identifier, and the test fails on any other request.
- AC-6: Given a warm load on the web reference browsers, when the home screen is timed, then it is usable in at most 2 seconds, and given a first load on a throttled 4G profile, then it is usable with content loaded in at most 5 seconds.
- AC-7: Given the production build, when the content size check runs, then the total content download is at most 5 MB.

## Tasks / Subtasks
- [ ] Add the service worker with precache of the app shell and package, using the PWA plugin if it supports the current Vite version, otherwise a small hand-written worker over a build-generated file list (AC: 1, 3)
- [ ] Build the first-load-offline message with retry (AC: 2)
- [ ] Implement update-at-next-launch and the in-lesson guard (AC: 4)
- [ ] Write the Playwright offline test (airplane mode through a lesson and a review) (AC: 1)
- [ ] Write the privacy fitness test that fails on any foreign-origin or non-GET request, and make the scenario runner of story 4.2 able to apply it to every run (AC: 5)
- [ ] Add timed load tests and the size check to CI (AC: 6, 7)

## Dev Notes
- Traces: FR-060, FR-061, FR-062, NFR-001, NFR-002, NFR-003, NFR-005, NFR-020, NFR-021.
- Depends on stories 2.1 to 2.5. The exam and graduation steps of FR-060 are added to the offline test in story 8.1.
- vite-plugin-pwa support for the current Vite major is not verified. Check it at the start of this story; if unsupported, use the hand-written worker (ADR-0002 fallback) and note it in the Dev Agent Record.
- The service worker never touches `localStorage`, so a cache update cannot erase progress.
- A project site is served under a sub-path; the base path is set in story 4.5. Write the worker's scope and paths so they work under any base.
- The timing targets are proposed numbers (NFR-003, NFR-005), measured on the reference browsers; reference devices are still open (OPEN-16).
- Offline in the scenario suite uses `set-network off` (story 4.2); the Playwright test here uses the same `context.setOffline` mechanism.

### References
- [Source: docs/prd.md#FR-060]
- [Source: docs/prd.md#FR-061]
- [Source: docs/prd.md#NFR-020]
- [Source: docs/architecture.md#5.4 Versioning and delivery]
- [Source: docs/architecture.md#11. Privacy and security]
- [Source: docs/adr/0002-web-stack.md]
- [Source: openspec/changes/white-belt-release-1/specs/offline/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
