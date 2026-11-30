# ADR-0005: SRS algorithm

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
FR-031 states observable rules only. Grading is binary (multiple choice). Two implementations must schedule identically (NFR-040). SM-2: interval 1 then 6 days then times E-factor, E-factor floor 1.3, restart below quality 3 [SM-2 page]. FSRS: difficulty, stability, retrievability; FSRS-6 has 21 weights; FSRS-7 (latest) has 34 parameters [FSRS wiki, swift-fsrs README]. ts-fsrs (MIT) supports versions 3 to 7 and defaults to 7; swift-fsrs (MIT) supports 5 and 6 [READMEs].

## Decision
Use **FSRS-6** with the library's default weights, stored in the content package `srs` block together with `requestRetention` 0.9, `maximumInterval` 365 and fuzz off. Wrong answer maps to Again, right to Good; no timing-based grades. A `Scheduler` interface wraps each library; dates are passed as local calendar dates at UTC midnight; intervals are whole days. In a review session a wrong item is asked again once more, but only the first answer is scheduled.

Parity: at least 200 generated sequences as conformance vectors (ADR-0007), identical `due` and interval, difficulty and stability within 1e-9 relative, exact version pins.

## Consequences
- Positive: item-level adaptivity under binary grading, which SM-2 lacks; mature MIT libraries on both platforms.
- Negative: more moving parts than SM-2 (about 15 lines); floating-point parity must be proven by vectors.
- Negative: defaults are not tuned to this content; benefit over SM-2 is unmeasured. [Reasoning]
- Negative: pinning FSRS-6 means not taking FSRS-7; moving later is a progress migration (the algorithm name is stored).
- Fallback: vendor the library code, or switch to SM-2 behind the same interface, if the vectors cannot be met or a library is unmaintained.
