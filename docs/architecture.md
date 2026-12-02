# Keiko architecture (HLD, 1.1, approved 2026-11-30, revised after readiness rounds 1 to 3)

Phase 3 (Solutioning). Inputs: `docs/prd.md` (draft 0.2, section 7 "Resolved by the owner" overrides older text), `docs/product-brief.md`, `openspec/config.yaml`, `openspec/changes/white-belt-release-1/proposal.md`. Decisions are recorded as ADRs in `docs/adr/` (all Accepted by the owner, 2026-11-30). Facts about tools carry a source tag [S#] (list in section 14). Text tagged **[Reasoning]** is my inference, not a fetched fact.

Everything here is a trade-off. The aim is the least-worst set for Keiko's actual drivers, not a best architecture.

Revision 1.1 closes readiness-review findings on cloze and exam composition (section 5.6), FSRS configuration (section 7), the scenario step vocabulary (section 12), kata ordering windows in review (section 5.6), and records two planner assumptions (sections 6.4 and 7). Round 3 defines `needsMissedReview` and the missed-item review pass (section 8.1), makes the one-question-per-item rule apply per section across types, and excludes ordering questions shorter than `minSteps` from the exam pool (section 5.6).

---

## 1. Driving characteristics

Top three (the ones that decide the architecture), then the supporting ones.

| Rank | Characteristic | PRD source | Measure (fitness function) |
|---|---|---|---|
| 1 | **Parity** between web and native iOS | NFR-040, NFR-041, SM-4, FR-073, G-5 | 100% of shared acceptance scenarios pass on both platforms in CI. 100% of conformance vectors (SRS, selection, exam scoring, migration) pass in both languages. Both builds carry the same `contentVersion` hash or the release is blocked. 0 single-platform defects in the pilot. |
| 2 | **Privacy and offline operation** (local-only, no server) | NFR-001, NFR-020, NFR-021, NFR-022, FR-054, FR-060, NFR-050, SM-6 | 0 network requests carrying user data. 0 third-party trackers. Offline test passes for lesson, review, exam and graduation. After a forced kill, progress is kept up to the last completed answer. No server component exists to operate. |
| 3 | **Content extensibility and authorability** (data, not code) | G-4, FR-070 to FR-073, FR-008, FR-004, SM-1, SM-5, NFR-002 | A synthetic new belt is added with 0 source-code lines changed (diff shows content paths only) in at most 1 hour. The content check has 0 false negatives against a seeded-error corpus. The package is at most 5 MB. |

Supporting characteristics (kept to seven in total):

| # | Characteristic | PRD source | Measure |
|---|---|---|---|
| 4 | Accessibility | NFR-010 to NFR-013 | WCAG 2.2 AA audit on web, VoiceOver and largest Dynamic Type pass on iOS, for the 6 key journeys. |
| 5 | Durability and evolvability of progress (implicit) | FR-062, NFR-050, SM-6 | 0 progress-loss cases across app update, content update, schema migration (migration fixtures run in both languages). |
| 6 | Buildability and testability by a coding agent (implicit, C-6) | C-6, brief "biggest risk" | Each capability is a story-sized unit. Logic is pure and runs under a headless test runner on each platform. Runtime dependencies limited to an explicit per-platform allow-list: web react, react-dom, ts-fsrs; iOS swift-fsrs. |
| 7 | Near-zero cost (implicit) | OPEN-12 working assumption | Recurring cost is the Apple Developer Program fee only [S7]; web hosting and CI at 0 CAD on free tiers. |

Deliberately not driving: scalability, elasticity, availability. There is no server and no shared state, so these characteristics do not exist for this system. Saying so keeps us from paying for them. [Reasoning]

---

## 2. Candidate architectures and trade-offs

The domain logic is small and pure: lesson playback, answer grading, SRS scheduling, review queue selection, exam construction and scoring, progress reduction, migration. All of it is deterministic given content, progress, a date and a seed. [Reasoning]

| | **A. Two native implementations, one content package, conformance suite** (recommended) | **B1. Shared TypeScript core run in JavaScriptCore inside a SwiftUI shell** | **B2. Compiled shared core (Rust via bindings, or Kotlin Multiplatform)** | **C. Hosted web app plus thin native shell (WKWebView)** | **D. Thin clients over a hosted API** |
|---|---|---|---|---|---|
| Logic sharing | Logic written twice (TS, Swift). Everything that can be data is precomputed once in the content build. | Written once (TS). | Written once (Rust or Kotlin). | Written once (web). | Written once (server). |
| Parity (driver 1) | By test, not by construction. Medium-high with vectors and shared scenarios. | By construction for logic. UI parity still by shared scenarios. High. | By construction for logic. High. | By construction (one UI). Highest. | By construction for logic. |
| Privacy and offline (driver 2) | Full. No server. | Full. | Full. | Weak: needs a hosted origin and a service worker inside a shell. Offline on first launch is not guaranteed. | Violates NFR-020 and FR-060 (accounts or identifiers, server data). |
| Content extensibility (driver 3) | Full. Content is data consumed by both. | Full. | Full. | Full. | Full, but content served from a server. |
| Native iOS fit (owner's constraint) | True native SwiftUI. Native accessibility. | Native UI, JS engine for logic. | Native UI, foreign toolchain for logic. | Fails the intent: guideline 4.2 warns against a "repackaged website" [S9]. Owner ruled it out. | n/a |
| Agent buildability (driver 6) | Two small codebases in mainstream languages, each with a plain test runner. | Cross-language bridge (JSContext marshalling, errors across the boundary, two debuggers). | Third toolchain (Cargo or Gradle) plus binding generation in CI and Xcode. | Simple, but wrong product. | Adds a service to build and run. |
| Fallacies exposed | None (no network at runtime). | None. | None. | Network assumed for content and updates. | Reliability, latency, bandwidth, security all in play. |
| Hosting and cost | Static files, 0 CAD. | Same. | Same. | Same plus store review friction. | Server cost, data-protection duties. |
| Main cost | Duplicate logic (est. low thousands of lines per platform [Reasoning]). Drift risk. | Debug and build complexity. A wasteful runtime for a few hundred lines of logic. | Largest toolchain burden for the smallest logic. | Product intent. | Principle and cost. |
| Rework if wrong | Move to B1 later: logic is pure and already specified by vectors. | Move to A: replace the bridge with Swift. | High. | n/a | n/a |

### Recommendation: A, with three mitigations that make the duplication small

1. **Precompute in the content build, not at runtime.** The build tool (one implementation, TypeScript) generates lessons, the exercise bank (distractors, option order, cloze blanks, kata windows and shuffles) and the exam question pool. The apps only select and grade. There is no runtime random number generator; selection uses a specified FNV-1a 32-bit hash (section 6.3). This moves the most parity-sensitive logic (distractor choice, shuffles) out of the duplicated code.
2. **Conformance vectors and shared acceptance scenarios** in `spec/` are consumed by both platforms (section 12). The TypeScript implementation is the reference. Vectors are generated from it and checked in.
3. **Pure core, thin shell** on both sides, so the duplicated part is a small module with no UI imports. If the vectors keep failing (trigger in ADR-0001), fall back to B1 without redesigning the data model.

Why not B1 (the strongest challenger)? It buys logic parity by construction at the price of a bridge, two debug runtimes, and a JavaScript engine to run perhaps a few hundred lines of logic. With the exercise bank precomputed and everything else pure, the remaining duplicated logic is small enough that tests are a cheaper guarantee than a bridge. B1 is a live option if drift is observed. [Reasoning]

Why not B2? A third toolchain for an agent-built app with tiny logic is the clearest case of over-engineering in this table. [Reasoning]

Distributed-computing fallacies are respected by not distributing: the only network use is fetching static files on web (first load and updates). There is no runtime service call anywhere.

---

## 3. Architecture overview

**Style.** Per platform: a modular monolith with a pure core and a thin shell (functional core, imperative shell). System level: two independently deployable quanta (web app, iOS app), each with its own device-local data, coupled only by a build-time artifact (the content package) and a shared test suite. There is no runtime coupling between the quanta. [Reasoning]

**Domain partitioning** (bounded contexts, one ubiquitous language across both apps):

| Component (same name on both platforms) | Responsibility | PRD capability |
|---|---|---|
| `ContentStore` | Load the bundled package, verify `format`, `schemaVersion`, `contentVersion`, expose read-only queries. | content-model, offline |
| `Catalog` | Belts, modules, items, requirements, module unlock rules. | content-model, lessons |
| `LessonRunner` | Plays a precomputed lesson: present items, ask the practice questions, feedback, recap, resume snapshot. | lessons, kata-practice |
| `Scheduler` | Wraps FSRS-6; pure `schedule(state or none, grade, today) -> state`. The library instance is built once at bootstrap by the shell and injected (section 7). | srs-review |
| `ReviewQueue` | Picks due items, applies belt filter and session cap, handles same-session retry. Draws only questions whose `gradedItem` is non-null (section 5.6). Also serves the missed-item review pass, whose queue is the `needsMissedReview` list (section 8.1). | srs-review |
| `ExamEngine` | Eligibility, question selection from the pool by section and type, scoring against content-defined rules, graduation decision, derivation of `needsMissedReview` from a failed attempt (section 8.1). | belt-exam |
| `ProgressStore` | Single-document store plus `Migrator`, `Exporter`, `Importer`. | progress |
| `Shell` | Screens, navigation, accessibility, platform adapters (storage, clock, file picker, share). | all |

Terms (glossary): see PRD section 2. Added here: **exercise bank** (precomputed questions), **conformance vector** (a language-neutral input and expected output pair), **content package** (the compiled single JSON file), **ledger** (list of every released stable ID), **graded item** (the item whose SRS state a question answer updates; none for ordering questions), **needsMissedReview** (the ordered list of item IDs missed in the last failed exam attempt, which the missed-item review pass works through before a retake; section 8.1).

### 3.1 C4 context

```mermaid
C4Context
  title Keiko: System Context (C4 level 1)
  Person(student, "Student", "Dojo student studying belt content on a phone or laptop")
  Person(owner, "Owner and content author", "Edits content files, reviews milestones")
  System(keiko, "Keiko", "Study aid: lessons, SRS review, kata practice, belt exam. Runs on the student's device. No account, no personal data.")
  System_Ext(github, "GitHub", "Public repository, CI, and static hosting of the web app")
  System_Ext(apple, "Apple App Store and TestFlight", "Distributes the native iOS app")
  Rel(student, keiko, "Studies with, offline after first load")
  Rel(owner, github, "Commits content and code, reviews pull requests")
  Rel(github, keiko, "Builds, tests, publishes web app")
  Rel(owner, apple, "Uploads iOS builds")
  Rel(apple, student, "Delivers iOS app")
```
Legend: person = human actor; System = software system in scope; System_Ext = external system we do not control. Arrows read "source uses/does X to target". The student never sends data to any system.

### 3.2 C4 container

```mermaid
C4Container
  title Keiko: Containers (C4 level 2)
  Person(student, "Student")
  Person(owner, "Owner")
  System_Boundary(repo, "Public monorepo (build time)") {
    Container(src, "Content source", "YAML files + JSON Schema + id ledger + srs.yaml", "Authored belts, modules, entries, kata, exam rules, SRS parameters")
    Container(tool, "Content tool", "TypeScript CLI (Node)", "check, build, release: validates, precomputes exercise bank and lessons, emits one package and test fixtures")
    Container(spec, "Conformance suite", "JSON vectors, fixtures, acceptance scenarios, test IDs", "Shared by both platforms")
    Container(pkg, "Content package", "keiko-content.json", "Versioned, hashed, at most 5 MB")
  }
  System_Boundary(web, "Web quantum (static hosting)") {
    Container(webapp, "Web app", "TypeScript, React, Vite; service worker", "UI plus pure core")
    ContainerDb(webstore, "Web storage", "localStorage document + Cache Storage", "Progress, precached app shell and content")
  }
  System_Boundary(ios, "iOS quantum (App Store or TestFlight)") {
    Container(iosapp, "iOS app", "Swift, SwiftUI; KeikoCore Swift package", "UI plus pure core")
    ContainerDb(iosstore, "iOS storage", "JSON file in Application Support", "Progress document")
  }
  System_Ext(pages, "Static host", "GitHub Pages")
  Rel(owner, src, "Edits")
  Rel(src, tool, "Read by")
  Rel(tool, pkg, "Emits")
  Rel(tool, spec, "Emits fixtures for")
  Rel(pkg, webapp, "Copied into build")
  Rel(pkg, iosapp, "Bundled into app")
  Rel(spec, webapp, "Verifies (Vitest, Playwright)")
  Rel(spec, iosapp, "Verifies (XCTest, XCUITest)")
  Rel(student, webapp, "Uses")
  Rel(student, iosapp, "Uses")
  Rel(webapp, webstore, "Reads and writes progress")
  Rel(iosapp, iosstore, "Reads and writes progress")
  Rel(pages, webapp, "Serves static files to the browser")
```
Legend: Container = separately runnable or deployable unit; ContainerDb = data store; boundaries group what deploys together. All runtime data flow is device-local.

---

## 4. Repository layout (monorepo, C-4)

```
content/            authored YAML, belts.yaml, srs.yaml, schema/, id-ledger.yaml
tools/content/      TypeScript CLI: check, build, release
spec/vectors/       language-neutral vectors (JSON)
spec/fixtures/      synthetic content packages and progress files used by vectors and scenarios;
                    each progress fixture names the package it pairs with
spec/acceptance/    scenarios traced to FR IDs (JSON, compiled from the PRD ACs)
spec/test-ids.json  the test ID contract: one list used as data-testid on web and accessibilityIdentifier on iOS
web/                React app, src/core is pure TypeScript (no DOM)
ios/                Xcode project; KeikoCore Swift package (no UI imports); KeikoUITests
docs/ openspec/
build/              generated, not committed: keiko-content.json
```
One entry point: `make content`, `make test`, `make web`, `make ios-test`, so the agent has one place to look. [Reasoning]

---

## 5. Content pipeline

```mermaid
flowchart LR
  A[content/*.yaml authored by owner] --> B[tools/content check]
  B -->|errors by item and field| X[build fails]
  B --> C[tools/content build]
  C --> D[build/keiko-content.json with contentVersion hash]
  C --> E[spec/vectors fixtures from the reference]
  D --> W[web build: copied to public, precached]
  D --> I[iOS build: bundled resource]
  W --> G{release gate: same contentVersion in both?}
  I --> G
```
Legend: rectangles are artifacts or tools; the diamond is a CI gate (NFR-041).

### 5.1 Authoring format

YAML files, one file per module plus entry files, because the owner edits by hand, needs comments for notes such as "confirm with sensei", and the diffs review well in a public repo. [Reasoning] Risk: YAML 1.1 reads bare `no` and `on` as booleans, and both are common romaji words. Mitigations: the schema requires every text field to be a string, so a mis-parsed boolean fails the check loudly; the tool uses a YAML 1.2 parser. Only the tool reads YAML. The apps never parse YAML, only the compiled JSON, which removes a parser dependency from iOS.

Layout:
```
content/belts.yaml                 order of all seven belts, names EN/FR, colour, categories dictionary
content/belts/<belt>/belt.yaml     modules in order, requirements (FR-007), exam rules
content/belts/<belt>/modules/NN-<slug>.yaml
content/entries/vocab/<topic>.yaml, content/entries/dojo-kun.yaml, content/entries/kata/<kata>.yaml
content/srs.yaml                   FSRS parameters copied into the package srs block (section 7)
content/id-ledger.yaml             every released ID, with status active or retired (+ replacedBy)
content/schema/*.json              JSON Schema, human-documented (FR-072)
```

### 5.2 The content check (FR-071)

Runs in CI on every pull request and locally. It reports by item and field. Rules:

- Schema validity: required fields and types (FR-003, FR-005, FR-006), all text fields are strings.
- Required languages: EN and FR on every shipped entry (dojo-kun English per OPEN-10 outcome; the owner is asked to confirm, since it overrides a PRD working assumption).
- Unique stable IDs; valid cross-references; no dangling links.
- Module positions unique and contiguous (FR-002). Kata steps contiguous with no duplicates (FR-006). Exactly 7 dojo-kun lines numbered 1 to 7 (FR-005). Belt order is a prefix of the canonical order (FR-001).
- Verification: any `verification: unverified` entry fails the release check unless it has an explicit `waiver` string; waived entries are listed in the report (FR-004).
- Lesson size 3 to 10 per lesson (FR-010).
- Exam definition feasible: enough source items per section and per type (section 5.6), enough distinct items that no item is needed twice in a section, enough windows of at least `minSteps` steps, `types` counts sum to `questions`, guess-pass probability at most 1% (FR-045, section 8).
- Cloze feasibility: every dojo-kun line yields a blank and at least 3 distinct distractors (section 5.6).
- SRS parameters: `content/srs.yaml` has `enableShortTerm: false` and empty `learningSteps` and `relearningSteps` (section 7), 21 weights.
- Package size at most 5 MB (NFR-002).
- ID ledger: no released ID disappears unless marked retired; no ID is renamed (FR-008).
- Provenance: an entry marked `provenance: third-party` fails the release check (C-2).
- A seeded-error corpus of bad packages must all fail (SM-5 counter-metric, 0 false negatives).

### 5.3 The build (one implementation)

- Normalises to one JSON file `keiko-content.json`: `format`, `schemaVersion`, `contentVersion` (first 12 hex chars of SHA-256 over the canonical JSON excluding that field), `srs` parameters (from `content/srs.yaml`), belts, modules, items, kata, requirements, lessons, exercise bank, exam definition and pool.
- **Lessons**: for a module of n items, the number of lessons is ceil(n / 8) with sizes as even as possible (n=9 gives 5 and 4; n=10 gives 5 and 5). Authors may override with an explicit `lessons:` list. A module with fewer than 3 items fails the check unless it carries an explicit single-lesson override (FR-010).
- **Exercise bank**: for each vocabulary entry, at least 2 variants of each of 3 types (kanji to meaning, romaji to meaning, EN or FR to romaji; FR-012). Distractors are chosen deterministically: candidates from the same category (falling back to other categories), excluding homonyms and the answer, ranked by FNV-1a hash of `itemId:variant:candidateId`, top 3. Option order is precomputed. Dojo-kun and kata questions follow section 5.6.
- **Lesson practice sequence** is precomputed as a list of question IDs. Wrong-answer requeue is the only runtime behaviour. Lesson practice may include ordering questions; they grade nothing in SRS.
- Emits conformance fixtures (`spec/vectors/`) from the TypeScript reference.

### 5.4 Versioning and delivery to both apps

- `schemaVersion` (integer) changes only for breaking format changes. Each app declares the range it supports and refuses a newer package, keeping its bundled one.
- `contentVersion` is the hash; progress records the last seen value for migration (section 6.4).
- Web: the package is copied into the static build and precached by a service worker; updates are applied at the next launch, never mid-lesson. iOS: the package is a bundled resource, so content works offline from first launch (NFR-001). A content update on iOS ships as a new app version (OPEN-15 working assumption).
- Both builds consume the same CI-built `keiko-content.json` artifact; the release job compares hashes (NFR-041).

### 5.5 Adding a new belt with no code change (FR-070, SM-5)

1. Add the belt to `content/belts.yaml` in canonical order (name EN/FR, colour, categories) and create `content/belts/<belt>/belt.yaml` plus module files.
2. Add or reuse entries (new IDs only; earlier IDs stay valid so earlier-belt SRS review works, FR-032).
3. Define the exam in `belt.yaml`: sections, question counts, types, options, minimums, pass mark, retake rule.
4. Run the check; fix reported errors; open a pull request. The diff shows content paths only.
5. Both apps pick it up at the next build. UI is generic: belt names, colours (always with a text label), category labels and exam rules all come from content.

Limits, stated honestly: a new belt that stays within the three module types (vocabulary, dojo-kun, kata) and the existing exercise types needs no code. A genuinely new module or exercise type is a code change on both platforms plus new vectors. [Reasoning]

### 5.6 Cloze and exam composition (closes readiness finding 2 and finding 7)

This section is the single definition used by stories 1.5 (bank) and 7.1 (exam).

**Cloze blank rule (dojo-kun).** Input is the line's `romaji` text, the recited form, shown with its English meaning as the prompt. [Reasoning: I have not seen the dojo-kun entry schema; story 1.5 confirms the field name.]
1. Tokenise on single spaces and strip punctuation. Candidate tokens are those with at least 3 letters; if a line has none, every token is a candidate.
2. Variant 1 blanks the longest candidate (first occurrence on a tie). Variant 2 blanks the second longest distinct candidate (first occurrence on a tie). A line with a single candidate has one variant.
3. Authors may override per entry with `cloze: [tokenIndex, ...]` (content-defined; the check validates the indexes).

**Cloze distractor rule.** Options are literal romaji tokens, not item references. Candidates are the tokens (stripped, lower case) of the other six lines, excluding any equal to the answer. Rank candidates by FNV-1a of `itemId:cloze:variant:candidate`, take the top 3 distinct, place the answer by the same hash rule as other questions (option order is precomputed). If fewer than 3 distinct candidates exist the check fails and the author adds `distractors: [..]` on the entry. The guess model (p = 0.25) assumes these are plausible; this is weaker than same-category vocabulary distractors, a stated limit. [Reasoning]

**Question shapes** (the bank). Every question has `id`, `type`, `gradedItem` (item whose SRS state this answer updates, or `null`), and either an item-based or ordering form:

```json
{ "id": "q.voc.hiji-uchi.kanji-to-meaning.1", "type": "kanji-to-meaning", "item": "voc.hiji-uchi",
  "gradedItem": "voc.hiji-uchi", "optionKind": "item",
  "options": ["voc.hiji-uchi","voc.x","voc.y","voc.z"], "answer": 0 }

{ "id": "q.dk.3.cloze.1", "type": "cloze", "item": "dk.3", "gradedItem": "dk.3",
  "blank": 2, "optionKind": "text",
  "options": ["token-a","token-b","token-c","token-d"], "answer": 1 }

{ "id": "q.kata.ichi.window.04", "type": "ordering", "scope": "kata", "gradedItem": null,
  "steps": ["ks.ichi.007","ks.ichi.005","ks.ichi.006","ks.ichi.008","ks.ichi.009"],
  "answer": ["ks.ichi.005","ks.ichi.006","ks.ichi.007","ks.ichi.008","ks.ichi.009"] }
```
`optionKind` is `item` (options are item IDs, rendered by the app in the chosen language) or `text` (options are literal romaji strings). An ordering question has no `item`; its `steps` are shown in a precomputed shuffled order that is never the identity (FR-020, FR-021), and its score is all or nothing.

**Bank contents per module type.**
- Vocabulary: at least 2 variants of each of 3 types (section 5.3).
- Dojo-kun: 2 cloze variants per line (1 where a line has a single candidate), plus 4 precomputed distinct, non-identity shuffles of the 7-line ordering question.
- Kata: at least 2 "what is move N" variants per step (`type: move-n`, options are step item references), plus ordering questions for the whole kata and for windows of 3 to 8 steps (a window start and length per question, each with a non-identity shuffle).

**Ordering and SRS (decision, finding 7).** Ordering questions, whether the dojo-kun lines or a kata window, never change any item's FSRS state: their `gradedItem` is `null`. They appear in lessons (practice) and in exams only, where they score as one question. The review queue draws only questions with a non-null `gradedItem`, so a kata step is reviewed through its "what is move N" variants and a dojo-kun line through its cloze variants. Kata steps do enter SRS (each `ks.` item); two kata of about 20 steps add about 40 reviewable items, which the session cap bounds (risk 16).

**Exam section schema** (extends section 6.2):
- `types: { <type>: <count> }` gives the number of questions of each type; the counts must sum to `questions`. For vocabulary the types are the three vocabulary types; where `types` is omitted the check applies an even spread with the remainder going to types in listed order.
- `minSteps` (ordering types only, default 5) is the smallest window the exam may draw; the guess-pass check uses it as the worst case. The exam pool excludes every ordering question with fewer than `minSteps` steps. Windows of 3 or 4 steps stay in the bank for lessons and practice; they are not drawn into an exam, not counted by the pool rule, and not used by the guess-pass check. A whole-kata ordering counts when the kata has at least `minSteps` steps. A kata shorter than `minSteps` contributes no exam ordering question.
- Selection per section: process the section's types in the order listed in `types`. For each type, order its eligible pool by `hash("exam:" + belt + ":" + k + ":" + questionId)` and take the first `count`, subject to: at most one question per item **per section**, counted across all of the section's item-based types, not per type. An item used by an earlier type is skipped by later types. Example: the 20 white vocabulary questions use 20 different items even though three types are mixed, and 7 cloze from 7 lines means one per line. The check fails if the section has fewer distinct items than item-based questions. Ordering questions have no item, so the rule does not apply to them. Ordering windows must be distinct and must not share a start step; the dojo-kun ordering is one of its 4 shuffles.
- Pool rule (check warns, does not fail): for each type, eligible pool size (after the `minSteps` exclusion) at least 2 times its count, and at least 2 for a count of 1. The check fails if the eligible pool is smaller than the count. This replaces the earlier per-section "2 times the question count" rule, which the dojo-kun section (8 questions, 8 source items) could never satisfy.

---

## 6. Data schemas

### 6.1 Stable IDs

Grammar: `^[a-z0-9]+(\.[a-z0-9-]+)+$`, assigned once, opaque to meaning, never reused. Prefixes: `belt.`, `mod.`, `voc.`, `dk.` (dojo-kun line), `kata.<kata>`, `ks.<kata>.<nnn>` (kata step, sequence number assigned at creation, separate from `index`), `req.`, `q.` (generated). Homonyms get distinct IDs (`voc.uchi-strike`, `voc.uchi-inside`). Editing text never changes an ID (FR-008). The ledger makes this enforceable in CI.

### 6.2 Content (authoring, illustrative)

```yaml
# content/entries/vocab/strikes.yaml  (illustrative values)
- id: voc.hiji-uchi
  kanji: 肘打ち
  romaji: hiji uchi
  en: elbow strike
  fr: frappe du coude
  category: strike
  verification: verified     # verified | unverified
  notes: { en: "", fr: "" }  # optional
  waiver: ""                 # optional; lets an unverified entry ship, listed in the report
```
```yaml
# content/belts/white/belt.yaml (shape only)
id: belt.white
modules: [mod.white.stances, mod.white.strikes, mod.white.dojo-kun, mod.white.kata-ichi]
requirements:
  - { id: req.white.strikes, category: strike, items: [voc.hiji-uchi, ...] }
exam:
  enabled: true
  passPct: 80
  retake: { requireMissedReview: true, cooldownHours: 0 }
  sections:
    - { id: vocab,    source: vocab,    questions: 20, options: 4, minPct: 70,
        types: { kanji-to-meaning: 7, romaji-to-meaning: 7, meaning-to-romaji: 6 } }
    - { id: dojo-kun, source: dojo-kun, questions: 8,  options: 4, minPct: 75,
        types: { cloze: 7, ordering: 1 } }
    - { id: kata,     source: kata,     questions: 10, options: 4, minPct: 70, minSteps: 5,
        types: { move-n: 6, ordering: 4 } }
```
```yaml
# content/srs.yaml (see section 7 for why each value is pinned)
algorithm: fsrs-6
requestRetention: 0.9
maximumInterval: 365
enableFuzz: false
enableShortTerm: false
learningSteps: []
relearningSteps: []
weights: [ ...21 numbers, generated once from the pinned reference library's FSRS-6 preset and committed... ]
```
The compiled package has the same entities as keyed maps (`items`, `modules`, `belts`, `kata`, `bank`, `lessons`, `exam`), plus:
```json
{ "format": "keiko-content", "schemaVersion": 1, "contentVersion": "9f2c1a7b04de",
  "srs": { "algorithm": "fsrs-6", "requestRetention": 0.9, "maximumInterval": 365,
           "enableFuzz": false, "enableShortTerm": false,
           "learningSteps": [], "relearningSteps": [],
           "weights": ["21 values copied from content/srs.yaml"] } }
```
Question shapes are defined in section 5.6. Options for item-based questions are item references; the app renders the field and language. This keeps one bank for any UI-language decision (OPEN-05).

### 6.3 Selection hash (the only "randomness")

FNV-1a 32-bit over UTF-8 bytes. Exam questions for attempt k of a belt are chosen per section and per type as in section 5.6, ordered by `hash("exam:" + belt + ":" + k + ":" + questionId)`. Review variant for an item is `reviewCount mod variants`, over the item's questions with a non-null `gradedItem`. The missed-item review pass (section 8.1) uses the same rule. Same inputs give the same questions on both platforms and make every test reproducible. Retakes differ because `k` increases.

### 6.4 Progress (on device)

One JSON document, identical on both platforms and identical to the export format:

```json
{
  "format": "keiko-progress", "schemaVersion": 1,
  "contentVersion": "9f2c1a7b04de",
  "currentBelt": "belt.white",
  "graduated": { "belt.white": null },
  "items": {
    "voc.hiji-uchi": { "fsrs": { "d": 5.2, "s": 3.1, "reps": 2, "lapses": 0, "last": "2026-12-01", "due": "2026-12-04" },
                       "right": 3, "wrong": 1, "learned": "2026-11-30" }
  },
  "exam": { "belt.white": { "attempts": 0, "best": null, "needsMissedReview": [], "passed": null } },
  "inProgress": { "lesson": null, "review": null },
  "settings": { "streak": false, "sessionSize": 20 }
}
```
Notes:
- Dates are local calendar dates (`YYYY-MM-DD`); the scheduler takes `today` as an input. No device ID, no timestamps beyond dates, no identifiers (NFR-020).
- **When an item is learned (planner assumption, now a rule).** An item becomes learned when the lesson that contains it finishes, not when the item is first shown and not on a per-answer basis. At that moment each item in the lesson gets `learned` set to the finish date and its initial SRS state (section 7). A lesson abandoned part way, or discarded after a content update, learns nothing. Lesson-answer correctness does not affect this.
- Module completion is derived, not stored: a module is complete when every item in it is `learned`. This avoids storing lesson IDs and makes content edits safe.
- `inProgress` snapshots record the question IDs and `contentVersion`; if the version differs on open they are discarded (answered items are already saved, so no progress is lost; FR-015 loses only a mid-lesson position after a content update).
- The `fsrs` block carries the algorithm in `settings`/schema notes (`fsrs-6`) so a future change of algorithm is a migration.
- `needsMissedReview` is an ordered, deduplicated list of item IDs (never question IDs). It is written when a failed attempt is scored, shrinks as the review pass answers items, and is empty after a passed attempt or once the pass is complete (section 8.1).

### 6.5 Migration

Two independent kinds, both pure functions with shared fixtures in `spec/vectors/migration/`:

1. **Progress schema migration**: `schemaVersion` N to N+1 chain, run on load and on import. Before migrating, the previous document is kept as `progress.bak` (last known good). Progress newer than the app is not opened (read-only message), never downgraded.
2. **Content migration** on `contentVersion` change, by ID: unknown IDs in progress are looked up in the package's retired map; if `replacedBy` exists, the record moves (on merge, keep the record with the higher stability); otherwise it is dropped from review without error (FR-062 AC2). IDs in `needsMissedReview` follow the same `replacedBy` and retired rule. New items start unlearned; their module becomes incomplete again, but graduation is never reversed (FR-047).

---

## 7. SRS algorithm (ADR-0005)

| | SM-2 | FSRS (recommended: FSRS-6, default weights) |
|---|---|---|
| Model | Interval 1 day, 6 days, then previous interval times E-factor; E-factor starts at 2.5, floor 1.3; quality 0 to 5; below 3 restarts the sequence and leaves E-factor unchanged [S5] | Per item state: difficulty, stability, retrievability; interval chosen from a desired retention; FSRS-6 uses 21 weights; the project's current version is FSRS-7 with 34 parameters [S1][S2][S4] |
| Fit with binary grading | Poor. We can grade only correct or wrong (multiple choice). With q fixed at 4 for correct, E-factor never moves, so every item follows 1, 6, 15, 38 days. [Reasoning] | Good. Again and Good drive difficulty and stability per item, so weak items grow slower. |
| Needs tuning data | None | Defaults only; optimisation needs review history and tooling we will not have. Defaults are population-fitted to other learners and cards, so the retention gain for this content is unproven. [Reasoning] |
| Implementations | Trivial (about 15 lines), exact parity | Libraries exist: ts-fsrs (MIT, defaults to FSRS-7, v6 needs Node 24 or later) [S3][S18]; swift-fsrs (MIT, FSRS-5 and FSRS-6) [S4][S19] |
| Parity risk | Negligible | Medium: the two libraries default to different FSRS versions. Floating-point results can differ in the last bits. |
| Meets FR-031 a to d | Yes | Yes (verified by vector properties) |

**Recommendation: FSRS-6, weights and parameters stored in the content package** (`srs` block, authored in `content/srs.yaml`), binary grading (wrong = Again, right = Good). No response-time grading (it would add nondeterminism and penalise slower or assistive-technology users [Reasoning]). Fuzz disabled so scheduling is deterministic.

### 7.1 Whole-day intervals: short-term scheduling is off (closes readiness finding 3)

Keiko schedules in whole days from calendar dates. A library that applies minute-scale learning steps (for example 1 minute then 10 minutes) would give a new card graded Good a `due` of minutes, which contradicts FR-031, story 2.3 and the date-only progress document. So both platforms pin: short-term scheduling off, learning steps empty, relearning steps empty, fuzz off, FSRS-6 weights passed explicitly.

What was fetched and what was not:

| Setting (package key) | ts-fsrs v6 [S18] | swift-fsrs [S19] |
|---|---|---|
| Short-term on/off (`enableShortTerm`) | Option `enableShortTerm` exists (README example sets it true). Default not stated in the README. | Not mentioned in the fetched README. Name and existence **unconfirmed**. |
| Learning steps (`learningSteps`) | `learningSteps` (example `['1m','10m']`). Default **unconfirmed** (believed 1m and 10m). | `learningSteps` (example `["1m","10m"]`), documented as configurable with FSRS-6. Default not stated. |
| Relearning steps (`relearningSteps`) | `relearningSteps` (example `['10m']`). Default **unconfirmed**. | `relearningSteps` (example `["10m"]`). Default not stated. |
| Fuzz (`enableFuzz`) | `enableFuzz` (example false). Default **unconfirmed** (we always set it). | Not mentioned in the fetched README. **Unconfirmed**. |
| Retention (`requestRetention`) | named `desiredRetention` in v6. | `requestRetention` per ADR text; not shown in the fetched README. **Unconfirmed**. |
| Maximum interval | `maximumInterval` (example 36500). | Not mentioned in the fetched README. **Unconfirmed**. |
| Weights | `weights` (omit to use the preset for the selected version). | `w` (21 weights is FSRS-6, `FSRSDefaults.defaultWv6`). With `w` omitted the 19-weight FSRS-5 setup is used, so FSRS-6 weights must be passed explicitly. |
| Selecting FSRS-6 | `DefaultScheduler()` defaults to FSRS-7; the option that selects version 6 is **unconfirmed** (the README mentions a `version` option when omitted). | Choose by passing 21 weights. |

The package keys are Keiko's own camelCase names; each wrapper maps them to the library's option names, so a library rename is a one-file change.

Because the defaults and the effect of empty steps are not confirmed, the proof is a conformance vector, not an assumption: for a new card graded Good, `due` must be at least 1 day after `last` (and for any first-answer review likewise). The wrapper does not clamp or repair; if the vector fails on either platform, the configuration is wrong. If a library cannot be configured to whole days at all, the ADR-0005 fallback applies (vendor the code, or SM-2).

### 7.2 Async construction and the pure Scheduler

ts-fsrs v6 examples build the default scheduler with `await DefaultScheduler()`, so construction is asynchronous; the calls to create a card, preview and review appear without `await`, so scheduling looks synchronous (the README does not state this explicitly) [S18]. swift-fsrs calls are synchronous and throwing (`try fsrs.next(card:now:grade:)`), and the `FSRS` instance is immutable and Sendable [S19].

Wrapping rule: the shell builds the library scheduler once at bootstrap (an `await` on web, a plain initialiser on iOS) from the package `srs` block and injects it into the `Scheduler` component. The core function stays `schedule(state or none, grade, today) -> state`, where `none` means a brand new card. If the pinned ts-fsrs review call proves to be asynchronous, only the web `Scheduler` return type becomes a promise; the vectors, the state shape and the Swift side are unchanged.

### 7.3 Initial state and the interval rule

- **Initial SRS state (planner assumption, now a rule):** a new card graded Good on its `learned` date, that is `schedule(none, Good, learnedDate)`. It ignores how the student answered during the lesson. [Reasoning: lesson practice is requeue-until-right, so its correctness carries little signal.] Story 4.1 vectors start from this.
- **Wrong-answer rule (rewording of FR-031 AC2 and story 2.3 AC-4):** a wrong answer gives an interval that is not longer than the previous interval, and strictly shorter when the previous interval is above 1 day. It is also never longer than the interval a correct answer would give from the same state. Equality is allowed for same-day reviews, for "practise anyway" reviews of items not yet due, and when the previous interval is 1 day, where "shorter" cannot exist in whole days. [Reasoning: FSRS-6 sets the post-lapse stability at no more than the prior stability; the strict part could still tie after rounding, so story 4.1 checks it against the pinned library and, if a tie occurs, relaxes the rule to equality rather than altering the algorithm.]
- In a review session a wrong item is asked again once more, but only the first answer is scheduled (ADR-0005).

### 7.4 How parity of scheduling is guaranteed

- Both apps wrap the library behind one `Scheduler` interface and feed it local dates as UTC midnight, so time of day and time zone cannot differ. Intervals are whole days.
- Both apps are configured from the same package `srs` block, so a library default (FSRS-7 in ts-fsrs, FSRS-5 weights in swift-fsrs) can never be used by accident.
- Conformance vectors: at least 200 generated review sequences (grade lists with dates, including a first Good review, same-day relearning and long gaps) with expected state after each step from the TypeScript reference. Pass rule: `due` and interval identical; difficulty and stability within 1e-9 relative. Property tests for FR-031 a to d run on both sides.
- Library versions are pinned exactly. A version bump must pass the vectors unchanged.

Fallback trigger: if the Swift wrapper cannot meet the vectors after one corrective cycle, or either library is unmaintained, vendor the MIT-licensed code or switch to SM-2 (a Scheduler swap plus a progress migration).

---

## 8. Exam construction (ADR-0008)

Option C (owner decision). Content-defined (FR-041, FR-043); the values below are proposed defaults for the white belt. Composition rules (types, blank rule, pool rule) are in section 5.6.

| Section | Questions | Options | Minimum | Content |
|---|---|---|---|---|
| Vocabulary | 20 | 4 | 14 correct (70%) | Kanji to meaning 7, romaji to meaning 7, meaning to romaji 6, over the belt's vocabulary |
| Dojo-kun | 8 | 4 (cloze); ordering of 7 lines | 6 correct (75%) | `types: cloze 7, ordering 1`: 7 cloze (one per line) plus 1 ordering of the 7 lines |
| Kata | 10 | 4 (move N); ordering of at least 5 steps | 7 correct (70%) | `types: move-n 6, ordering 4`: 6 "what is move N", 4 ordering windows |

- Total 38 questions. **Pass mark 80% overall** (31 of 38 correct, since 30 of 38 is 78.9%) **and every section at or above its minimum.** At about 12 seconds a question the exam takes about 8 minutes [Reasoning], close to the SM-3 median-session ceiling of 10 minutes; counts are content values, so they can shrink.
- **Retake rule (proposed):** unlimited retakes, no clock cooldown (avoids time-zone and clock-change differences between platforms), but the student must first complete the missed-item review pass (`requireMissedReview`, defined in section 8.1). Questions differ per attempt via the attempt number in the selection hash (section 6.3); the dojo-kun section varies through its 2 cloze variants per line and its 4 ordering shuffles.
- Source: only the belt's own items (FR-044). Pool rule per type as in section 5.6 (the check warns below 2 times the type's eligible pool count; windows below `minSteps` are not in the pool).
- Eligibility: all modules of the belt complete (FR-040). R1a content sets `exam.enabled: false` because the kata section cannot be built until kata modules exist.

**Guess-pass probability (FR-045).** Model: independent uniform random guesses. Per-question success: 1/options for multiple choice; 1/k! for ordering k steps (at least 1/120 for 5 steps, 1/5040 for the 7 dojo-kun lines). Windows below `minSteps` are not in the exam pool, so they never enter this model.

Passing requires every section minimum and the overall mark, so the pass probability is at most that of any single section. The first hand calculation below is deliberately conservative and is **a loose upper bound, not an expected value**:

- Vocabulary, X ~ Binomial(20, 0.25), P(X >= 14) = about **2.95e-5 (0.003%)** (exact value used by the check: 2.951e-5).
- Dojo-kun, conservative bound treating the ordering question as p = 0.25, Binomial(8, 0.25), P(X >= 6) = about **4.2e-3**.
- Kata, conservative bound treating all 10 as p = 0.25, P(X >= 7) = about **3.5e-3**.
- Multiplying these gives **about 4e-10**. This figure is a loose upper bound: it treats every ordering question as a one-in-four guess and ignores the overall 31 of 38 rule.

**Exact joint value (what the check computes).** With the real per-question probabilities (ordering of the 7 dojo-kun lines at 1/5040, kata windows at 1/120), the section values are about 2.951e-5 (vocabulary), 1.3e-3 (dojo-kun) and 9.9e-6 (kata), and the joint probability including every section minimum and the 31-of-38 overall mark is about **4.5e-17**. The independent readiness review computed this exact value, and I re-derived the three section figures by hand and agree within rounding. The product of the three section probabilities alone, ignoring the overall mark, is about 3.8e-13 [Reasoning]. Implementers must treat the content check's dynamic-programming result as authoritative; the 4e-10 figure is never a test expectation. All of these sit far below the 1% target.

The content check recomputes the exact joint probability by dynamic programming (heterogeneous per-question probabilities, section minimums, overall mark) and fails a belt above 1%. Caveat: real students can eliminate implausible distractors, so the 1% is a model bound; the distractor rules (same category for vocabulary, tokens of other lines for cloze) are what keep the model honest.

### 8.1 needsMissedReview and the missed-item review pass

**Derivation**, run once when a failed attempt is scored:
1. A missed item-based question adds its `gradedItem`.
2. A missed ordering question adds every item it covers: all steps of the kata window or whole-kata ordering, or all 7 dojo-kun lines. It has no `gradedItem` of its own.
3. The list is deduplicated, follows the attempt's question order (section order from `belt.yaml`, then selection order), and **replaces** any earlier list, so it describes the last failed attempt only.
4. A passed attempt, or `requireMissedReview: false`, leaves it empty.

Example (also a vector): the attempt misses the vocabulary question on `voc.hiji-uchi`, the cloze on `dk.3`, the dojo-kun ordering, and a kata window over `ks.ichi.005` to `ks.ichi.009`. The list is `voc.hiji-uchi`, `dk.3`, `dk.1`, `dk.2`, `dk.4`, `dk.5`, `dk.6`, `dk.7` (`dk.3` is not repeated), then `ks.ichi.005` through `ks.ichi.009`.

**The review pass.**
- When the list is non-empty, the exam offers the pass instead of a retake. The pass is a review session whose queue is exactly the list.
- It asks one graded question per item, chosen by the normal review-variant rule (section 6.3). Kata steps get their move-N question, dojo-kun lines their cloze question, vocabulary its three types.
- It is graded as normal SRS review: the first answer is scheduled through `Scheduler` (wrong = Again, right = Good). It ignores due dates and the session cap. Interval equality for not-yet-due items follows section 7.3.
- A wrong answer is re-asked once later in the same pass. The re-ask is not scheduled (ADR-0005).
- An item leaves the list as soon as its first answer is saved. The pass is complete when every item has been answered once, that is, when the list is empty. It is persisted per answer, so a forced kill resumes with the remaining items. A final re-ask not reached does not block completion.
- The retake unlocks when the list is empty. The new attempt increments `attempts` and uses the next `k` in the selection hash.

The `exam-scoring` conformance vectors (story 7.1) include a `needsMissedReview` derivation case. Inputs are per-question results from a scored attempt and the output is the list. It covers a missed item-based question, a missed ordering question with overlap, a passed attempt, and `requireMissedReview: false`.

---

## 9. Storage on each platform (ADR-0006)

| | Web | iOS |
|---|---|---|
| Progress | One JSON document in `localStorage` under a versioned key, written after every completed answer. The progress document is small (tens of kilobytes for about 150 items [Reasoning]). Wrapped behind a `ProgressStore` interface so IndexedDB can replace it locally. | One JSON file in Application Support, written atomically after every completed answer. No SwiftData or Core Data: the document is also the export format, so storage and export cannot drift. |
| Content | Service worker precache (Cache Storage) with the content hash in the cache name. | Bundled resource in the app. |
| Backup | None by us. Export file (FR-063). | Included in the user's own device backup by default [Reasoning]; nothing reaches us. |
| Eviction risk | **Real on iOS Safari.** WebKit's ITP deletes all script-writable storage after seven days of Safari use without user interaction on the site; Home Screen web apps keep their own counter [S15]. WebKit may also evict whole origins by least-recently-used order under storage pressure [S14]. `navigator.storage.persist()` exists and WebKit grants it by heuristics such as Home Screen use [S14]. | Not applicable. |
| Mitigation | Request `persist()`, show an install and export hint on iOS Safari, remind about export, and point iOS students to the native app. | |

Export and import (FR-063): export writes the progress document as `keiko-progress-<date>.json`. Import validates strictly (schema, size cap of 1 MB, known IDs only), migrates, shows a summary (belt, items learned) and **replaces** current progress after confirmation. Merge is deferred (needs conflict rules). Cross-platform import works because the format is the same (OPEN-04 working assumption).

---

## 10. Hosting, distribution and cost (ADR-0009)

**Web.** Recommended: GitHub Pages deployed from CI. Limits: published site at most 1 GB, soft 100 GB per month bandwidth, soft 10 builds an hour (not applying to custom Actions workflows), and **not for commercial use** [S11]. Keiko is free (NG-8), so this fits. Alternative: Cloudflare Pages free plan, static asset requests free and unlimited, 20,000 files per site, 25 MiB per asset, 500 builds a month [S12][S13]. Choose Cloudflare if monetisation or custom headers are ever needed. A project site is served under a sub-path, so the build sets a base path. [Reasoning]

**iOS.**
| | TestFlight | App Store |
|---|---|---|
| Reach | Up to 10,000 external testers, up to 100 internal [S6] | Public |
| Review | First build sent to review when adding external testers; later builds may not need full review [S6] | Full App Review; guideline 4.2 requires more than a repackaged website, which a native SwiftUI app satisfies [S9] |
| Expiry | Each build is testable for up to 90 days; invited testers can keep testing after the build goes live on the App Store [S6] | None |
| Fit | Pilot (SM-2, SM-3, 8 to 10 students) | Dojo-wide and later belts |

Recommendation: TestFlight for the R1a pilot; App Store at R1b. Both need the Apple Developer Program, 99 USD per year or local equivalent, with a fee waiver possible for eligible nonprofits [S7]. A privacy policy URL is required in App Store Connect and in the app [S8][S9]; host a static `privacy.html` in the web build and link it from both apps.

**Cost.** Web hosting 0. CI: public-repo workflows, runner minutes assumed free on a public repository (macOS runners for XCUITest need verification, see "Not verified"). Recurring: the Apple fee. Domain name optional.

---

## 11. Privacy and security

- No accounts, no identifiers, no analytics, no crash reporting SDK, no server to hold data (NFR-020 to NFR-022).
- App Store privacy label: data processed only on the device and never sent to a server need not be disclosed [S8], so a "no data collected" answer is achievable (NFR-023).
- Imported files are untrusted input: JSON only, schema-validated, size-capped, no executable content.
- Guideline 2.5.2 forbids downloading code that changes app features [S9]. We only ever bundle or fetch data (content JSON), never code. [Reasoning: bundled content is data, not code]
- Public repo hygiene (NFR-060): secret scanning in CI, no private paths, no personal data; signing material and App Store credentials live in CI secrets only. Provenance flag blocks third-party text (C-2).
- Supply chain: runtime dependencies limited to an explicit allow-list per platform (web: react, react-dom, ts-fsrs; iOS: swift-fsrs); versions pinned; lockfiles committed. Adding a runtime dependency needs an ADR. [Reasoning]
- Fitness functions: a Playwright test fails on any request to a different origin or any non-GET request; an iOS CI grep fails on `URLSession` or analytics imports.

---

## 12. Parity governance (ADR-0007)

- **Conformance vectors** (`spec/vectors/`): SRS sequences, selection (content fixture + progress + date + attempt number gives question IDs), exam scoring and graduation decisions, needsMissedReview derivation, migration input and output, import validation cases. Generated from the TypeScript reference; both platforms consume them in their unit-test runners (Vitest, XCTest).
- **Fixtures** (`spec/fixtures/`): synthetic content packages and progress files. Each progress fixture names the content package it pairs with, so a scenario's `launch` is unambiguous. The fixture family itself is defined by story 1.2 (readiness finding 1, planner-owned).
- **Acceptance scenarios** (`spec/acceptance/`): each scenario cites FR IDs and is written in a small fixed step vocabulary, compiled by the content tool to JSON; Playwright drives the web app, XCUITest drives iOS from the same JSON. This is "one shared acceptance suite" (NFR-040).

  | Step | Meaning | Playwright (web) | XCUITest (iOS) |
  |---|---|---|---|
  | `launch package <fixture> progress <fixture> today <date>` | Start from a clean slate with the named package, progress file and clock | New browser context, seed storage and clock override, open the app | Terminate, reset the app container, launch with fixture launch arguments |
  | `relaunch [kill]` | Restart the app keeping stored progress; `kill` skips any orderly shutdown (resume and forced-kill scenarios) | Close the page and open a new one in the same browser context (storage persists); `kill` closes without letting handlers run | `terminate()` then `launch()` without the reset argument; `kill` is the same, since terminate gives no shutdown callback |
  | `set-network on|off` | Toggle connectivity (offline study) | `context.setOffline(...)`, then reload where the scenario says so | The iOS app makes no requests, so the step is a no-op there and the offline guarantee rests on the CI grep for `URLSession` and on the scenario passing with airplane-mode-equivalent isolation [Reasoning] |
  | `import file <fixture>` | Import a progress file | `setInputFiles` on the import control's test ID | Test builds expose a launch hook that feeds the named fixture to the same importer entry point; the system file picker is out of process and covered by a manual check [Reasoning] |
  | `confirm` | Accept the open confirmation (import replaces progress, retake, discard) | Click the element with test ID `dialog.confirm` | Tap the element with identifier `dialog.confirm` |
  | `set-today <date>` | Move the clock (due dates, streaks, cooldown-free retakes) | Update the clock override and reload the screen state | Relaunch with the new clock argument, keeping progress |
  | `tap <test-id>`, `expect-text <test-id> <text>`, `export-compare <fixture>` | As before | Locator by `data-testid`; compare downloaded export | Element by identifier; compare the shared export |

  Review with a session cap needs no new step: `settings.sessionSize` comes from the progress fixture.
- **Test ID contract**: one list in `spec/test-ids.json` used as `data-testid` on web and `accessibilityIdentifier` on iOS. A unit test on each platform fails if an ID in the list is missing from its screens.
- **Clock and fixtures**: test builds accept a `today` override, a fixture progress file and the import hook at launch; all three are excluded from release builds. [Reasoning]
- **Allowed differences** (navigation idioms, gestures) are listed in the release notes (NFR-040).
- **Ordering interaction**: tap-to-place (select a step to append, remove to undo), not drag and drop, so it is operable by VoiceOver, keyboard and touch (NFR-010, NFR-013). WCAG 2.2 expects a non-drag alternative. [Reasoning]

---

## 13. Risk-storming

Score = likelihood x impact (L=1, M=2, H=3), max 9.

| # | Risk | Likelihood | Impact | Score | Mitigation |
|---|---|---|---|---|---|
| 1 | Owner content late or incomplete: French blank, dojo-kun English missing, unverified terms, kata corrections (PRD notes 4 to 13) | H | H | 9 | Build with synthetic fixtures; ship a thin white-belt slice of verified entries first; check lists blockers by item; `waiver` is explicit. |
| 2 | Over-ambition: two apps, tooling and suites at once (brief's biggest risk) | M | H | 6 | R1a vertical slice, capabilities story-sized, kata and exam in R1b; B1 not started unless triggered. |
| 3 | TS and Swift logic drift breaks parity | M | H | 6 | Precomputed bank, vectors, shared scenarios, CI gates; trigger to B1 (ADR-0001). |
| 4 | Web progress evicted by iOS Safari | M | H | 6 | `persist()`, install and export hints, point iOS users to native app (section 9). |
| 5 | Drag-and-drop or colour-only feedback breaks accessibility | M | H | 6 | Tap-to-place ordering; text or icon with colour; axe audit plus manual VoiceOver pass in the suite. |
| 6 | FSRS library divergence (FSRS-7 default in ts-fsrs, FSRS-5 weights default in swift-fsrs), unconfirmed short-term defaults, or abandoned library | M | M | 4 | Weights and short-term settings pinned in `content/srs.yaml`, exact pin, first-review whole-day vector, vendor or SM-2 fallback. |
| 7 | Stable-ID discipline broken, progress orphaned | M | H | 6 | ID ledger check in CI; retired map with `replacedBy`. |
| 8 | Migration bug loses progress (SM-6 target is 0) | L | H | 3 | Migration fixtures in both languages; `progress.bak`; export prompt before major updates; newer-than-app progress is never opened. |
| 9 | Stale or mixed content versions on web (service worker) | M | M | 4 | Hash in cache name; apply updates at next launch; release gate on hash equality. |
| 10 | TestFlight builds expire after 90 days; App Review delay; Apple enrolment friction | M | M | 4 | Plan builds per 90 days during pilot; submit to App Store at R1b; enrol early. |
| 11 | Third-party text or syllabus rights issue in a public repo (C-2, OPEN-06) | L | H | 3 | Provenance flag; owner confirms; licence decision (design.md open questions). |
| 12 | Exam too long or pool too small | L | M | 2 | Counts are content values; check warns per type when the eligible pool is under 2 times the type's count. |
| 13 | Japanese rendering or screen readers read romaji as English (NFR-012) | M | M | 4 | `lang` tagging on web, accessibility language on iOS, 10-entry manual check. |
| 14 | Hosting terms change or the app is monetised later | L | L | 1 | Static files move to Cloudflare Pages unchanged. |
| 15 | iOS CI cost or runner availability | L | M | 2 | Run XCUITest on a local Mac as a fallback; keep the iOS suite short. |
| 16 | Kata steps add about 40 reviewable items, lengthening daily review | M | M | 4 | Session cap (`sessionSize`), belt filter, ordering windows excluded from SRS (section 5.6); revisit if the pilot reports review fatigue. |
| 17 | Dojo-kun cloze is weak: only 6 other lines supply distractors, so students can eliminate by elimination of unrelated words | M | L | 2 | Author overrides (`distractors:`), per-section minimum, guess-pass check; revisit after the pilot. |
| 18 | The missed-item review pass can be long, up to about 20 items after a missed dojo-kun ordering plus a kata window | M | L | 2 | One question per item; the list is replaced, not accumulated; revisit the all-steps attribution if the pilot reports that the pass discourages retakes. |

---

## 14. Sources and verification

Fetched sources:
- [S1] FSRS ABC page: https://github.com/open-spaced-repetition/awesome-fsrs/wiki/ABC-of-FSRS
- [S2] FSRS algorithm page: https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
- [S3] ts-fsrs: https://github.com/open-spaced-repetition/ts-fsrs
- [S4] swift-fsrs: https://github.com/open-spaced-repetition/swift-fsrs
- [S5] SM-2: https://super-memory.com/english/ol/sm2.htm
- [S6] TestFlight overview: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/
- [S7] Apple Developer Program: https://developer.apple.com/programs/whats-included/
- [S8] App privacy details: https://developer.apple.com/app-store/app-privacy-details/
- [S9] App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- [S10] App Store support, iOS usage as of 7 June 2026: https://developer.apple.com/support/app-store/
- [S11] GitHub Pages limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- [S12] Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- [S13] Cloudflare Pages pricing: https://developers.cloudflare.com/pages/functions/pricing/
- [S14] WebKit storage policy: https://webkit.org/blog/14403/updates-to-storage-policy/
- [S15] WebKit ITP 7-day rule: https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- [S16] Vite guide (Vite 8; Node 20.19+ or 22.12+): https://vite.dev/guide/
- [S17] vite-plugin-pwa (uses Workbox): https://vite-pwa-org.netlify.app/guide/
- [S18] ts-fsrs package README (round 1 revision): https://raw.githubusercontent.com/open-spaced-repetition/ts-fsrs/main/packages/fsrs/README.md
- [S19] swift-fsrs README (round 1 revision): https://raw.githubusercontent.com/open-spaced-repetition/swift-fsrs/main/README.md

Facts used: FSRS-7 is the project's latest version (34 parameters), FSRS-6 uses 21 weights per swift-fsrs, ts-fsrs v6 needs Node 24 or later and defaults to FSRS-7 [S1][S3][S4][S18]. iOS 26 ran on 79% of all devices and 86% of devices from the last four years as of 7 June 2026 [S10]. ts-fsrs v6 option names `enableShortTerm`, `learningSteps`, `relearningSteps`, `enableFuzz`, `desiredRetention`, `maximumInterval`, `weights`, and `await DefaultScheduler()` for construction [S18]. swift-fsrs `FSRSParameters(w:, learningSteps:, relearningSteps:)`, FSRS-5 weights when `w` is omitted, synchronous throwing `next` and `repeat`, immutable Sendable `FSRS` [S19].

Not verified (treat as assumptions): the defaults of `enableShortTerm`, `learningSteps` and `relearningSteps` in both libraries (neither README states them; the "1m and 10m" default is a belief); the name and existence of `enableShortTerm` in swift-fsrs, and swift-fsrs names for retention, maximum interval and fuzz; what empty learning steps do to a new card graded Good (proven by the first-review vector, not by reading); the ts-fsrs v6 option that selects FSRS-6; whether ts-fsrs review calls are synchronous (examples suggest so; the README does not say); the swift-fsrs and ts-fsrs source files, which I tried and could not fetch (404); SwiftData minimum iOS (the fetched page had no content; we avoid SwiftData anyway); vite-plugin-pwa support for Vite 8 (page does not state it); free macOS runner minutes on public repos; JavaScriptCore behaviours cited in the B1 column; WCAG 2.5.7 text; file picker and share APIs on iOS; the dojo-kun entry field used for cloze (`romaji`).

## 15. ADR index

0001 logic-sharing approach; 0002 web stack; 0003 iOS stack and minimum version; 0004 content format and pipeline; 0005 SRS algorithm; 0006 progress storage and export; 0007 parity conformance suite; 0008 exam construction; 0009 hosting and distribution.
