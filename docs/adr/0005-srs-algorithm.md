# ADR-0005: SRS algorithm

- Status: Accepted (owner approved 2026-11-30); amended 2026-11-30 after readiness round 1 (whole-day configuration, initial state, interval rule)
- Date: 2026-11-30

## Context
FR-031 states observable rules only. Grading is binary (multiple choice). Two implementations must schedule identically (NFR-040). SM-2: interval 1 then 6 days then times E-factor, E-factor floor 1.3, restart below quality 3 [SM-2 page]. FSRS: difficulty, stability, retrievability; FSRS-6 has 21 weights; FSRS-7 (latest) has 34 parameters [FSRS wiki, swift-fsrs README]. ts-fsrs (MIT) defaults to FSRS-7 and v6 needs Node 24 or later; swift-fsrs (MIT) supports FSRS-6 and FSRS-5 and uses 19 FSRS-5 weights when none are passed [READMEs, fetched in the readiness round].

Keiko schedules in whole days from calendar dates. Both libraries expose learning steps (examples `1m, 10m` and relearning `10m`), which would put a new card graded Good minutes away. The READMEs do not state the defaults or the effect of empty steps, so the defaults are unconfirmed.

## Decision
Use **FSRS-6** with its default weights, authored in `content/srs.yaml` and stored in the content package `srs` block with `requestRetention` 0.9, `maximumInterval` 365 and fuzz off.

**Whole-day configuration, pinned on both platforms:** `enableShortTerm: false`, `learningSteps: []`, `relearningSteps: []`, `enableFuzz: false`, FSRS-6 weights passed explicitly (never rely on a library default for weights, version or steps). Each wrapper maps these package keys to its library's option names. Known names: ts-fsrs v6 `enableShortTerm`, `learningSteps`, `relearningSteps`, `enableFuzz`, `desiredRetention`, `maximumInterval`, `weights`; swift-fsrs `FSRSParameters(w:, learningSteps:, relearningSteps:)`. Unconfirmed: the defaults in both libraries, the swift-fsrs name for the short-term switch (and for retention, maximum interval and fuzz), and the ts-fsrs v6 option that selects FSRS-6. A conformance vector proves the outcome: a new card graded Good has `due` at least one day after its `last` date. The wrapper never clamps or repairs a library result.

**Grading and dates:** wrong answer maps to Again, right to Good; no timing-based grades. A `Scheduler` interface wraps each library; dates are passed as local calendar dates at UTC midnight; intervals are whole days. In a review session a wrong item is asked again once more, but only the first answer is scheduled.

**Construction and async:** the shell builds the library scheduler once at bootstrap and injects it. ts-fsrs v6 construction is asynchronous (`await DefaultScheduler()` in its README); its review calls appear synchronous in examples but the README does not say so. swift-fsrs is synchronous and throwing. The core function is `schedule(state or none, grade, today) -> state`; if the ts-fsrs review call is asynchronous, only the web return type changes.

**Initial state:** a new card graded Good on its `learned` date, `schedule(none, Good, learnedDate)`, ignoring the correctness of lesson answers. An item is learned when its lesson finishes.

**Wrong-answer rule (FR-031 AC2):** a wrong answer gives an interval not longer than the previous interval, and strictly shorter when the previous interval is above 1 day; it is also never longer than a correct answer's interval from the same state. Equality is allowed for same-day and practise-anyway reviews and when the previous interval is 1 day. If rounding makes the strict part tie in the vectors against the pinned library, the rule relaxes to equality; the algorithm is not altered.

**Ordering questions never grade SRS** (their `gradedItem` is null); kata steps and dojo-kun lines are reviewed through "move N" and cloze questions.

Parity: at least 200 generated sequences as conformance vectors (ADR-0007), identical `due` and interval, difficulty and stability within 1e-9 relative, exact version pins.

## Consequences
- Positive: item-level adaptivity under binary grading, which SM-2 lacks; mature MIT libraries on both platforms.
- Positive: pinning every scheduling-relevant setting removes the dependence on unstated library defaults.
- Negative: more moving parts than SM-2 (about 15 lines); floating-point parity must be proven by vectors.
- Negative: defaults are not tuned to this content; benefit over SM-2 is unmeasured. [Reasoning]
- Negative: pinning FSRS-6 means not taking FSRS-7; moving later is a progress migration (the algorithm name is stored).
- Negative: if a library cannot be configured to whole-day intervals, the work falls back to vendoring or SM-2; this is found by the first-review vector, early in story 4.1.
- Negative: whole-day scheduling gives up the short-term (same-day) learning that the libraries offer; acceptable for a daily study aid.
- Fallback: vendor the library code, or switch to SM-2 behind the same interface, if the vectors cannot be met or a library is unmaintained.
