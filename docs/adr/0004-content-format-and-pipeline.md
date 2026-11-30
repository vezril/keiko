# ADR-0004: Content format and pipeline

- Status: Accepted (owner approved 2026-11-30); amended 2026-11-30 after readiness round 1 (cloze and SRS configuration)
- Date: 2026-11-30

## Context
Content (belts, modules, entries, dojo-kun, kata, exam rules) lives in this public repo (resolved OPEN-03), is authored by the owner without reading code (FR-072), and must feed both apps from a single source (FR-073). Adding a belt must need no code change (FR-070). Source notes have duplicates, homonyms, blank French, uncertain terms (PRD notes).

## Decision
- Author in YAML (comments allowed, readable diffs). Validate with JSON Schema plus semantic rules in a TypeScript CLI (`tools/content`): `check`, `build`, `release`.
- Compile to **one JSON package** `keiko-content.json` with `format`, `schemaVersion`, and a hash `contentVersion`. The apps read only this JSON.
- Precompute lessons, the exercise bank, cloze blanks and distractors, kata windows and the exam pool in the build (single implementation).
- The exercise bank follows the composition rules in `docs/architecture.md` section 5.6: a deterministic cloze blank rule on the dojo-kun `romaji` text (longest token of 3 or more letters, second longest for variant 2), distractors from the other lines' tokens ranked by FNV-1a, a question shape that supports text options (`optionKind: "text"`), a `gradedItem` per question (`null` for ordering questions, which never grade SRS), and exam sections with a `types` mix.
- SRS parameters are authored in `content/srs.yaml` and copied into the package `srs` block, including `enableShortTerm: false` and empty learning and relearning steps (ADR-0005).
- Stable opaque IDs with an `id-ledger.yaml` enforced in CI; retired IDs may carry `replacedBy`.
- All text fields must be strings (guards the YAML `no`/`on` boolean trap in romaji). Unverified entries fail the release check unless waived (FR-004). Provenance flag blocks third-party text (C-2).
- Belt order, names, colours, categories, and exam rules are data.

## Consequences
- Positive: one authoring path, one artifact, no YAML parser in the apps; adding a belt is a content-only diff.
- Positive: the check is the safety net for owner edits.
- Negative: a build step stands between a content edit and a running app; content errors are caught late if the owner does not run the check locally (mitigated by CI on pull requests).
- Negative: the precomputed bank grows the package; at about 150 entries this stays far under the 5 MB cap (NFR-002). [Reasoning: size estimate]
- Negative: new module or exercise types are code changes, not content.
- Negative: dojo-kun cloze distractors come from only six other lines, so they are weaker than same-category vocabulary distractors; authors can override per entry.
