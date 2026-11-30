# Keiko epics, release 1 (white belt)

Source: `docs/prd.md` (draft 0.2, section 7 overrides), `docs/architecture.md`, `docs/adr/`, and the change `openspec/changes/white-belt-release-1/`. Stories live in `docs/stories/`. The sequenced checklist is `openspec/changes/white-belt-release-1/tasks.md`.

Milestones: R1a is the study loop (vocabulary, dojo-kun, lessons, review, progress, offline) on web and iOS, with the parity suite, the web deploy and a TestFlight pilot. R1b adds kata, the mixed exam, graduation to orange and the App Store release.

| Epic | Goal | Milestone | Stories |
|---|---|---|---|
| E1 Content foundation | A repository, CI and a content toolchain (schema, check, release gates, compiled package) so that content is data and bad data never ships | R1a | 1.1 to 1.4 |
| E2 Web study loop | A student can learn, review and keep progress on the web, offline | R1a | 2.1 to 2.5 |
| E3 iOS study loop | The same study loop on native iOS, matching web | R1a | 3.1 to 3.4 |
| E4 Parity and delivery | Conformance vectors, shared acceptance scenarios with a web and an iOS runner, the web deploy and the TestFlight pilot build | R1a | 4.1 to 4.5 |
| E5 White belt content | Owner-supplied, verified white belt vocabulary and dojo-kun content | R1a | 5.1, 5.2 |
| E6 Kata | Owner-supplied kata content and kata practice on both platforms | R1b | 6.1 to 6.3 |
| E7 Exam and graduation | The mixed exam, guess-proof check, graduation and the orange "content coming" state on both platforms | R1b | 7.1 to 7.3 |
| E8 R1b release | Full acceptance on both platforms with real content, then App Store submission | R1b | 8.1, 8.2 |

Owner-supplied content dependencies (code stories use synthetic fixtures and are never blocked by these):
- Story 5.1: the white belt vocabulary list (which entries), French for every entry, confirmation of every "less sure" term.
- Story 5.2: the dojo-kun English text, the canonical dojo variant for lines 3 and 4, a ruling on the French wording.
- Story 6.1: Taikyoku Sono Ichi and Ni as corrected ordered steps, with the step granularity rule.
- Stories 4.5 and 8.2: Apple Developer Program enrolment and App Store Connect access.
