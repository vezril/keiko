# ADR-0002: Web stack

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
The web app must work fully offline after first load (FR-060), store progress locally, meet WCAG 2.2 AA (NFR-010), cost nothing to host, and be easy for a coding agent to build and test. Vite 8 is current and needs Node 20.19+ or 22.12+ [Vite guide]; ts-fsrs v6 needs Node 24 or later [ts-fsrs README].

## Decision
- TypeScript (strict), Vite, React for the UI, no router library (screens driven by app state), no state library (a reducer in the pure core).
- Core in `web/src/core` with no DOM or React imports; unit tests with Vitest; end-to-end and accessibility audit with Playwright (with an axe-based check).
- Offline: a service worker precaching the app shell and `keiko-content.json`, generated with vite-plugin-pwa (builds on Workbox) [vite-pwa docs]. Updates apply at next launch.
- Only runtime dependencies: react, react-dom and ts-fsrs. Node 24 in CI and local, pinned by `.nvmrc`.
- Static output only; no server code.

## Consequences
- Positive: mainstream, well-documented tools an agent knows; static output fits free hosting.
- Positive: pure core is testable without a browser and is the reference for the conformance vectors.
- Negative: React adds a runtime and build weight for a small app; Preact is a drop-in alternative if size matters. [Reasoning]
- Negative: vite-plugin-pwa support for Vite 8 is not stated on the page I read; verify at scaffold time, else hand-write a small service worker over a build-generated file list.
- Negative: iOS Safari may evict local storage (architecture section 9); mitigated, not eliminated.
