## Context

Release 1 delivers the white belt end to end (learn, review, sit the exam, graduate to orange) on web and native iOS, from one monorepo. The system-level reasoning, three-plus candidate architectures, C4 diagrams, schemas and risks are in `docs/architecture.md`; decisions are in `docs/adr/0001` to `0009`. This document covers only what this change needs.

Constraints that shape the change: no accounts and no server-held user data (NFR-020), fully offline after first load (FR-060), one content package feeding both apps (FR-073), one shared acceptance suite (NFR-040), the repo is public (NFR-060), and the owner's content is on the critical path (C-6). Resolved by the owner: the white belt syllabus is the 10th and 9th kyu note, content lives in this repo, and the exam is option C (graduation waits for kata, so R1b).

The seven capabilities are `content-model`, `lessons`, `kata-practice`, `srs-review`, `belt-exam`, `progress`, `offline`.

## Goals / Non-Goals

**Goals:**
- Both apps pass 100% of the shared acceptance scenarios and conformance vectors for the capabilities above.
- A new belt (synthetic test belt) is added with a content-only diff in at most one hour (SM-5).
- Zero user data leaves the device; offline for every release 1 flow.
- Progress survives content and app updates (FR-062).

**Non-Goals:**
- Orange content and later belts, video or audio, accounts or sync, Android, monetisation, an authoring GUI, placement (as in the proposal's Out of scope).
- Runtime content download on iOS (decided later, see Open Questions).
- A merge strategy for imported progress (R1 import replaces).
- Tuning FSRS parameters from user data.

## Decisions

1. **Two native implementations with a shared content package and a conformance suite** (ADR-0001). Rationale: the logic is small and pure; the owner wants native iOS; privacy and offline rule out a server. Alternatives: a TypeScript core in JavaScriptCore (logic parity by construction, but a bridge and two debug runtimes), a Rust or Kotlin Multiplatform core (third toolchain), a hosted web app in a native shell (rejected by the owner's intent and weak offline), a hosted API (violates NFR-020). Trigger to revisit is in the ADR.

2. **Precompute lessons, the exercise bank (including cloze blanks and distractors) and the exam pool in the content build; no runtime randomness** (ADR-0001, ADR-0004). Rationale: removes the most parity-sensitive logic from the duplicated code; selection uses a specified FNV-1a hash so tests are reproducible. Alternative: generate exercises at runtime on each platform (rejected: needs a shared PRNG and distractor rules written twice). The cloze, question-shape and exam-type rules are defined once in `docs/architecture.md` section 5.6.

3. **Web stack: TypeScript, Vite, React, Vitest, Playwright, service worker via vite-plugin-pwa** (ADR-0002). Alternatives: Svelte or vanilla (less agent familiarity, [Reasoning]); a hand-written service worker (fallback if the plugin does not support the current Vite).

4. **iOS stack: Swift, SwiftUI, a `KeikoCore` Swift package, XCTest and XCUITest, minimum iOS 18** (ADR-0003). Alternatives: iOS 17 for wider reach; UIKit (more code); a PWA wrapper (excluded by the owner).

5. **Content: YAML authoring, JSON Schema plus semantic check, one compiled JSON, stable IDs with an ID ledger, belts as data** (ADR-0004). Rationale: satisfies FR-070 to FR-073 and the "new belt with no code change" rule; unverified entries and third-party text fail the release check. Alternatives: JSON (no comments, hostile to hand editing), Markdown with front matter (weaker structure), a spreadsheet (poor diffs, no cross-reference checks).

6. **Adding a belt without code**: add the belt to `content/belts.yaml`, add `content/belts/<belt>/` with modules, requirements and exam rules, run the check, open a pull request; both apps build from the same package. Limit: new module or exercise types need code.

7. **SRS: FSRS-6 with default weights stored in the package (`content/srs.yaml`), binary grading, whole-day intervals (short-term scheduling off, learning and relearning steps empty, fuzz off, pinned on both platforms), a new card graded Good on its learned date as the initial state, ordering questions never grading SRS, pinned libraries, 200+ vectors** (ADR-0005). An item is learned when its lesson finishes. The library defaults for short-term scheduling are unconfirmed, so a first-review vector (due at least one day out) is the proof. Alternative: SM-2 (simplest and exact parity, but no per-item adaptivity under binary grading). Fallback: vendor or SM-2 behind the same interface.

8. **Progress: one JSON document, localStorage on web and an atomic file on iOS, identical to the export format, derived module completion, `N to N+1` migrations with a backup** (ADR-0006). Alternatives: IndexedDB, SwiftData or Core Data (heavier, and export would need a second mapping).

9. **Exam: content-defined sections with a per-section `types` mix, proposed defaults 20 vocabulary (min 14), 8 dojo-kun (7 cloze plus 1 ordering, min 6), 10 kata (6 move-N plus 4 ordering windows, min 7), overall 80% (31 of 38), unlimited retakes with a missed-items review first, guess-pass checked by the content tool** (ADR-0008). At most one question per item applies per section, across the section's item-based types, and the exam pool excludes ordering questions shorter than `minSteps`. For `needsMissedReview`, a missed item-based question adds its graded item and a missed ordering question adds all of its steps' items; the review pass asks one graded question per item as normal SRS review, and it is complete when every item has been answered once, which unlocks the retake (`docs/architecture.md` section 8.1). The earlier hand figure of about 4e-10 is a loose upper bound (it treats every ordering as a one-in-four guess); the exact joint value including the 31-of-38 mark is about 4.5e-17, and the content check's result is authoritative. Alternative: a quiz-only exam (A) or kata-only (B), not chosen by the owner.

10. **Parity governance: shared vectors, fixtures and scenario JSON, a step vocabulary that includes relaunch, set-network, import and confirm, a shared test ID contract in `spec/test-ids.json`, a CI gate on equal `contentVersion`** (ADR-0007).

11. **Hosting and distribution: GitHub Pages; TestFlight for the pilot, App Store at R1b** (ADR-0009).

12. **Accessible interaction by design**: ordering exercises use tap-to-place instead of drag and drop, correctness shows text or an icon as well as colour, and Japanese text is language-tagged (NFR-010 to NFR-013).

## Risks / Trade-offs

- [Owner content is late or incomplete (French blank, dojo-kun English missing, unverified terms, kata corrections)] → Build against synthetic fixtures; ship a thin verified slice first; the check lists blockers by item; waivers are explicit.
- [Over-ambition: two apps, tooling and suites at once] → R1a vertical slice, story-sized capabilities, kata and exam deferred to R1b.
- [TypeScript and Swift logic drift] → Precomputed bank, conformance vectors, shared scenarios, CI gates; trigger to move to a shared core (ADR-0001).
- [FSRS libraries diverge (ts-fsrs defaults to FSRS-7; swift-fsrs uses FSRS-5 weights unless given FSRS-6 ones) or unstated short-term defaults give same-day due dates, or one is unmaintained] → Weights and short-term settings pinned in `content/srs.yaml`, exact pins, a first-review whole-day vector, vendor or SM-2 fallback.
- [iOS Safari evicts web progress after seven days of Safari use without interaction] → `persist()` request, install and export hints, point iOS users to the native app.
- [ID rename or removal orphans progress] → ID ledger check and a retired map with `replacedBy`.
- [Migration bug loses progress] → Shared migration fixtures, `progress.bak`, refuse newer-than-app progress.
- [Stale or mixed content on web] → Hash in the cache name, updates at next launch, release gate on equal hashes.
- [TestFlight builds expire at 90 days; App Review delay] → Re-upload during the pilot; submit early for R1b.
- [Exam too long (about 8 minutes) or pool too small] → Counts are content values; the check warns per type when the eligible pool is under twice the type's count.
- [Missed-item review pass is long after a missed ordering question (all steps added)] → One question per item; the list is replaced, not accumulated; revisit the all-steps attribution if the pilot reports that the pass discourages retakes.
- [Kata steps add about 40 reviewable items] → Session cap and belt filter bound the load; ordering windows are excluded from SRS.
- [Trade-off accepted] Duplicated logic and two test suites, in exchange for native UI, no bridge, and no server.

## Migration Plan

Greenfield, so there is nothing to migrate from. The sequence:

**R1a (vocabulary, dojo-kun, review, progress, offline, authoring):**
1. Scaffold the monorepo layout, CI, and the content tool with schema, check and build (content-model).
2. Author the white belt vocabulary and dojo-kun modules; start with a thin verified slice; synthetic fixtures for tests.
3. Implement the pure core and shell on web, then iOS, capability by capability: lessons, srs-review, progress, offline. Schema `schemaVersion` 1 already includes kata and exam fields, so R1b does not need a progress or content migration.
4. Generate vectors from the TypeScript reference; wire both platforms and the acceptance runners; enable the CI gates (content check, vectors, scenarios, equal `contentVersion`, no foreign-origin requests).
5. Deploy web to GitHub Pages; distribute iOS via TestFlight for the pilot. Exam content ships with `exam.enabled: false` and a visible "exam arrives with kata" state.

**R1b (kata, exam, graduation):**
1. Owner supplies corrected kata content (Taikyoku Sono Ichi and Ni).
2. Implement kata exercise types and the exam engine on both platforms; add vectors and scenarios; set `exam.enabled: true` for white.
3. Verify the guess-pass check passes with the real pool; run the full acceptance suite; release web and submit iOS to the App Store; add the orange "content coming" state (FR-046).

Rollback: web redeploys the previous build; iOS keeps the previous build available. A progress document newer than the app is never opened or downgraded, so rollback cannot corrupt progress.

## Open Questions

1. Should iOS receive content fixes without a store update (OPEN-15)? Working assumption: no, a new app version per content update. Changing this adds a content fetch to iOS and a version-compatibility rule; it stays data-only so guideline 2.5.2 is not engaged.
2. App Store versus TestFlight-only for the dojo, and whether the dojo can enrol as an organisation for the fee waiver (OPEN-12). Working assumption: TestFlight pilot, App Store at R1b.
3. UI language (OPEN-05): the exercise bank is language-neutral, but the UI string pipeline (web and iOS string catalogue) depends on the answer. Working assumption: English UI, bilingual content.
4. Licence for code and for content in the public repo, and the provenance of the kata text (OPEN-06). Working assumption: nothing is published as released until the owner confirms provenance.
5. Which vocabulary entries belong to white (OPEN-02 remainder) and how many; the exam pool must be at least 20 vocabulary items and the check enforces it.
6. Reference devices and browsers (OPEN-16), which can move the minimum iOS version from 18 to 17.
7. Dojo-kun English is required by the content check (overriding a PRD working assumption); the owner confirms. The dojo-kun cloze uses the `romaji` field with English as the prompt; story 1.5 confirms the field name against the entry schema.
