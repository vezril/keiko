# Keiko epics, release 1 (white belt)

Source: `docs/prd.md` (draft 0.2, section 7 overrides), `docs/architecture.md` (revision 1.1, revised after readiness rounds 1 to 3), `docs/adr/`, and the change `openspec/changes/white-belt-release-1/`. Stories live in `docs/stories/`. The sequenced checklist is `openspec/changes/white-belt-release-1/tasks.md`; every task there names its story.

Milestones: R1a is the study loop (vocabulary, dojo-kun, lessons, review, progress, offline) on web and iOS, with the parity suite, the web deploy and a TestFlight pilot. R1b adds kata, the mixed exam, graduation to orange and the App Store release.

| Epic | Goal | Milestone | Stories |
|---|---|---|---|
| E1 Content foundation | A repository, CI and a content toolchain (schema, check, release gates, compiled package, exercise bank) so that content is data and bad data never ships | R1a | 1.1 to 1.5 |
| E2 Web study loop | A student can learn, review and keep progress on the web, offline | R1a | 2.1 to 2.6 |
| E3 iOS study loop | The same study loop on native iOS, matching web | R1a | 3.1 to 3.5 |
| E4 Parity and delivery | Conformance vectors, shared acceptance scenarios with a web and an iOS runner, the web deploy and the TestFlight pilot build | R1a | 4.1 to 4.6 |
| E5 White belt content | Owner-supplied, verified white belt vocabulary and dojo-kun content | R1a | 5.1, 5.2 |
| E6 Kata | Owner-supplied kata content and kata practice on both platforms | R1b | 6.1 to 6.3 |
| E7 Exam and graduation | The mixed exam, guess-proof check, graduation and the orange "content coming" state on both platforms | R1b | 7.1 to 7.4 |
| E8 R1b release | Full acceptance on both platforms with real content, then App Store submission | R1b | 8.1, 8.2 |

33 stories in total.

## Story map

| Story | Title | Depends on |
|---|---|---|
| 1.1 | Repo scaffold, CI and repository hygiene | none |
| 1.2 | Content schema, structural check and the fixture family | 1.1 |
| 1.3 | Release checks, ID ledger and provenance gate | 1.2 |
| 1.4 | Content build: package, version hash, lessons and SRS settings | 1.2, 1.3 |
| 1.5 | Exercise bank: vocabulary and dojo-kun questions, distractors and practice sequences | 1.4 |
| 2.1 | Web: content load, home, local progress and module unlock | 1.4 |
| 2.2 | Web: lessons with vocabulary and dojo-kun exercises | 1.5, 2.1 |
| 2.3 | Web: scheduler and review queue | 2.1, 2.2 |
| 2.4 | Web: review screens | 2.2, 2.3 |
| 2.5 | Web: progress safety | 2.1, 2.2 |
| 2.6 | Web: offline operation and privacy fitness checks | 2.1 to 2.5 |
| 3.1 | iOS: home, local progress, module unlock and bundled content | 1.4 |
| 3.2 | iOS: lessons with vocabulary and dojo-kun exercises | 1.5, 3.1 |
| 3.3 | iOS: scheduler and review queue against the vectors | 3.1, 3.2, 4.1 |
| 3.4 | iOS: review screens | 3.3 |
| 3.5 | iOS: progress safety | 3.1, 4.1 |
| 4.1 | Conformance vectors for SRS, selection, migration and import | 2.3, 2.5 |
| 4.2 | Scenario format, compiler and web runner | 2.1 to 2.6 |
| 4.3 | Web accessibility audit and FR coverage report | 2.2, 2.4, 4.2 |
| 4.4 | iOS acceptance runner (XCUITest) | 3.1 to 3.5, 4.2, 4.3 |
| 4.5 | Web deploy to GitHub Pages and parity release gates | 2.6, 4.2, 4.3, 4.4 |
| 4.6 | TestFlight pilot build | 3.1 to 3.5, 4.4, 4.5 |
| 5.1 | White belt vocabulary content (owner) | none (owner supply) |
| 5.2 | Dojo-kun content (owner) | none (owner supply) |
| 6.1 | Kata content (owner) | none (owner supply) |
| 6.2 | Kata exercises: build and web | 1.5, 2.2, 2.3, 2.4, 4.1 |
| 6.3 | Kata exercises on iOS | 3.2, 3.3, 3.4, 6.2 |
| 7.1 | Exam definition, per-type pools and guess-pass check | 1.5, 4.1, 6.2 |
| 7.2 | Exam selection, scoring, graduation decision and vectors (including `needsMissedReview`) | 4.1, 7.1 |
| 7.3 | Web: exam, missed-item review pass, graduation and the orange state | 2.5, 6.2, 7.2 |
| 7.4 | iOS: exam, missed-item review pass, graduation and the orange state | 3.3, 3.4, 6.3, 7.2, 7.3 |
| 8.1 | R1b acceptance and release readiness | 5.1, 5.2, 6.1, 6.2, 6.3, 7.1 to 7.4, 4.2 to 4.5 |
| 8.2 | App Store submission | 8.1, 4.6 |

## Synthetic fixture family (defined in story 1.2)

Code stories never use real syllabus data. They use these trees under `spec/fixtures/content/`, and progress fixtures under `spec/fixtures/progress/<package>/`, where the directory names the package the fixture pairs with.

| Tree | Content | Created by |
|---|---|---|
| `base` | White: 4 vocabulary modules (9, 10, 20, 21 entries; 60 in total) then a 7-line dojo-kun module; Orange empty; exam disabled | 1.2 |
| `two-belt` | `base` plus an Orange vocabulary module of 6 entries in lessons of 3 and 3 | 1.2 |
| `kata` | `base` plus a 21-step kata module | 6.2 |
| `exam` | `kata` with the exam enabled and the White defaults | 7.1 |

Owner-supplied content dependencies (code stories use synthetic fixtures and are never blocked by these):
- Story 5.1: the white belt vocabulary list (which entries), French for every entry, confirmation of every "less sure" term.
- Story 5.2: the dojo-kun English text, the canonical dojo variant for lines 3 and 4, a ruling on the French wording.
- Story 6.1: Taikyoku Sono Ichi and Ni as corrected ordered steps, with the step granularity rule.
- Stories 4.6 and 8.2: Apple Developer Program enrolment and App Store Connect access.

## Open questions

1. Practice sequence length (planner decision, story 1.5): 2 questions per vocabulary item, so a 5-item lesson has 10 questions, with types rotated per item so every lesson of 3 or more items covers all three types (story 1.5 AC-6); a kata lesson has 2 move N questions per step plus 1 window ordering (story 6.2 AC-2). The architecture is silent; confirm.
2. Dojo-kun English is required by the content check (overrides a PRD working assumption). Owner to confirm.

Owner working assumptions (owner to confirm; stories build on them): a missed exam ordering question adds all of its steps' items to `needsMissedReview` (kata window steps, or all 7 dojo-kun lines); the review pass before a retake is graded as normal SRS review; dojo-kun English stays required in content. `needsMissedReview` and the review pass are defined in architecture section 8.1 (stories 7.2 to 7.4).
