## Why

Centre Lamarre students memorize technique names, the dojo-kun and kata order for each grading, and no app found teaches the dojo's own syllabus with spaced repetition. Release 1 proves the whole loop on one belt: learn, review, sit the exam, graduate from white to orange, on web and iOS. Source of truth: `docs/prd.md` (draft 0.2) and `docs/product-brief.md`.

## What Changes

- A content package format (belts, modules, requirements, vocabulary, dojo-kun, kata, exam rules) shared by both apps, plus a content check that fails the build on bad data (PRD FR-001 to FR-008, FR-070 to FR-073).
- The white belt content (10th and 9th kyu syllabus), authored from the owner's notes, with unverified terms blocked from release builds (FR-004).
- Lessons of 3 to 10 new items with immediate feedback, and kata ordered-step quizzes ("what is move N?", "put these in order") (FR-010 to FR-021).
- SRS review across all learned belts, capped sessions (FR-030 to FR-034).
- A mixed exam (vocabulary, dojo-kun and kata sections with per-section minimums), gated on all modules complete, with content-defined pass mark and retakes; passing graduates the student to orange (FR-040 to FR-047).
- Progress stored on the device only, working fully offline, surviving content and app updates (FR-050 to FR-063).
- A web app (`web/`) and a native iOS app (`ios/`) that pass one shared acceptance suite (NFR-040).

Milestones: R1a ships vocabulary, dojo-kun, review and progress; R1b adds kata, the exam and graduation (the exam needs kata).

## Capabilities

### New Capabilities
- `content-model`: the content package schema, stable IDs, verification status, and the content check.
- `lessons`: lesson structure, exercise types for vocabulary and dojo-kun, feedback, resume, module unlocking.
- `kata-practice`: kata as ordered steps and the ordered-step exercise types.
- `srs-review`: the review pool, observable scheduling rules, cross-belt review, session cap.
- `belt-exam`: exam eligibility, the mixed section format, pass mark, retakes, graduation.
- `progress`: on-device progress, home progress view, reset, export and import.
- `offline`: first-load behaviour and full offline operation on both platforms.

### Modified Capabilities
- None (no existing specs).

## Out of scope

- Belts after orange: orange content, and blue through Shodan (PRD NG-1). Orange exists only as the graduation target.
- Video, audio and animated kata (NG-2); kumite, tameshiwari and competition content (NG-6).
- Accounts, sync, social features, analytics or any server-held user data (NG-4, NFR-020).
- Android and other platforms (NG-7); monetization (NG-8); an authoring GUI (NG-9).
- Placement or skipping ahead for students already ranked at the dojo (OPEN-09).

## Impact

- New monorepo layout: shared `content/`, `web/`, `ios/`, and the content check tooling. Exact stack is decided in `design.md`.
- The repo is public, so every committed content file is published. No secrets, personal data or private paths (NFR-060).
- The owner's content work is on the critical path: French translations, the white belt vocabulary list, dojo-kun English text, and a kata correction pass (PRD "Notes on source content").
