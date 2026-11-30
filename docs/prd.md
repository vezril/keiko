# Keiko PRD / SRS (draft 0.2)

Phase 2 (Planning). Built from `docs/product-brief.md` (authoritative on decisions), `openspec/config.yaml`, and the owner's notes (read only). No live interview was possible, so every gap is an explicit **OPEN** item and nothing is invented. Text tagged **[Reasoning]** is my own inference, not a source fact or owner decision. Priorities use MoSCoW (M/S/C/W) and apply to release 1 unless stated.

---

## 1. Vision, goals, non-goals, users, metrics

### 1.1 Vision
Students at the Centre Lamarre dojo learn the vocabulary, dojo-kun and kata for each belt through short lessons and spaced repetition (SRS). They progress belt by belt, white belt first. The app is a study aid for the dojo's own syllabus. It does not replace the dojo's grading.

### 1.2 Goals
- G-1. A white belt student can learn every white belt vocabulary entry, the dojo-kun and (in the later milestone) the white belt kata, using only the app.
- G-2. A student retains what they learned, through SRS review that also covers earlier belts.
- G-3. A student can demonstrate readiness with an in-app exam and graduate to orange.
- G-4. The owner can add a new belt's content without changing application code.
- G-5. Web and iOS behave the same, and the app works with no network.
- G-6. The app collects no personal data and needs no account.

### 1.3 Non-goals (release 1)
- NG-1. Belts after orange (blue to shodan). Release 1 ships the white belt only, plus the graduation into orange.
- NG-2. Video, audio recordings, or animated kata demonstrations. Kata are ordered-step quizzes.
- NG-3. Replacing the sensei or the real grading. The in-app belt confers no real rank (see OPEN-09).
- NG-4. Accounts, social features, leaderboards, chat, or any server-held user data (unless OPEN-04 forces it).
- NG-5. Content copied from other apps or organizations (see C-2).
- NG-6. Kumite, tameshiwari, and competition rules content (the vocabulary note holds competition terms; they are not white belt scope unless the owner says so, OPEN-02).
- NG-7. Android and any platform other than web and native iOS.
- NG-8. Monetization, ads, and in-app purchases. **[Reasoning]** Nothing in the inputs mentions them; confirm in OPEN-12.
- NG-9. An authoring GUI. Authoring is by content files and a validation check (FR-070 to FR-073).

### 1.4 Users and jobs-to-be-done
| ID | User | Job to be done |
|---|---|---|
| U-1 | Dojo student, white belt upward (primary) | "When I have a grading coming, help me memorize the terms, dojo-kun and kata order in short sessions so I walk in confident." |
| U-2 | Student who has already graduated in-app | "Keep earlier belts fresh while I learn new ones." |
| U-3 | Owner and content author (secondary) | "Add and correct dojo content quickly and safely, and review milestones." |

OPEN-07 covers whether students include children (age affects privacy obligations and UI language).

### 1.5 Key user journeys
- UJ-1. First launch: the student opens the app with no sign-up and starts the first white belt module.
- UJ-2. Daily study: the student finishes a lesson, then does a review session.
- UJ-3. Kata practice: the student orders the steps of a kata and answers "what is move N?".
- UJ-4. Graduation: the student finishes all white belt modules, sits the exam, passes, and enters orange.
- UJ-5. Offline: the student studies in the dojo basement with no signal.
- UJ-6. Authoring: the owner adds or corrects content and checks it.

### 1.6 Success metrics, each with a counter-metric
Measured without telemetry (NG-4, NFR-020): by automated tests, an owner review, and a small supervised pilot at the dojo. Pilot size and target numbers are proposals (OPEN-13).

| ID | Metric (target) | Verified by | Validates | Counter-metric (must not worsen) |
|---|---|---|---|---|
| SM-1 | 100% of shipped white belt vocabulary and dojo-kun entries are owner-verified (0 flagged "unverified") | Content check at build | FR-001 to FR-006 | Time for the owner to author and verify (target at most 2 h per 30 entries; **[Reasoning]** a guess) |
| SM-2 | Pilot students reach at least 85% mean first-attempt accuracy on the exam's vocabulary section after 14 days of use | Pilot session, scores read from device by the tester | FR-020 to FR-032 | Chance of passing the exam by guessing at most 1% (FR-034) |
| SM-3 | At least 70% of pilot students finish all white belt modules within 4 weeks | Pilot follow-up | FR-010 to FR-016 | Median session at most 10 min; no pilot student reports the app as a chore or as pressure (short survey, 1 question) |
| SM-4 | 100% of acceptance criteria pass on both web and iOS | Shared acceptance suite | NFR-040 | Defects found by pilot students that appear on one platform only: 0 |
| SM-5 | The owner adds a synthetic test belt with no source-code edit in at most 1 hour | Timed walkthrough | FR-070 to FR-073 | Content validation false negatives: 0 (a bad file never reaches users) |
| SM-6 | 0 network requests carry user progress or identifiers; 0 third-party trackers | Network inspection test | NFR-020 to NFR-022 | Lost progress on app update or content update: 0 cases (FR-062) |

---

## 2. Glossary
- **Belt**: a ranked grade in the fixed order White, Orange, Blue, Yellow, Green, Brown, Shodan.
- **Module**: an ordered unit of study inside a belt (for example "Stances vocabulary", "Dojo-kun", "Kata: X").
- **Requirement**: a thing the belt's syllabus demands the student know or perform, for example a technique, stance, or kata. It may point to vocabulary entries and kata.
- **Vocabulary entry**: one term with kanji, romaji, English, French (and other fields, FR-003).
- **Dojo-kun line**: one of the seven oath lines, in Japanese, romaji, French and English (English is missing in the notes, OPEN-10).
- **Kata**: a named form, stored as an ordered list of steps.
- **Lesson**: a short guided sequence introducing a few new items, then practising them.
- **SRS review**: scheduled re-testing of previously learned items.
- **Exam**: the in-app assessment gating graduation.
- **Graduation**: the transition from one belt to the next after all modules are finished and the exam is passed.
- **Content package**: the data files that describe belts, modules, and entries, separate from application code.

---

## 3. Functional requirements

Format: ID, priority, statement, acceptance criteria (Given/When/Then).

### 3.1 Content model

**FR-001 (M)** The content model SHALL represent belts in a fixed order, each with a stable ID, a name (EN and FR), a rank order, and an ordered list of modules.
- AC1. Given the content package, When belts are listed, Then they appear in the order White, Orange, Blue, Yellow, Green, Brown, Shodan, and only White and Orange are present in release 1 (Orange as the graduation target, with no modules).

**FR-002 (M)** A module SHALL have a stable ID, a title (EN and FR), a type (vocabulary, dojo-kun, kata), a position within its belt, and an ordered list of items.
- AC1. Given a module with 3 items, When it is loaded, Then the items appear in the authored order.
- AC2. Given two modules of one belt, When their positions are compared, Then positions are unique and contiguous.

**FR-003 (M)** A vocabulary entry SHALL carry: stable ID, kanji, romaji, English, French, category (for example stance, strike, command), and optional hiragana, notes (EN and FR), and a verification status (verified, unverified).
- AC1. Given an entry, When it is displayed, Then kanji, romaji, EN and FR are all shown (hiragana and notes if present).
- AC2. Given an entry with a missing required field, When the content check runs, Then it fails and names the entry and field.

**FR-004 (S)** An entry flagged unverified SHALL NOT ship in a release build unless the owner has explicitly approved it.
- AC1. Given an unverified entry in a belt, When a release build is checked, Then the check fails and lists it.
- **[Reasoning]** The vocabulary note marks many terms "less sure", "confirm with sensei". Shipping an unverified term to students is the worst content failure.

**FR-005 (M)** A dojo-kun line SHALL carry: line number (1 to 7), Japanese text, romaji, French, English, and an optional recorded dojo variant.
- AC1. Given the dojo-kun module, When it is loaded, Then exactly 7 lines exist, numbered 1 to 7, each with all required languages.

**FR-006 (M)** A kata SHALL be an ordered list of steps; each step has a stable ID, an index, a short name or instruction text (EN and FR), and structured parts where applicable (stance, technique, direction, kiai flag).
- AC1. Given a kata with 21 steps (0 to 20 in the source note), When it is loaded, Then steps appear in index order with no gaps or duplicates.
- AC2. Given a step that bundles several techniques, When it is authored, Then the model allows it as one step with several parts (granularity rule: OPEN-11).

**FR-007 (M)** A requirement SHALL link a belt to the vocabulary entries, kata, and dojo-kun it demands, grouped by the syllabus category (for example positions, blocks, strikes, kicks, kata).
- AC1. Given a belt, When its requirement list is shown, Then each requirement lists its category and linked items.

**FR-008 (M)** Every content item SHALL have a stable ID that does not change when its text is edited.
- AC1. Given an entry whose French text is corrected, When the content updates, Then its ID is unchanged and the student's progress on it remains.

### 3.2 Lesson flow

**FR-010 (M)** A module SHALL be studied through lessons of 3 to 10 new items each (proposed range **[Reasoning]**).
- AC1. Given a 24-entry vocabulary module, When lessons are generated or authored, Then no lesson introduces more than 10 or fewer than 3 new items, except a final remainder lesson.

**FR-011 (M)** A lesson SHALL first present each new item (all required fields), then practise it with exercises, then show a recap with the score.
- AC1. Given a lesson, When started, Then each new item is presented before any exercise tests it.

**FR-012 (M)** Vocabulary exercises SHALL include at least: kanji to meaning, romaji to meaning, and English or French to romaji, as selection (no typed Japanese required).
- AC1. Given a vocabulary lesson, When exercises run, Then at least 3 distinct exercise types appear and every question can be answered without a keyboard.
- **[Reasoning]** Typing Japanese is a barrier on iOS and web; selection keeps parity.

**FR-013 (M)** The dojo-kun module SHALL support exercises for ordering the 7 lines and for completing a line with a missing phrase.
- AC1. Given the dojo-kun module, When an ordering exercise is shown, Then the correct order is the numbered order 1 to 7.

**FR-014 (M)** The student SHALL get immediate feedback on every answer, showing the correct answer when wrong.
- AC1. Given a wrong answer, When submitted, Then the correct answer and the item's full entry are shown before continuing.

**FR-015 (S)** A lesson interrupted mid-way SHALL resume where it stopped.
- AC1. Given a lesson at question 4 of 10, When the app is closed and reopened, Then the student can resume at question 4.

**FR-016 (S)** Modules within a belt SHALL unlock in order; a finished module counts as complete only when every lesson in it is finished.
- AC1. Given module 2 is locked, When module 1 is finished, Then module 2 unlocks.
- AC2. Given a student wants to preview a locked module, Then behaviour follows OPEN-14 (free browse or locked).

**FR-017 (M)** Release ordering: vocabulary and dojo-kun modules SHALL be delivered before kata modules, and in the belt's module order kata come after them.
- AC1. Given the white belt, When modules are listed, Then all vocabulary and dojo-kun modules precede every kata module.

### 3.3 Kata practice

**FR-020 (M)** Kata exercises SHALL include "what is move N?" (choose the step given its index) and "put these in order" (arrange shuffled steps).
- AC1. Given a kata, When a "move N" question is asked, Then the correct answer is step N of the stored list.
- AC2. Given a "put in order" question with k shuffled steps, When the student's order equals the stored order, Then it is marked correct, otherwise wrong with the correct order shown.

**FR-021 (S)** Kata exercises SHOULD work on windows of consecutive steps (for example steps 5 to 9), not only the whole kata.
- AC1. Given a 21-step kata, When a window exercise is generated, Then it uses 3 to 8 consecutive steps. **[Reasoning]** to keep exercises short.

### 3.4 SRS review

**FR-030 (M)** Every item the student has learned SHALL enter the SRS review pool.
- AC1. Given a student finishes a lesson with 5 items, When the review pool is read, Then those 5 items are in it, each with a due date.

**FR-031 (M)** Scheduling SHALL follow these observable rules (the algorithm itself is for the architect):
 (a) a correct answer pushes the item's next due date later than the previous interval;
 (b) consecutive correct answers lengthen the interval each time;
 (c) a wrong answer makes the item due again in the same session and its next interval is never longer than before, and strictly shorter when the previous interval was above 1 day (equal allowed for same-day and "practise anyway" reviews; ADR-0005);
 (d) an item is never shown for review before its due date, except in an explicit "practise anyway" mode.
- AC1. Given an item with interval 2 days answered correctly, When rescheduled, Then the new interval is greater than 2 days.
- AC2. Given an item answered wrongly, When the session ends, Then it was re-asked in the same session and its interval is not longer than before, and strictly shorter if the previous interval was above 1 day.
- AC3. Given an item not yet due, When a normal review runs, Then it does not appear.

**FR-032 (M)** The review pool SHALL include items from all belts the student has graduated from, as well as the current belt. The student MAY filter by belt (S).
- AC1. Given a student who graduated from white and has learned 3 orange items, When review runs with no filter, Then due items from both belts can appear.
- AC2. Given a belt filter of White, When review runs, Then only white belt items appear.
- Note: in release 1 only white content exists, so earlier-belt review is exercised through the white items after graduation (orange modules are empty).

**FR-033 (S)** The review home SHALL show how many items are due now.
- AC1. Given 12 items due, When the review tab opens, Then it shows 12.

**FR-034 (M)** The review session size SHALL be limited to a configurable maximum (proposed default 20 items) so one session stays short.
- AC1. Given 60 items due, When a session starts, Then at most 20 are asked and the rest stay due.

### 3.5 Belt exam and graduation

**FR-040 (M)** The student SHALL be offered the exam only when every module of the current belt is complete.
- AC1. Given one module incomplete, When the student opens the exam, Then it is unavailable and the missing modules are listed.
- AC2. Given all modules complete, When the student opens the exam, Then it is available.

**FR-041 (M)** The exam SHALL have a pass mark defined in content (per belt), not in code. Value: OPEN-01.
- AC1. Given a pass mark of P% in the content package, When a student scores at least P%, Then they pass; below P%, they do not.

**FR-042 (M)** Passing the exam of the current belt with all modules complete SHALL graduate the student to the next belt.
- AC1. Given modules complete and a passing score on White, When the result is recorded, Then the current belt becomes Orange and a graduation screen is shown.
- AC2. Given modules complete and a failing score, When recorded, Then the belt does not change.

**FR-043 (M)** A failed exam SHALL be retakeable under a retake rule defined in content. Rule: OPEN-01 (proposed: unlimited retakes after a short cooldown or after reviewing missed items).
- AC1. Given a failed exam, When the student tries again, Then the retake rule is applied exactly as configured.

**FR-044 (M)** The exam question set SHALL be drawn only from the belt's own content (and, when OPEN-01 option B or C is chosen, its kata). Earlier belts MAY be included (OPEN-01).
- AC1. Given the white exam, When questions are built, Then every question traces to a white belt item.

**FR-045 (S)** The exam SHOULD be built so that the chance of passing by random guessing is at most 1%.
- AC1. Given the exam definition (question count, options per question, pass mark), When the guessing-pass probability is computed, Then it is at most 1%. Verified by a test.

**FR-046 (M)** After graduation to orange in release 1, the student SHALL see a clear "orange content coming" state, with white belt SRS review still available.
- AC1. Given a graduated student, When they open the orange belt, Then a "no content yet" screen shows and no exam is offered.

**FR-047 (M)** Graduation SHALL be recorded in progress and SHALL NOT be reversible by the app except by an explicit reset (FR-063).
- AC1. Given a graduated student, When the app restarts, Then the current belt is still Orange.

**Exam format options (choice is OPEN-01; none selected)**

| Option | Description | For | Against |
|---|---|---|---|
| A. Quiz only | Fixed-size mixed quiz of vocabulary and dojo-kun questions | Fast to build and to score; easy to make guess-proof; works the same on both platforms | Ignores kata, which the brief says matter; a student could pass without knowing the forms |
| B. Kata ordered-steps only | The student orders and identifies steps of the belt's kata | Tests the hardest-to-memorize content; matches the product's identity | Fails students who know kata but not vocabulary; depends on kata content arriving (milestone 2); high effort per attempt |
| C. Mixed (sectioned) | Sections for vocabulary, dojo-kun, and kata; overall pass mark plus a minimum per section | Covers all syllabus areas; closest to a real grading | Longest exam; more rules to explain (per-section minimums); requires kata content before the exam can ship |

**[Reasoning]** C is the most faithful to the brief's "finish all modules and pass the exam", but it makes the kata milestone a hard dependency of graduation. A is the only option that works if kata slip. A could be shipped first and widened to C later, as a content change if pass rules are content-defined (FR-041).

### 3.6 Progress tracking

**FR-050 (M)** The app SHALL record, per item, its learned state and SRS schedule; per module, completion; and per belt, current belt and graduation.
- AC1. Given a student finishes a lesson, When the app is reopened, Then the lesson is shown as done.

**FR-051 (M)** The home screen SHALL show progress by belt: modules complete over total and the current module.
- AC1. Given 2 of 5 modules complete, When home is shown, Then it reads 2 of 5.

**FR-052 (S)** The student SHOULD be able to see which items are weak (most wrong answers).
- AC1. Given an item missed 3 times, When the weak list is opened, Then it appears above an item missed 0 times.

**FR-053 (C)** A daily-practice indicator (streak) MAY be shown and MUST be easy to hide. Counter-metric in SM-3 (no pressure).
- AC1. Given the setting is off, When the app is used, Then no streak is shown.

**FR-054 (M)** Progress SHALL be stored on the student's own device.
- AC1. Given airplane mode, When a lesson ends, Then progress is saved.

### 3.7 Offline use

**FR-060 (M)** After the first successful content load, all release 1 features (lessons, review, kata, exam, graduation, progress) SHALL work with no network.
- AC1. Given first load done and the network disabled, When the student completes a lesson, a review session, and the exam, Then every step works with no error about connectivity.

**FR-061 (M)** If the first load has not happened and there is no network, the app SHALL say so plainly and offer retry.
- AC1. Given first launch offline on the web, When opened, Then a message states content is not yet available offline and offers retry. (iOS: see NFR-001.)

**FR-062 (M)** Updating content or the app SHALL preserve existing progress.
- AC1. Given a student with progress on item X and a content update that edits X's text, When updated, Then progress on X remains.
- AC2. Given a content update that removes item Y, When updated, Then progress on other items is intact and Y is dropped from review without error.

**FR-063 (S)** The student SHOULD be able to reset all progress and (separately) export and import progress as a file, so they can move between devices without an account.
- AC1. Given exported progress, When imported on another device or platform, Then belt, completion, and SRS state match. (Cross-platform import ties to OPEN-04.)

### 3.8 Content authoring

**FR-070 (M)** Content (belts, modules, entries, dojo-kun, kata, exam rules) SHALL be defined as data separate from application code, such that adding a new belt needs no source-code change.
- AC1. Given a new belt's content files that follow the documented schema, When the apps are rebuilt or updated with only that content, Then the belt appears in order, its modules are playable, and its exam works, with no source-code edits (verified by a diff showing only content paths).

**FR-071 (M)** A content check SHALL validate the whole package (required fields, unique stable IDs, valid cross-references, contiguous kata steps, 7 dojo-kun lines, belt order, unverified entries) and report errors by item and field.
- AC1. Given a package with a dangling reference, When the check runs, Then it fails and names the reference.

**FR-072 (M)** The content schema SHALL be documented so the owner can author without reading code.
- AC1. Given the schema document, When the owner writes a new entry from it alone, Then it passes FR-071 on the first try (verified in the SM-5 walkthrough).

**FR-073 (S)** Both platforms SHALL consume the same content package (single source), so one edit changes both.
- AC1. Given one edit to an entry, When both apps are built, Then both show the new text.

**FR-074 (S)** Where content lives (inside or outside the public repository) SHALL be changeable without code changes.
- AC1. Given content moved to another location, When configured, Then the apps build and run unchanged. Depends on OPEN-03.

---

## 4. Non-functional requirements

No NFR below is "fast" or "accessible" without a number or a standard. Numbers marked (proposed) are my targets for the owner to accept; nothing here came from a stated owner number.

| ID | Pri | Requirement | Verified by |
|---|---|---|---|
| NFR-001 | M | Offline: after first content load, 100% of release 1 flows work with the network disabled (FR-060). On iOS, content is present with no network from first launch after install if feasible; if not, the same rule as web applies (OPEN-15). | Automated offline test on both platforms |
| NFR-002 | M | Content size: the total content download for release 1 is at most 5 MB (proposed). **[Reasoning]** Text-only content for about 150 entries, one dojo-kun and a few kata is far below that; the cap guards against adding media. | Size check in build |
| NFR-003 | S | After first load, the app opens to a usable home screen in at most 2 s on web (warm) and at most 2 s cold on the iOS reference device (proposed; reference device OPEN-16). | Timed test |
| NFR-004 | M | Answer feedback appears within 100 ms of submitting an answer at the 95th percentile (proposed), on a mid-range device from the last 5 years. | Instrumented test |
| NFR-005 | S | First load on web completes in at most 5 s on a 4G profile (proposed) and the page is usable with content loaded. | Throttled test |
| NFR-010 | M | Accessibility: all web screens meet WCAG 2.2 AA; iOS supports VoiceOver and Dynamic Type up to the largest accessibility size without truncating a question or its answer options. | Automated audit plus manual screen reader pass of the 6 key journeys |
| NFR-011 | M | Colour contrast at least 4.5:1 for text; meaning is never conveyed by colour alone (right or wrong answers have text or icon). | Contrast audit |
| NFR-012 | M | Japanese text renders correctly (kanji, hiragana, macrons in romaji) on both platforms; screen readers read romaji or the language-tagged text so Japanese terms are not read as English. | Visual check plus screen reader check of 10 sample entries |
| NFR-013 | S | Every exercise is usable by touch, by keyboard (web), and with reduced motion enabled. | Test per exercise type |
| NFR-020 | M | Privacy: the app creates no account and collects no personal data; no data about the student leaves the device. | Network inspection: 0 requests with user data |
| NFR-021 | M | No third-party analytics, advertising, or tracking code in either app. | Dependency and network review |
| NFR-022 | M | Progress is local only (FR-054) unless OPEN-04 is answered in favour of sync, in which case the data collected is the minimum required and listed in the PRD. | Review at each release |
| NFR-023 | S | Distribution is compatible with the store's privacy disclosure requirements ("no data collected" label achievable). **[Reasoning]** App Store requires a declaration; if NFR-020 holds, "no data collected" is accurate. | Release checklist |
| NFR-030 | OPEN | UI language: English only, French only, or bilingual with a switch. Unresolved (OPEN-05). Content itself is always bilingual (EN and FR) per FR-003. Requirement stub: if bilingual, 100% of UI strings exist in both languages and a missing string fails the build. | Strings check, if bilingual |
| NFR-040 | M | Parity: every FR passes the same acceptance suite on web and iOS; the same content package yields the same lesson, exam, and review content on both. Allowed platform differences (navigation idioms, gestures) are listed in the release notes. | Shared acceptance suite (SM-4) |
| NFR-041 | M | Same content version on both platforms at release: a release is not published if the two content versions differ. | Release check |
| NFR-050 | S | Reliability: 0 progress-loss defects across a forced app kill during a lesson (progress to the last completed answer is kept). | Kill-and-reopen test |
| NFR-051 | S | Web supports the current and previous major versions of Safari, Chrome, and Firefox; iOS supports the current and previous major iOS version (proposed; owner confirms audience devices, OPEN-16). | Compatibility test |
| NFR-060 | M | Public-repo safety: no secret, personal data, or private note path appears in the repository. | Repository scan before each release |

---

## 5. Constraints
- C-1. Syllabus: the Centre Lamarre syllabus. Where a dojo variant differs from a general source (for example dojo-kun line 3, line 4), the dojo's version wins (the owner's own note says "your dojo's rules and terms win").
- C-2. Content comes from the owner's own notes. Never copy text, video, or structure from other apps or organizations (dojoHUB, "Kyokushin: Belt Requirements", the KWF-based app). Any third-party source the notes quote (for example the web page linked in a kata note) must be paraphrased by the owner or cleared (OPEN-06).
- C-3. The repo is public (github.com/vezril/keiko). Anything committed is published. Content in the repo is therefore published; see OPEN-03.
- C-4. One monorepo with `web/` and `ios/`, sharing content and specs (from the brief; recorded as a constraint, not an architecture).
- C-5. Belt order is fixed and one belt at a time (from the brief).
- C-6. A coding agent builds; the owner reviews milestones and supplies content, so content supply is on the critical path.
- C-7. Architecture is NOT decided here; it is chosen in the design phase.

---

## 6. MVP scope and milestones
- **R1a (MVP):** white belt vocabulary and dojo-kun modules, lessons, SRS review, progress, offline, content authoring and check, on web and iOS. Exam and graduation need OPEN-01 and OPEN-02.
- **R1b:** white belt kata modules, kata exercises, and the final exam and graduation if the exam depends on kata (OPEN-01 option B or C).
- **Out of release 1:** NG-1 to NG-9.

---

## 7. OPEN questions, ranked by how much each changes the design

### Resolved by the owner (2026-11-30)
- **OPEN-02 (white belt syllabus): resolved.** The owner's "Orange Belt Requirements" note (10th and 9th kyu: positions, blocks, strikes, kicks, Taikyoku Sono Ichi and Ni) is the white belt syllabus, studied for the white-to-orange grading. Still open: which vocabulary entries belong to white (the vocabulary note has no belt tag).
- **OPEN-03 (content location): resolved.** Syllabus content lives in this public repo. FR-074 drops to C. NFR-060 still applies: no secrets, personal data or private paths.
- **OPEN-01 (exam format): option C, mixed from the start.** Sections for vocabulary, dojo-kun and kata, each with a minimum, plus an overall pass mark. Graduation therefore depends on the kata milestone (R1b). Pass mark, per-section minimums and the retake rule stay content-defined values (FR-041, FR-043); proposed defaults are for the architect.

The top 3 can only be answered by the owner.

| Rank | ID | Question | Why it ranks here | If unanswered, working assumption |
|---|---|---|---|---|
| 1 | OPEN-03 | Is publishing the Centre Lamarre syllabus content (vocabulary choices, dojo-kun variants, kata steps) in the public repo acceptable to the owner and to the dojo leadership? If not, content must live outside the repo and the content pipeline, build, and CI change. | Changes where content lives, how builds get it, and whether the public repo can hold working apps and tests that use real data. Touches FR-070, FR-074, C-3, NFR-060. | None. Do not commit real syllabus content until answered. Use synthetic sample content in tests. |
| 2 | OPEN-02 | What is the white belt breakdown? Specifically: (a) is the white belt syllabus the "Orange Belt Requirements" note (techniques and Taikyoku Sono Ichi and Ni), which may be what a white belt must learn for the white to orange grading, or something else? (b) Which vocabulary entries, how many, and which kata belong to white? | Determines content volume, number of modules, whether kata exist in release 1, offline size, and whether FR-017 and the exam are satisfiable. No white belt note exists. | None. All counts in NFRs are placeholders. Do not infer white belt from the orange note. |
| 3 | OPEN-01 | Exam format (A quiz, B kata ordered steps, C mixed; section 3.5), pass mark, retake rule, whether it includes earlier belts, and whether it ties into SRS (for example the exam draws only on items the student has learned). | Changes the data model, the exam UI, the dependency on kata, and the guess-proof design. | Build FR-041 and FR-043 as content-defined values so the choice does not alter code. |
| 4 | OPEN-04 | Must progress move between a student's devices (and between web and iOS)? If yes without accounts, is export and import (FR-063) enough, or is sync required (which would force an account or identifier)? | Largest architecture swing: stays fully local, or adds a server and personal data, and then NFR-020 changes. | Local only plus file export and import (S). |
| 5 | OPEN-05 | UI language: English only, French only, or bilingual with a switch? Which is the default? | Affects every UI string, accessibility testing, and parity checks (NFR-030). | Content bilingual, UI English. |
| 6 | OPEN-15 | Content delivery after release: does the owner want content fixes to reach installed apps without a store update, or is a new app version acceptable? | Changes the update flow (FR-062) and what offline means on iOS (NFR-001). | A new app version per content update on iOS is acceptable; web updates directly. |
| 7 | OPEN-07 | Who are the users by age? Are there children? | Child users bring stricter privacy rules and a simpler UI; Quebec privacy law may apply if any data is collected. **[Reasoning]** With NFR-020 held, most obligations are avoided. | Adults and teens; no data collected. |
| 8 | OPEN-14 | Are modules strictly locked in order, or can students browse freely and jump? | Changes lesson and progress logic (FR-016). | Locked in order within a belt (S). |
| 9 | OPEN-11 | Kata step granularity: is a step one movement, one count, or one numbered line of the source note? | Changes kata content volume and exercise difficulty (FR-006, FR-020). | One step per numbered line in the dojo's kata description, with sub-parts inside it. |
| 10 | OPEN-10 | English translation of the dojo-kun is absent from the notes. Does the owner supply an English version? Is the French text the dojo's own, and may it be published? | FR-005 requires EN; the French text may come from an outside source (C-2). | Ship Japanese, romaji, and French only until supplied, and relax FR-005's EN to optional. |
| 11 | OPEN-06 | Provenance of the notes' text (for example the kata note cites an external web page and a Facebook video). May any of it be used, or must it be rewritten? | Controls what the content can contain (C-2). | Use only text the owner confirms is original. |
| 12 | OPEN-09 | Does the in-app belt imply anything about real rank? Can a student who is already orange at the dojo skip ahead (placement)? | Changes onboarding and wording; adds a placement flow if yes. | App belt is study progress only (NG-3); no skipping in release 1. |
| 13 | OPEN-12 | Cost: free forever, or paid, and how is iOS distributed (App Store versus TestFlight for the dojo)? | Store rules and the privacy disclosure (NFR-023); testing needs. | Free; distribution method decided later. |
| 14 | OPEN-13 | Pilot size and success targets (SM-2, SM-3 numbers). | Metrics only; no design effect. | Use proposed numbers; 8 to 10 students. |
| 15 | OPEN-16 | Reference devices and browsers for NFR-003 to NFR-005 and NFR-051. | Test environments only. | Proposed numbers as written. |

---

## 8. Assumptions
- A-1. Release 1 content is text only; kata are quizzes, not demonstrations (from the brief).
- A-2. "SRS" means spaced repetition, a review scheduler; the algorithm is for the architect (FR-031 states only observable behaviour).
- A-3. All numeric targets marked "proposed" are mine and need owner acceptance.
- A-4. The belt names in the brief ("white belt to orange") map to content in the notes where orange is the 10th and 9th kyū (see "Notes on source content").
- A-5. Students use phones or laptops of ordinary age; no special hardware.

## 9. Definition-of-Ready check
- Necessary: each FR traces to a goal (G-1 to G-6) or user journey; exceptions flagged: FR-053 (C), FR-021 (S).
- Unambiguous: where ambiguous, an OPEN ID is attached (FR-004 and OPEN-02/10, FR-016 and OPEN-14, FR-041 and OPEN-01).
- Singular: statements with "and" list several behaviours (FR-010, FR-061); acceptable now, split when writing stories.
- Feasible: nothing requires a technology; offline and parity are feasible on both platforms (**[Reasoning]**, not confirmed by an architect).
- Verifiable: every FR has Given/When/Then; every NFR has a number or standard and a method. Exceptions: NFR-030 (blocked by OPEN-05); NFR-002, 003, 004, 005, 051 are proposed numbers.
- Traceable: stable IDs on goals, FRs, NFRs, metrics, constraints, open items. Stories should cite FR IDs.
- No technology is named as a requirement. "Web" and "iOS" are platform needs from the brief.
- Not ready for architecture on: exam (OPEN-01), white belt content (OPEN-02), and content hosting (OPEN-03). The design phase may proceed on the rest if these are left as content-defined values.

---

# Notes on source content

1. **No white belt file exists.** The Kyokushin folder has Orange, Yellow, Green, Blue, Brown, Shodan requirements, but no White. The "Orange Belt Requirements" note covers "the 10th and 9th kyū", so it may describe what a white belt learns for the white to orange grading (positions, blocks, strikes, kicks, Taikyoku Sono Ichi and Ni). The notes do not say which. Treated as OPEN-02, not assumed.
2. **Linked notes are missing from the folder.** Orange lists Taikyoku Sono Ichi and Ni, Musubi Dachi, Gedan Barai, Jodan Uke, Jūji Uke, Tsuki, Hiji Uchi, Uraken Uchi, Shūto Uchi, Kingeri, Maegeri and Hizageri, but only some stance notes (Heiko, Zenkutsu, Kiba, Fudo, Kokutsu, Neko Ashi) and Gekisai Dai exist. `Kyokushin Stances.md` holds only a pasted image (tagged "note/boat"), so its content is not machine-readable.
3. **Requirement lists use inconsistent structure.** Orange uses English headings (Positions, Blocks, Strikes, Kicks, Kata). Yellow uses Japanese headings (Tachi, Uke, Uchi, Keri), no heading for some kata, and an unexplained "Kumite - 5". Orange has narrative on element and qualities ("Orangi", likely "Orenji"); Yellow ("Kiiroi", fire) has a shorter one. Musubi Dachi is listed in both Orange and Yellow. The content model (FR-007) needs a category field that accepts both vocabularies.
4. **Vocabulary note is shodan-level and has no belt field.** Nothing says which entries are white belt, so there is no way to assign them to belts. Needs a belt tag or a separate list (OPEN-02).
5. **French column is mostly empty.** The French column is blank in the first sections (Actions, Weapons, Targets, Modifiers, Counting, Stances, Kumite types, Commands, People, and most of Competition). It is filled in "Body Parts" and "Directions" only, and partly blank in Dojo Orientation and Bowing. FR-003 requires French on every shipped entry.
6. **Duplicates and conflicts.** Ganmen, kubi, sakotsu, hizō, kinteki, hiza, kakato, kansetsu, ashi, hiji, haitō, shutō, shōtei, uraken, seiken, appear in both Targets or Weapons and Body Parts. Some differ in wording (ago "Chin, jaw" vs "Chin; Jaw"). "Uchi" means strike (Actions) and inside (Directions). "Ippon" means "one" (counting) and "full point" (competition). "Shōmen" appears three times. The entries need stable IDs and a rule for homonyms (same romaji, different meaning).
7. **Confidence flags in the notes.** Many entries say "less sure", "unclear", "confirm with sensei" (for example kake-dachi, naore, tsuki oshi, kake / ushiro, ashi barai / uchi, kōtōbu geri, keikoku vs chūi). Hence FR-004 and the verification status.
8. **Spelling inconsistencies inside the vocabulary note.** The note itself records that the dojo book spells terms differently ("haisho" vs haishu, "gamen ouda", "kanzetsu", "kotobu"). Also macron use is uneven (shōtei in one table, "shotei" in another; "hizō"; "yōi"). A romaji convention is needed (OPEN-02 or a follow-up).
9. **Dojo-kun: English is missing.** Only Japanese, romaji, and French exist. FR-005 needs English (OPEN-10).
10. **Dojo-kun: variants and typos.** Line 3 has a dojo variant ("jiko no seishin o kanyuo suru koto" vs "kokki no seishin o kanyo suru koto"); the variant looks like a typo ("kanyuo") and the kanji text uses 克己 (kokki). Line 4 has a variant that omits "chōjō o keishi" (and spells "sobo no furamai"). The notes do not say which is the dojo's canonical text; C-1 says the dojo's version wins.
11. **Dojo-kun: French does not match the Japanese.** Line 5 Japanese is about honouring gods and Buddha and humility (神仏を尊び), but the French says "follow our master" ("Nous suivrons notre maitre"). Line 3 French says "personal privation" ("privation personelle") for self-mastery (克己). Line 6 French omits "do not err when facing events". Several French typos ("vigeur", "ansi", "sense" for "sens", "n'oublirerons"). The French looks like the dojo book's own wording but provenance is unstated (OPEN-10, OPEN-06).
12. **Kata granularity is uneven.** In Gekisai Dai, steps 0 and 20 are ritual (mokusō, ibuki, naore). Step 10 bundles about 5 techniques (maegeri, hiji age jodan ate, uraken oroshi ganmen uchi, gedan barai, chudan gyaku tsuki); step 11 and step 16 are similar but not symmetric (step 11 says "the next", step 16 says "to the neck", and step 16 says "keeping the left fist closed" in both). Steps 7 to 9 and 12 to 14 are single blocks. Hence OPEN-11.
13. **Typos in kata text.** "food" for "foot" (steps 3, 4, 6, 11), "]]" stray brackets (step 18), "Joidan" (step 19), "Seiken Awase Tsuki" described inconsistently ("right fist chudan ura"). Steps 3 and 6 say "Seiken Gedan Barai" while the note otherwise names "Gedan Barai". Needs an owner correction pass before it can be exam-grade content.
14. **Kata note carries external references.** It cites a Facebook video of the dojo and a third-party web page (jaapkooman.nl) as source, and the history section resembles general reference text. Under C-2, the owner must confirm the wording is theirs (OPEN-06).
15. **Centre Lamarre note is minimal.** It names the dojo leadership only. It contains no syllabus, grading rules, or exam format, so "the Centre Lamarre syllabus" is only reachable through the owner's belt notes and the "Red Book" or dojo booklet mentioned in the vocabulary note. The booklet itself is not an input.
16. **Brief versus config wording.** The brief says white belt "up to orange" and "White, Orange, ..."; the notes' Orange file describes a rank that already exists as a belt (10th and 9th kyū). Whether "white" is the 10th kyū grade alone and orange the 9th is not stated, which matters for what "graduate into orange" means in the notes (A-4).
