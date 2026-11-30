# Story 1.1: Repo scaffold, CI and repository hygiene
Status: ready-for-dev

## Story
As a project owner, I want a monorepo skeleton with one command entry point and a CI pipeline, so that every later story has a fixed place to land and every pull request is checked automatically.

## Acceptance Criteria
- AC-1: Given a fresh clone on a Mac with Node 24 and Xcode installed, when `make test` and `make ios-test` run, then the content tool suite, the web unit suite and the `KeikoCore` Swift package suite each execute at least one passing test and both commands exit 0.
- AC-2: Given the repository layout in the architecture, when the tree is listed, then `content/`, `tools/content/`, `spec/vectors/`, `spec/acceptance/`, `spec/fixtures/`, `web/` and `ios/` exist and `build/` is git-ignored.
- AC-3: Given a pull request, when CI runs, then separate jobs run for the content check, the web tests, the iOS core tests and the repository scan, and the workflow names them as the required checks.
- AC-4: Given a committed file containing a string shaped like an access token or an absolute path under a user home directory, when the repository scan runs, then it fails and names the file and line.
- AC-5: Given the web and iOS dependency manifests, when the dependency check runs, then it passes while the web runtime dependencies are within react, react-dom and ts-fsrs and the iOS runtime dependencies are within swift-fsrs, and it fails when any runtime dependency outside that per-platform allow-list is added.

## Tasks / Subtasks
- [ ] Create the directory layout, `.gitignore`, `.nvmrc` (Node 24) and a `Makefile` with targets `content`, `test`, `web` and `ios-test` (AC: 1, 2)
- [ ] Add the web skeleton (Vite, React, strict TypeScript, Vitest) with `web/src/core` kept free of DOM and React imports, and one passing test (AC: 1)
  - [ ] Add a lint rule or test that fails if `web/src/core` imports from React or the DOM
- [ ] Add the `tools/content` TypeScript CLI skeleton with one passing test (AC: 1)
- [ ] Add the iOS project with the `KeikoCore` Swift package (no UI imports), a `KeikoUITests` target stub, minimum iOS 18, and one passing XCTest (AC: 1)
- [ ] Add the CI workflow with the four required jobs (AC: 3)
- [ ] Write the repository scan (token shapes, home-directory paths) with tests that seed bad files (AC: 4)
- [ ] Write the per-platform dependency allow-list check for the web and iOS manifests, with tests that add a disallowed dependency (AC: 5)

## Dev Notes
- Traces: FR-070 (content kept apart from code by layout), FR-073 (one shared content source); NFR-021 and NFR-060.
- Layout is fixed by the architecture: `content/` (including `belts.yaml`, `srs.yaml`, `schema/`, `id-ledger.yaml`, added by later stories), `tools/content/`, `spec/vectors/`, `spec/fixtures/`, `spec/acceptance/`, `spec/test-ids.json` (created in story 2.1), `web/`, `ios/`, `docs/`, `openspec/`, generated `build/`. This story creates the empty directories; ADR-0007 requires fixtures to be synthetic.
- One entry point for the agent: `make content`, `make test`, `make web`, `make ios-test`.
- Node 24 pinned by `.nvmrc` (ts-fsrs v6 needs Node 24). Commit lockfiles. Pin versions exactly.
- Do not add any network library or analytics SDK to either app. Supply chain rule: runtime dependencies are limited to an explicit per-platform allow-list, web `react`, `react-dom` and `ts-fsrs`, iOS `swift-fsrs`. There is no per-app count limit. Adding any other runtime dependency needs an ADR. The check looks at runtime dependencies only (`dependencies` in `package.json`, package dependencies of the app targets); development tooling is not restricted. `ts-fsrs` and `swift-fsrs` are on the list ahead of time and arrive in stories 2.3 and 3.3.
- The Xcode project may be hand-maintained or generated; record the choice in the Dev Agent Record.
- Free macOS runner minutes on public repositories are unverified. Keep the iOS job short and document a local-Mac fallback in the README.
- The repository is public: no secrets, no personal data, no private paths in any committed file.

### References
- [Source: docs/prd.md#FR-070]
- [Source: docs/prd.md#FR-073]
- [Source: docs/prd.md#NFR-060]
- [Source: docs/architecture.md#Repository layout]
- [Source: docs/architecture.md#Privacy and security]
- [Source: docs/adr/0002-web-stack.md]
- [Source: docs/adr/0003-ios-stack-and-minimum-version.md]
- [Source: docs/adr/0007-parity-conformance-suite.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
