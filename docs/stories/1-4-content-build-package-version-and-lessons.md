# Story 1.4: Content build: package, version hash, lessons and SRS settings
Status: ready-for-dev

## Story
As a project owner, I want one build that turns the content files into a single versioned package with its lessons and scheduling settings, so that both apps consume identical content and a new belt needs no code change.

## Acceptance Criteria
- AC-1: Given the `base` fixture tree, when `tools/content build` runs, then it writes one JSON file `build/keiko-content.json` with `format: keiko-content`, `schemaVersion: 1`, a `contentVersion`, an `srs` block, and keyed maps for belts, modules, items, kata, requirements, lessons, bank and exam, where `bank` is empty until story 1.5 and `kata` and `exam` are present but empty or disabled.
- AC-2: Given the same content built twice, when the two packages are compared, then the `contentVersion` (first 12 hex characters of SHA-256 over the canonical JSON excluding that field) is identical, and when one character of one entry changes, then it differs.
- AC-3: Given the FNV-1a 32-bit hash over UTF-8 bytes, when it hashes the empty string, `a` and `foobar`, then the results are `0x811c9dc5`, `0xe40c292c` and `0xbf9cf968`.
- AC-4: Given the `base` and `two-belt` trees, when lessons are built, then the 9-entry and 10-entry modules give lessons of 5 and 4, and 5 and 5, the 20-entry module gives 7, 7 and 6, the 21-entry module gives 7, 7 and 7, the Orange module follows its explicit lists of 3 and 3, and each lesson lists its item IDs in authored order with an empty `practice` list that story 1.5 fills.
- AC-5: Given a copy of the `two-belt` tree with a synthetic Blue belt added only as files, when the package is rebuilt, then Blue appears after Orange with its modules and lessons, and the diff of the change shows content paths only.
- AC-6: Given the package, when its size is measured, then the build fails above 5 MB, and given content that fails `check`, when the build runs, then no package is written.
- AC-7: Given `content/srs.yaml`, when the build runs, then the `srs` block carries `algorithm: fsrs-6`, `requestRetention: 0.9`, `maximumInterval: 365`, `enableFuzz: false`, `enableShortTerm: false`, empty `learningSteps` and `relearningSteps` and 21 weights, the package carries the retired-ID map from the ledger, and `check` fails and names the setting when short-term scheduling is on, a steps list is not empty or the weights are not 21 numbers.
- AC-8: Given each tree in `spec/fixtures/content/`, when `make fixtures` runs, then the compiled package is written to `spec/fixtures/packages/<tree>/keiko-content.json`, and `make fixtures --check` fails when a checked-in package is stale.

## Tasks / Subtasks
- [ ] Implement normalisation to the package shape, the canonical JSON writer and the `contentVersion` hash (AC: 1, 2)
- [ ] Implement FNV-1a 32-bit with the three known test values and a UTF-8 case (AC: 3)
- [ ] Implement lesson splitting with the override and the `lessons` map (AC: 4)
- [ ] Add the Blue belt content-only-diff test (AC: 5)
- [ ] Add the size gate and the refuse-on-check-failure behaviour (AC: 6)
- [ ] Write `content/srs.yaml`, the `srs` block, the retired map and the srs checks in `check` (AC: 7)
- [ ] Add `make fixtures` and `make fixtures --check` and commit the compiled fixture packages (AC: 8)

## Dev Notes
- Traces: FR-010, FR-070, FR-073, NFR-002, SM-5.
- Depends on stories 1.2 and 1.3. The exercise bank and the lesson practice sequences are story 1.5, so this story leaves `bank` empty and each lesson's `practice` empty. `schemaVersion` 1 reserves the `kata` and `exam` keys (empty or disabled is valid), so R1b needs no package migration.
- This is the single implementation of everything precomputable; the apps only select and grade. No runtime randomness anywhere.
- Lesson split: `ceil(n / 8)` lessons with sizes as even as possible (20 gives 7, 7, 6). An explicit `lessons:` list overrides it.
- `content/srs.yaml` is authored once: `algorithm: fsrs-6`, `requestRetention: 0.9`, `maximumInterval: 365`, `enableFuzz: false`, `enableShortTerm: false`, `learningSteps: []`, `relearningSteps: []` and the 21 FSRS-6 weights. The weights are not in this repository yet: take them from the pinned reference library's FSRS-6 preset (a development dependency of the content tool is fine for this one step) or from its documented defaults, and write a comment naming the source and the version. The scheduler stories (2.3 and 3.3) pass every one of these values explicitly to their library and never rely on a library default.
- The compiled fixture packages are committed so the iOS tests, which do not run Node, bundle the same JSON the web tests use. They are regenerated only by `make fixtures`.
- Package schema changes need `schemaVersion` handling: an app refuses a newer `schemaVersion` and keeps its bundled package.
- Keep the package small: size is checked here; the bank adds the bulk, and story 1.5 re-checks the size at 150 entries.

### References
- [Source: docs/prd.md#FR-070]
- [Source: docs/prd.md#FR-010]
- [Source: docs/prd.md#NFR-002]
- [Source: docs/architecture.md#5.3 The build]
- [Source: docs/architecture.md#6.3 Selection hash]
- [Source: docs/architecture.md#5.5 Adding a new belt]
- [Source: docs/architecture.md#7.1 Whole-day intervals]
- [Source: docs/adr/0004-content-format-and-pipeline.md]
- [Source: docs/adr/0005-srs-algorithm.md]
- [Source: openspec/changes/white-belt-release-1/design.md#Decisions]

## Dev Agent Record
- Model used:
- Debug log:
- Completion notes:
- File list:
