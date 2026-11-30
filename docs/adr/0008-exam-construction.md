# ADR-0008: Exam construction

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
The owner chose option C: sections for vocabulary, dojo-kun and kata, per-section minimums, graduation waits for kata. The pass mark, minimums and retake rule are content-defined (FR-041, FR-043). FR-045 asks for a guess-pass probability of at most 1%.

## Decision
- Exam rules live in `belt.yaml`: sections (source, question count, options, minimum percent), overall pass percent, retake rule, `enabled`.
- Proposed white belt defaults: vocabulary 20 questions with 4 options and a 70% minimum; dojo-kun 8 questions (7 cloze plus one ordering) with a 75% minimum; kata 10 questions (6 "move N", 4 ordering of at least 5 steps) with a 70% minimum; overall 80% (31 of 38). Unlimited retakes, no clock cooldown, but the missed items must be reviewed first.
- Questions come from the precomputed pool, selected by the FNV-1a hash with the attempt number.
- The content check computes the exact guess-pass probability by dynamic programming and fails above 1%. Hand calculation: vocabulary section alone is about 3e-5, and the three sections together about 4e-10 (architecture section 8).
- R1a content sets `enabled: false`; R1b flips it with kata content.

## Consequences
- Positive: exam design is data; tuning needs no code; guess-proofing is automated.
- Positive: per-section minimums make each section individually guess-proof.
- Negative: about 8 minutes per attempt by estimate, near the 10 minute median-session counter-metric. [Reasoning]
- Negative: the guess model assumes uniform random guessing; distractor quality matters.
- Negative: unlimited retakes with varied questions allow learning through the exam; acceptable for a study aid (NG-3).
- Negative: the exam cannot ship until kata exist (owner decision, R1b dependency).
