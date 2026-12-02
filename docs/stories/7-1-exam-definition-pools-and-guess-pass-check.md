# Story 7.1: Exam definition, per-type pools and guess-pass check
Status: ready-for-dev

## Story
As a project owner, I want the exam defined in content as sections with question types, checked for pool size and a verified guess-pass limit, so that a bad exam definition never ships and the exam is hard to pass by luck.

## Acceptance Criteria
- AC-1: Given an enabled exam definition whose sections each state `source`, `questions`, `options`, `minPct` and a `types` map (and `minSteps` for ordering types), plus an overall pass percentage and a retake rule, when the content check runs, then it fails and names the section if the `types` counts do not sum to `questions`, and given a section with no `types`, then the vocabulary section of 20 questions spreads 7, 7 and 6 over its three types in listed order; and given the `exam` fixture tree (the `kata` tree with the exam enabled and the White defaults), which this story creates, then `check` and the build pass and each section has a pool of question IDs per type drawn only from the belt's own items, where the exam pool excludes every ordering question with fewer than `minSteps` steps.
- AC-2: Given the `exam` tree with kata section `minSteps` 5, when the pool is built, then no ordering question under 5 steps is in the exam pool, windows of 3 or 4 steps stay in the bank for lessons, the whole-kata ordering (21 steps) is in the pool, and given a synthetic kata shorter than `minSteps`, then it contributes no exam ordering question.
- AC-3: Given a type whose eligible pool (after the `minSteps` exclusion) is smaller than its count, when the content check runs, then it fails and names the section and type; given an eligible pool smaller than twice the count (or fewer than 2 when the count is 1), then it warns; and given the White defaults on the `exam` tree, then it reports no warning (dojo-kun pools of 14 cloze and 4 ordering, kata pools of 42 move N and at least 8 windows of 5 or more steps).
- AC-4: Given a section with fewer distinct source items than item-based questions (for example a vocabulary section of 20 questions over 19 items), when the content check runs, then it fails and names the section, because at most one question per item applies per section across all of its item-based types; and given the White defaults on the `exam` tree, then it passes.
- AC-5: Given the guess-pass probability computed by dynamic programming over per-question probabilities (1 over the option count, and 1 over k factorial for an ordering of k steps, using `minSteps` for kata and 7 for the dojo-kun), the section minimums and the overall mark, when a definition exceeds 1%, then the check fails and names the belt; and given a one-question section with 4 options, then the probability is exactly 0.25, and given Binomial(20, 0.25) with a minimum of 14, then it is within 5% of 2.95e-5.
- AC-6: Given the White defaults (vocabulary 20 questions minimum 14, dojo-kun 8 minimum 6, kata 10 minimum 7, overall 80%) on the `exam` tree, when the check runs, then the joint probability including every section minimum and the 31-of-38 overall mark is below 1e-6 and within 10% of 4.5e-17; and the loose hand figure of about 4e-10 is not asserted anywhere.

## Tasks / Subtasks
- [ ] Extend the schema and the build with exam sections, `types`, `minSteps`, the retake rule and the per-type pools; create the `exam` fixture tree (AC: 1)
- [ ] Apply the `minSteps` exclusion when building the exam pool, with tests for short windows, the whole kata and a kata shorter than `minSteps` (AC: 1, 2)
- [ ] Add the per-type eligible pool rules and the per-section distinct-item rule to the content check (AC: 3, 4)
- [ ] Implement the exact guess-pass dynamic programming in the content tool with tests for the known values and the White joint value (AC: 5, 6)
- [ ] Add seeded bad exam definitions to the bad-content corpus and document the new properties in `docs/content-schema.md` (AC: 1, 3, 4, 5)

## Dev Notes
- Traces: FR-041, FR-043, FR-044, FR-045, SM-2.
- Depends on stories 1.5 (dojo-kun cloze and ordering bank), 4.1 (vector tooling) and 6.2 (kata bank, windows and the `kata` fixture tree). Use synthetic content; the real pool is verified in story 8.1. Composition rules (blank rule, question shapes, types, pool rule, `minSteps` exclusion, per-section item rule) are in architecture section 5.6 and ADR-0008; read them first. Selection, scoring, graduation, `needsMissedReview` and the exam vectors are story 7.2.
- White defaults (content values, not code): pass mark 80% overall (31 of 38); vocabulary 20 questions minimum 14 (`kanji-to-meaning` 7, `romaji-to-meaning` 7, `meaning-to-romaji` 6); dojo-kun 8 (`cloze` 7, `ordering` 1) minimum 6; kata 10 (`move-n` 6, `ordering` 4 with `minSteps` 5) minimum 7; retake unlimited with no clock cooldown and `requireMissedReview: true`.
- Guess-pass values. The hand calculation in the architecture gives about 2.95e-5 for vocabulary alone and a loose upper bound of about 4e-10 overall, because it treats every ordering as a one-in-four guess and ignores the 31-of-38 rule. The exact joint value the tool computes is about 4.5e-17 (sections about 2.951e-5, 1.3e-3 and 9.9e-6). The tool's dynamic programming result is authoritative. If it differs from 4.5e-17 by more than 10%, re-derive the three section values by hand before changing either, and record the outcome in the Dev Agent Record. Windows below `minSteps` are not in the pool, so they never enter the model.
- Pool rule is per type over the eligible pool: at least twice the type's count, at least 2 for a count of 1. The dojo-kun pool is 14 cloze (2 variants per line) and 4 ordering shuffles, which is why the section varies between attempts.
- The per-section item rule needs at least as many distinct source items as item-based questions in a section (20 for White vocabulary). Ordering questions have no item and are exempt.
- A kata section needs the kata bank, so real exams cannot be enabled before story 6.1 content exists. R1a content keeps `exam.enabled: false`.
- An exam of 38 questions takes about 8 minutes; counts are content values and can shrink.
- Add the `exam` tree to `spec/fixtures/README.md` and regenerate the packages with `make fixtures`.

### References
- [Source: docs/prd.md#FR-041]
- [Source: docs/prd.md#FR-045]
- [Source: docs/prd.md#FR-043]
- [Source: docs/architecture.md#5.2 The content check]
- [Source: docs/architecture.md#5.6 Cloze and exam composition]
- [Source: docs/architecture.md#8. Exam construction]
- [Source: docs/adr/0008-exam-construction.md]
- [Source: openspec/changes/white-belt-release-1/specs/belt-exam/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
