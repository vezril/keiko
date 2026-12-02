# ADR-0008: Exam construction

- Status: Accepted (owner approved 2026-11-30); amended 2026-11-30 after readiness round 1 (composition and exact guess-pass value); amended after readiness round 3 (missed-item review defined, per-section item rule, minSteps pool exclusion)
- Date: 2026-11-30

## Context
The owner chose option C: sections for vocabulary, dojo-kun and kata, per-section minimums, graduation waits for kata. The pass mark, minimums and retake rule are content-defined (FR-041, FR-043). FR-045 asks for a guess-pass probability of at most 1%.

## Decision
- Exam rules live in `belt.yaml`: sections (source, question count, `types` mix, options, minimum percent, `minSteps` for ordering), overall pass percent, retake rule, `enabled`.
- Proposed white belt defaults: vocabulary 20 questions with 4 options and a 70% minimum (kanji-to-meaning 7, romaji-to-meaning 7, meaning-to-romaji 6); dojo-kun 8 questions (`cloze` 7, `ordering` 1) with a 75% minimum; kata 10 questions (`move-n` 6, `ordering` 4 of at least 5 steps) with a 70% minimum; overall 80% (31 of 38). Unlimited retakes, no clock cooldown, but the missed items must be reviewed first.
- Composition (blank rule, distractor rule, question shapes, per-type selection and pool rule) is defined once in `docs/architecture.md` section 5.6. An ordering question scores all or nothing and never grades SRS.
- Questions come from the precomputed pool, selected per section and type by the FNV-1a hash with the attempt number.
- Types are processed in the order listed in `types`.
- At most one question per item applies per section, across the section's item-based types, not per type. An item used by an earlier type is skipped by later types. Ordering questions are exempt.
- The exam pool excludes ordering questions shorter than `minSteps` (default 5). The pool warning and the guess-pass check use the eligible pool.
- **needsMissedReview.** When a failed attempt is scored, a missed item-based question adds its graded item and a missed ordering question adds every item it covers (all steps of the kata window or whole-kata ordering, or all 7 dojo-kun lines). The list is deduplicated, follows the attempt's question order and replaces any earlier list. A passed attempt, or `requireMissedReview: false`, leaves it empty. Defined in `docs/architecture.md` section 8.1.
- **Missed-item review pass.** While the list is non-empty the exam offers the pass instead of a retake. The pass asks one graded question per listed item by the normal review-variant rule, graded as normal SRS review (first answer scheduled, wrong = Again, right = Good), ignoring due dates and the session cap. A wrong answer is re-asked once and the re-ask is not scheduled. An item leaves the list when its first answer is saved; the pass is complete, and the retake unlocks, when the list is empty. Defined in `docs/architecture.md` section 8.1.
- The pool warning is per type: at least 2 times the type's count, and at least 2 for a count of 1. The dojo-kun pool is 14 cloze (2 variants per line) and 4 ordering shuffles, so it satisfies the rule and its questions vary between attempts.
- The content check computes the exact guess-pass probability by dynamic programming and fails above 1%.
- **Guess-pass values.** The earlier hand figure of about 4e-10 is a loose upper bound: it treats every ordering question as a one-in-four guess and ignores the overall mark. The exact values are about 2.951e-5 (vocabulary), 1.3e-3 (dojo-kun), 9.9e-6 (kata), and about 4.5e-17 for the joint probability including every section minimum and the 31-of-38 overall mark. Implementers use the check's result, never the 4e-10 figure, as the expected value.
- R1a content sets `enabled: false`; R1b flips it with kata content.

## Consequences
- Positive: exam design is data; tuning needs no code; guess-proofing is automated.
- Positive: per-section minimums make each section individually guess-proof.
- Positive: the review pass reuses ReviewQueue and Scheduler, so there is no new grading path to keep in parity.
- Positive: the pass state is the list, persisted per answer, so a forced kill resumes correctly.
- Negative: about 8 minutes per attempt by estimate, near the 10 minute median-session counter-metric. [Reasoning]
- Negative: the guess model assumes uniform random guessing; distractor quality matters, and dojo-kun cloze distractors are weaker (only six other lines).
- Negative: unlimited retakes with varied questions allow learning through the exam; acceptable for a study aid (NG-3).
- Negative: the exam cannot ship until kata exist (owner decision, R1b dependency).
- Negative: the dojo-kun section needs 2 cloze variants per line and 4 ordering shuffles in the bank to vary at all.
- Negative: attributing an ordering miss to all steps over-reviews (7 lines for one wrong dojo-kun ordering, up to 8 steps for a kata window). Accepted for simplicity.
- Negative: the pass ignores due dates and the session cap, so reviewing an item early can flatten its interval slightly. Equality is allowed by `docs/architecture.md` section 7.3.
- Negative: excluding short windows shrinks the pool for short kata, and the check fails if the belt cannot fill its ordering count.
- Negative: the per-section item rule needs at least as many distinct source items as item-based questions in the section (20 for white vocabulary).
