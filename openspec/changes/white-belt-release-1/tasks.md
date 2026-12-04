# Tasks: white-belt-release-1

Rules:
- Work the list in order. Each task is one story; its title starts with the story ID and the story file holds the acceptance criteria. Task numbers are phase positions, not story numbers, so always go by the story ID in the title.
- A task marked BLOCKED waits on the owner. Skip it and continue with the next unblocked task; a blocked task never stops the sequence. Code stories use the synthetic fixtures until the blocked content arrives.
- A task that depends on blocked content (Story 8.1) stays open until that content exists; do the rest of it and leave it unchecked.

**Scope change 2026-12-02 (owner): iOS is deferred and the web PWA is the MVP.** Phase 4 (iOS) is deferred wholesale, and the parity half of phase 3 and phase 5 with it, because conformance vectors and a second runner exist to keep two native implementations in sync. See `docs/decisions.md`. Deferred tasks are marked `[-]`, not unchecked, so they are not mistaken for pending work in the current milestone.

## 1. R1a Foundation and content tooling (epic E1)

- [x] 1.1 Story 1.1: Repo scaffold, CI and repository hygiene (docs/stories/1-1-repo-scaffold-and-ci.md)
      Done except the iOS half: no Xcode project, no `KeikoCore`, no `make ios-test` (deferred with E3). `make test` covers the content tool and the web suite. The dependency allow-list check covers web only.
- [x] 1.2 Story 1.2: Content schema, structural check, seeded-error corpus and the fixture family (docs/stories/1-2-content-schema-and-structural-check.md)
      Seeded-error corpus is `tools/content/test/check.test.ts` (42 cases). The fixture family (`base`, `two-belt`, `kata`, `exam`) is defined in `tools/content/src/fixtures.ts` and compiled to `build/fixtures/*.json` by `make fixtures`, shared by the tool's tests and the web suite. Generated rather than committed, so a fixture cannot go stale, and kept out of `web/public/` so test data never ships.
- [x] 1.3 Story 1.3: Release checks, ID ledger and provenance gate (docs/stories/1-3-release-checks-and-id-ledger.md)
      `--release` blocks unverified entries without a waiver; the ledger gate catches an unrecorded, reused, retired or silently dropped ID. `ledger --write` maintains it.
- [x] 1.4 Story 1.4: Content build: package, version hash, lessons, SRS settings and fixture packages (docs/stories/1-4-content-build-package-version-and-lessons.md)
- [x] 1.5 Story 1.5: Exercise bank: vocabulary and dojo-kun questions, distractors, practice sequences (docs/stories/1-5-exercise-bank-vocabulary-and-dojo-kun.md)
      Kata question types (`move-n`, window ordering) are implemented and tested too, so story 6.2 is content-only on the build side.

## 2. R1a Web study loop (epic E2)

- [x] 2.1 Story 2.1: Web content load, home, local progress and module unlock (docs/stories/2-1-web-home-progress-and-module-unlock.md)
- [x] 2.2 Story 2.2: Web lessons with vocabulary and dojo-kun exercises (docs/stories/2-2-web-lessons-vocabulary-and-dojo-kun.md)
- [x] 2.3 Story 2.3: Web scheduler and review queue (docs/stories/2-3-web-scheduler-and-review-queue.md)
- [x] 2.4 Story 2.4: Web review screens, filter, session size and weak items (docs/stories/2-4-web-review-screens.md)
      Session size and the weakest-first ordering are implemented; a per-belt filter is in `buildQueue` but has no UI control yet, because release 1 has one belt with content so it would filter nothing.
- [x] 2.5 Story 2.5: Web progress safety, migration, export, import, reset (docs/stories/2-5-web-progress-safety-migration-export-import-reset.md)
      Also closes FR-015 (an interrupted lesson resumes) and fixes a real defect found with it: review answers were applied only on session completion, so a forced kill discarded them all, against NFR-050. Scheduling is now per answer. See `docs/decisions.md`.
- [x] 2.6 Story 2.6: Web offline operation and privacy fitness checks (docs/stories/2-6-web-offline-operation.md)
      Service worker precaches the app and the syllabus; the deploy workflow fails if the syllabus is missing from the bundle. The privacy check is the dependency allow-list plus the absence of any cross-origin request.

## 3. R1a Parity contract (epic E4, first half)

- [-] 3.1 Story 4.1: Conformance vectors for SRS, selection, migration and import — DEFERRED with iOS. The properties the vectors were to assert are covered as executable tests in `web/src/core/scheduler.test.ts` and `loop.test.ts`. Generating language-neutral vector files is the first task when iOS resumes.
- [-] 3.2 Story 4.2: Scenario format, compiler and the web runner — DEFERRED with iOS. The web app is driven end to end by `web/src/app/App.test.tsx` instead; a shared scenario format only pays for itself with a second runner.
- [x] 3.3 Story 4.3: Web accessibility audit and FR coverage report (docs/stories/4-3-web-accessibility-audit-and-fr-coverage.md)
      AC-1: axe-core over 15 screens and states, no serious or critical WCAG 2.2 A/AA violation; contrast computed from the shipped palette across 20 pairs, since jsdom has no layout for axe to measure. AC-2: every exercise type completed with the keyboard alone, ordering included. AC-3: every exercise completed under reduced motion, and no animation driven from JavaScript. AC-4: `make coverage` writes `docs/coverage.md` and fails on a requirement with no test and no stated reason, and on a stale exemption; wired into CI as its own job. Found and fixed two real defects (an unlabelled file input, a 1.53:1 control border). **A VoiceOver pass on a real iPhone is still owed before the pilot**; the limits are listed in `docs/accessibility.md`.

## 4. R1a iOS study loop (epic E3) — DEFERRED

- [-] 4.1 Story 3.1: iOS home, local progress, module unlock and bundled offline content
- [-] 4.2 Story 3.2: iOS lessons with vocabulary and dojo-kun exercises
- [-] 4.3 Story 3.3: iOS scheduler and review queue against the vectors
- [-] 4.4 Story 3.4: iOS review screens
- [-] 4.5 Story 3.5: iOS progress safety, migration, export, import, reset
- [-] 4.6 Story 4.4: iOS acceptance runner (XCUITest)

## 5. R1a Delivery and pilot (epic E4, second half)

- [x] 5.1 Story 4.5: Web deploy to GitHub Pages and parity release gates (docs/stories/4-5-web-deploy-and-parity-release-gates.md)
      `.github/workflows/deploy.yml` builds, tests, scans and publishes `web/dist`, and refuses to publish a build whose syllabus is missing from the bundle. The equal-`contentVersion` parity gate is moot with one platform and returns with iOS. **Needs the owner to enable Pages (Settings → Pages → Source: GitHub Actions) and has not been pushed.**
- [-] 5.2 Story 4.6: TestFlight pilot build — DROPPED by the owner in favour of the installable web app.

## 6. R1a Owner-supplied white belt content (epic E5)

- [x] 6.1 Story 5.1: White belt vocabulary content (docs/stories/5-1-white-belt-vocabulary-content.md)
      Owner supplied 33 romaji terms plus the parts-before-compounds rule; authored as 48 entries across 7 modules. **Every entry is `unverified`:** kanji, English and French are drafted and need the owner's correction pass, and the romaji spellings `sichi`/`shichi` and `jyuu`/`juu` need a ruling. Release builds are blocked until then.
- [ ] 6.2 Story 5.2: Dojo-kun content, BLOCKED on the owner's English text and variant ruling (docs/stories/5-2-dojo-kun-content.md)
      Seven lines of Latin placeholder are in place so the cloze, ordering and review paths are built and tested. The real text, the canonical variant for lines 3 and 4, and the French wording are still needed.

## 7. R1b Kata (epic E6)

- [ ] 7.1 Story 6.1: Kata content for Taikyoku Sono Ichi and Ni, BLOCKED on the owner (docs/stories/6-1-kata-content.md)
      The owner named both kata but will supply the step sequences later.
- [x] 7.2 Story 6.2: Kata exercises, build and web (docs/stories/6-2-kata-exercises-build-and-web.md)
      Build side complete: the kata schema and its check rules, `move-n` variants, whole-kata and 3-to-8-step window orderings with non-identity shuffles, and the `minSteps` exam-pool exclusion. Web side renders kata steps and ordering questions, exercised through the exam UI tests. Against the `kata` and `exam` fixtures until story 6.1 lands.
- [-] 7.3 Story 6.3: Kata exercises on iOS — DEFERRED with iOS.

## 8. R1b Exam, graduation and release (epics E7 and E8)

- [x] 8.1 Story 7.1: Exam definition, per-type pools and guess-pass check (docs/stories/7-1-exam-definition-pools-and-guess-pass-check.md)
      Section schema, per-type counts, pool precomputation, the `minSteps` exclusion, the pool and distinct-item rules, and the guess-pass gate. The check's exact DP agrees with the architecture's independently-derived 4.5e-17 (computed 4.538e-17, every section figure matching) and fails a weak definition at 93.75%. Verified against the `exam` fixture; re-verify against the real pool when the kata land.
- [x] 8.2 Story 7.2: Exam selection, scoring, graduation decision and `needsMissedReview` (docs/stories/7-2-exam-selection-scoring-and-vectors.md)
      `web/src/core/exam.ts`: per-attempt hash selection with the one-question-per-item-per-section and distinct-window-start rules, section and overall scoring, the `needsMissedReview` derivation, retake gating and graduation. 39 tests against the `exam` fixture. The language-neutral vector files are deferred with iOS.
- [x] 8.3 Story 7.3: Web exam, missed-item review pass, graduation and the orange "content coming" state (docs/stories/7-3-web-exam-graduation-and-orange-state.md)
      Exam intro, the attempt itself (no per-question feedback), a result screen that says why it failed, the missed-item review pass gating the retake, the graduation screen and the orange "no content yet" state. 9 UI tests drive it end to end: fail, review the missed items, retake, pass, graduate.
- [-] 8.4 Story 7.4: iOS exam, missed-item review pass, graduation and the orange state — DEFERRED with iOS.
- [ ] 8.5 Story 8.1: R1b acceptance and release readiness, needs the content from Stories 5.1, 5.2 and 6.1 (docs/stories/8-1-r1b-acceptance-and-release-readiness.md)
- [-] 8.6 Story 8.2: App Store submission — DEFERRED with iOS.

## Where the milestone stands

R1a (the study loop on the web) is complete. R1b is complete in code: kata
exercises, the exam, the missed-item review pass and graduation are built and
tested against the synthetic `kata` and `exam` fixtures. What remains is not
code: the owner's vocabulary correction pass, the dojo-kun text and the kata
steps, after which white's `exam.enabled` flips to true with no code change.

## What the owner needs to do next

1. **Correct the vocabulary** (`content/entries/vocab/*.yaml`): check the kanji, English and French on all 48 entries, rule on `sichi`/`shichi` and `jyuu`/`juu`, then change `verification: unverified` to `verified`. Until this is done no release build can be produced.
2. **Supply the dojo-kun** (story 5.2) to replace the Latin placeholder.
3. **Supply the kata steps** for Taikyoku Sono Ichi and Ni (story 6.1), which unblocks the exam and graduation.
4. **Enable GitHub Pages** (Settings → Pages → Source: GitHub Actions) so the deploy workflow can publish.
