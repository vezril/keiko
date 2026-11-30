# ADR-0008: Exam construction

- Status: Accepted (owner approved 2026-11-30); amended 2026-11-30 after readiness round 1 (composition and exact guess-pass value)
- Date: 2026-11-30

## Context
The owner chose option C: sections for vocabulary, dojo-kun and kata, per-section minimums, graduation waits for kata. The pass mark, minimums and retake rule are content-defined (FR-041, FR-043). FR-045 asks for a guess-pass probability of at most 1%.

## Decision
- Exam rules live in `belt.yaml`: sections (source, question count, `types` mix, options, minimum percent, `minSteps` for ordering), overall pass percent, retake rule, `enabled`.
- Proposed white belt defaults: vocabulary 20 questions with 4 options and a 70% minimum (kanji-to-meaning 7, romaji-to-meaning 7, meaning-to-romaji 6); dojo-kun 8 questions (`cloze` 7, `ordering` 1) with a 75% minimum; kata 10 questions (`move-n` 6, `ordering` 4 of at least 5 steps) with a 70% minimum; overall 80% (31 of 38). Unlimited retakes, no clock cooldown, but the missed items must be reviewed first.
- Composition (blank rule, distractor rule, question shapes, per-type selection and pool rule) is defined once in `docs/architecture.md` section 5.6. An ordering question scores all or nothing and never grades SRS.
- Questions come from the precomputed pool, selected per section and type by the FNV-1a hash with the attempt number.
- The pool warning is per type: at least 2 times the type's count, and at least 2 for a count of 1. The dojo-kun pool is 14 cloze (2 variants per line) and 4 ordering shuffles, so it satisfies the rule and its questions vary between attempts.
- The content check computes the exact guess-pass probability by dynamic programming and fails above 1%.
- **Guess-pass values.** The earlier hand figure of about 4e-10 is a loose upper bound: it treats every ordering question as a one-in-four guess and ignores the overall mark. The exact values are about 2.951e-5 (vocabulary), 1.3e-3 (dojo-kun), 9.9e-6 (kata), and about 4.5e-17 for the joint probability including every section minimum and the 31-of-38 overall mark. Implementers use the check's result, never the 4e-10 figure, as the expected value.
- R1a content sets `enabled: false`; R1b flips it with kata content.

## Consequences
- Positive: exam design is data; tuning needs no code; guess-proofing is automated.
- Positive: per-section minimums make each section individually guess-proof.
- Negative: about 8 minutes per attempt by estimate, near the 10 minute median-session counter-metric. [Reasoning]
- Negative: the guess model assumes uniform random guessing; distractor quality matters, and dojo-kun cloze distractors are weaker (only six other lines).
- Negative: unlimited retakes with varied questions allow learning through the exam; acceptable for a study aid (NG-3).
- Negative: the exam cannot ship until kata exist (owner decision, R1b dependency).
- Negative: the dojo-kun section needs 2 cloze variants per line and 4 ordering shuffles in the bank to vary at all.
