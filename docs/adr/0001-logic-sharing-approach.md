# ADR-0001: Logic-sharing approach (two native implementations, shared content, conformance suite)

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
Keiko needs a web app and a native iOS app (owner constraint) that behave identically (NFR-040), work offline with local-only data (NFR-020, FR-060), and take new belts as content (FR-070). The domain logic is small, pure and deterministic. A coding agent builds it. Options compared in `docs/architecture.md` section 2: A (two implementations), B1 (TypeScript core in JavaScriptCore), B2 (Rust or Kotlin Multiplatform core), C (hosted web plus native shell), D (hosted API).

## Decision
Choose A: implement the core separately in TypeScript and Swift, keep it pure (no UI imports), share one compiled content package, and enforce parity with language-neutral conformance vectors and shared acceptance scenarios (ADR-0007). Move everything that can be precomputed (lessons, exercise bank, distractors, shuffles) into the single-implementation content build (ADR-0004), so there is no runtime randomness and the duplicated logic is only selection, grading, scheduling, exam scoring, progress and migration.

## Consequences
- Positive: no bridge or foreign toolchain; true native UI and accessibility on iOS; no server; each platform builds and tests with its standard tools.
- Positive: the vectors double as the specification, which makes a later move to B1 cheap.
- Negative: logic is written twice; parity is guaranteed by tests, not by construction; a drift defect is possible until a vector catches it.
- Negative: two test suites to maintain.
- Trigger to revisit: more than 2 logic-parity defects found outside the vectors in a release cycle, or the duplicated logic exceeds roughly 3,000 lines per platform. Then evaluate B1 with the existing vectors as acceptance tests. [Reasoning: thresholds are my proposals]
