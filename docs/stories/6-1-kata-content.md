# Story 6.1: Kata content for Taikyoku Sono Ichi and Ni (owner-supplied)
Status: blocked: awaiting the owner's corrected kata steps

## Story
As a white belt student, I want the white belt kata as clear ordered steps in English and French, so that I can memorize the correct sequence.

## Acceptance Criteria
- AC-1: Given the owner-supplied steps, when the kata files are authored under `content/entries/kata/`, then each kata has a stable ID and an ordered list of steps with stable IDs, a contiguous index, instruction text in English and French and, where applicable, structured parts (stance, technique, direction, kiai flag), and `tools/content check` passes.
- AC-2: Given the step granularity rule the owner chose, when the steps are authored, then every step follows it and the rule is recorded in `docs/content-schema.md`.
- AC-3: Given the authored steps, when they are reviewed, then no step contains the typos or stray characters of the source note, and every technique name matches the vocabulary entry IDs it refers to.
- AC-4: Given every step, when `tools/content release` runs, then each step is `verification: verified` with `provenance: owner`, and no text comes from an external web page or video description.
- AC-5: Given the white belt `belt.yaml`, when the kata modules are added, then each kata module comes after every vocabulary and dojo-kun module, and each kata module has at least 3 steps.
- AC-6: Given the new IDs, when the release check runs, then they are in `content/id-ledger.yaml`.

## Tasks / Subtasks
- [ ] Receive the owner's corrected steps for Taikyoku Sono Ichi and Ni and the granularity ruling (AC: 1, 2, 3)
- [ ] Author the kata files and the kata modules in the white belt, linking techniques to vocabulary entries (AC: 1, 3, 5)
- [ ] Record the granularity rule in the schema document (AC: 2)
- [ ] Run the check and release check and fix every report (AC: 4)
- [ ] Add the IDs to the ledger (AC: 6)

## Dev Notes
- Traces: FR-006, FR-004, FR-007, FR-017, SM-1.
- Owner dependency (critical path for R1b graduation): corrected, owner-authored kata steps. The PRD's source note only has the Gekisai Dai kata with its typos and uneven granularity (PRD "Notes on source content", items 2, 12, 13, 14); the notes for Taikyoku Sono Ichi and Ni, which are the white belt kata, are not in the notes folder. Treat this story as authoring from the owner's supply, not as a correction of an existing file.
- Step granularity (one movement, one count or one numbered line, with sub-parts inside) is a decision for the owner (OPEN-11). The working assumption is one step per numbered line of the dojo's description.
- Do not copy text that comes from an external web page or video the source note cites (C-2, OPEN-06); the owner must confirm every sentence is original.
- Code stories use the synthetic kata fixture and are never blocked by this story.

### References
- [Source: docs/prd.md#FR-006]
- [Source: docs/prd.md#OPEN-11]
- [Source: docs/prd.md#OPEN-06]
- [Source: docs/prd.md#Notes on source content]
- [Source: docs/architecture.md#6.1 Stable IDs]
- [Source: openspec/changes/white-belt-release-1/specs/content-model/spec.md]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
