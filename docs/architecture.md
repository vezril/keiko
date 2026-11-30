# Keiko architecture (HLD, 1.0, approved 2026-11-30)

Phase 3 (Solutioning). Inputs: `docs/prd.md` (draft 0.2, section 7 "Resolved by the owner" overrides older text), `docs/product-brief.md`, `openspec/config.yaml`, `openspec/changes/white-belt-release-1/proposal.md`. Decisions are recorded as ADRs in `docs/adr/` (all Accepted by the owner, 2026-11-30). Facts about tools carry a source tag [S#] (list in section 14). Text tagged **[Reasoning]** is my inference, not a fetched fact.

Everything here is a trade-off. The aim is the least-worst set for Keiko's actual drivers, not a best architecture.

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
| 6 | Buildability and testability by a coding agent (implicit, C-6) | C-6, brief "biggest risk" | Each capability is a story-sized unit. Logic is pure and runs under a headless test runner on each platform. At most 2 third-party runtime dependencies per app. |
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

1. **Precompute in the content build, not at runtime.** The build tool (one implementation, TypeScript) generates lessons, the exercise bank (distractors, option order, kata windows and shuffles) and the exam question pool. The apps only select and grade. There is no runtime random number generator; selection uses a specified FNV-1a 32-bit hash (section 6.3). This moves the most parity-sensitive logic (distractor choice, shuffles) out of the duplicated code.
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
| `Scheduler` | Wraps FSRS-6; pure `(state, grade, today) -> state`. | srs-review |
| `ReviewQueue` | Picks due items, applies belt filter and session cap, handles same-session retry. | srs-review |
| `ExamEngine` | Eligibility, question selection from the pool, scoring against content-defined rules, graduation decision. | belt-exam |
| `ProgressStore` | Single-document store plus `Migrator`, `Exporter`, `Importer`. | progress |
| `Shell` | Screens, navigation, accessibility, platform adapters (storage, clock, file picker, share). | all |

Terms (glossary): see PRD section 2. Added here: **exercise bank** (precomputed questions), **conformance vector** (a language-neutral input and expected output pair), **content package** (the compiled single JSON file), **ledger** (list of every released stable ID).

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
    Container(src, "Content source", "YAML files + JSON Schema + id ledger", "Authored belts, modules, entries, kata, exam rules")
    Container(tool, "Content tool", "TypeScript CLI (Node)", "check, build, release: validates, precomputes exercise bank and lessons, emits one package and test fixtures")
    Container(spec, "Conformance suite", "JSON vectors + JSON acceptance scenarios", "Shared by both platforms")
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
content/            authored YAML, belts.yaml, schema/, id-ledger.yaml
tools/content/      TypeScript CLI: check, build, release
spec/vectors/       language-neutral vectors (JSON)
spec/acceptance/    scenarios traced to FR IDs (JSON, compiled from the PRD ACs)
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
content/id-ledger.yaml             every released ID, with status active or retired (+ replacedBy)
content/schema/*.json              JSON Schema, human-documented (FR-072)
```

### 5.2 The content check (FR-071)

Runs in CI on every pull request and locally. It reports by item and field. Rules:

- Schema validity: required fields and types (FR-003, FR-005, FR-006), all text fields are strings.
- Required languages: EN and FR on every shipped entry (dojo-kun English per OPEN-10 outcome).
- Unique stable IDs; valid cross-references; no dangling links.
- Module positions unique and contiguous (FR-002). Kata steps contiguous with no duplicates (FR-006). Exactly 7 dojo-kun lines numbered 1 to 7 (FR-005). Belt order is a prefix of the canonical order (FR-001).
- Verification: any `verification: unverified` entry fails the release check unless it has an explicit `waiver` string; waived entries are listed in the report (FR-004).
- Lesson size 3 to 10 per lesson (FR-010).
- Exam definition feasible: enough source items per section; guess-pass probability at most 1% (FR-045, section 8).
- Package size at most 5 MB (NFR-002).
- ID ledger: no released ID disappears unless marked retired; no ID is renamed (FR-008).
- Provenance: an entry marked `provenance: third-party` fails the release check (C-2).
- A seeded-error corpus of bad packages must all fail (SM-5 counter-metric, 0 false negatives).

### 5.3 The build (one implementation)

- Normalises to one JSON file `keiko-content.json`: `format`, `schemaVersion`, `contentVersion` (first 12 hex chars of SHA-256 over the canonical JSON excluding that field), `srs` parameters, belts, modules, items, kata, requirements, lessons, exercise bank, exam definition and pool.
- **Lessons**: for a module of n items, the number of lessons is ceil(n / 8) with sizes as even as possible (n=9 gives 5 and 4; n=10 gives 5 and 5). Authors may override with an explicit `lessons:` list. A module with fewer than 3 items fails the check unless it carries an explicit single-lesson override (FR-010).
- **Exercise bank**: for each vocabulary entry, at least 2 variants of each of 3 types (kanji to meaning, romaji to meaning, EN or FR to romaji; FR-012). Distractors are chosen deterministically: candidates from the same category (falling back to other categories), excluding homonyms and the answer, ranked by FNV-1a hash of `itemId:variant:candidateId`, top 3. Option order is precomputed. Dojo-kun: ordering question and one cloze per line. Kata: "what is move N" variants per step, and ordering questions for windows (whole kata and windows of 3 to 8 steps; exam uses at least 5 steps) with a precomputed shuffle that is never the identity (FR-020, FR-021).
- **Lesson practice sequence** is precomputed as a list of question IDs. Wrong-answer requeue is the only runtime behaviour.
- Emits conformance fixtures (`spec/vectors/`) from the TypeScript reference.

### 5.4 Versioning and delivery to both apps

- `schemaVersion` (integer) changes only for breaking format changes. Each app declares the range it supports and refuses a newer package, keeping its bundled one.
- `contentVersion` is the hash; progress records the last seen value for migration (section 6.4).
- Web: the package is copied into the static build and precached by a service worker; updates are applied at the next launch, never mid-lesson. iOS: the package is a bundled resource, so content works offline from first launch (NFR-001). A content update on iOS ships as a new app version (OPEN-15 working assumption).
- Both builds consume the same CI-built `keiko-content.json` artifact; the release job compares hashes (NFR-041).

### 5.5 Adding a new belt with no code change (FR-070, SM-5)

1. Add the belt to `content/belts.yaml` in canonical order (name EN/FR, colour, categories) and create `content/belts/<belt>/belt.yaml` plus module files.
2. Add or reuse entries (new IDs only; earlier IDs stay valid so earlier-belt SRS review works, FR-032).
3. Define the exam in `belt.yaml`: sections, question counts, options, minimums, pass mark, retake rule.
4. Run the check; fix reported errors; open a pull request. The diff shows content paths only.
5. Both apps pick it up at the next build. UI is generic: belt names, colours (always with a text label), category labels and exam rules all come from content.

Limits, stated honestly: a new belt that stays within the three module types (vocabulary, dojo-kun, kata) and the existing exercise types needs no code. A genuinely new module or exercise type is a code change on both platforms plus new vectors. [Reasoning]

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
    - { id: vocab,    source: vocab,    questions: 20, options: 4, minPct: 70 }
    - { id: dojo-kun, source: dojo-kun, questions: 8,  options: 4, minPct: 75 }
    - { id: kata,     source: kata,     questions: 10, options: 4, minPct: 70 }
```
The compiled package has the same entities as keyed maps (`items`, `modules`, `belts`, `kata`, `bank`, `lessons`, `exam`), plus:
```json
{ "format": "keiko-content", "schemaVersion": 1, "contentVersion": "9f2c1a7b04de",
  "srs": { "algorithm": "fsrs-6", "requestRetention": 0.9, "maximumInterval": 365,
           "enableFuzz": false, "weights": ["21 values copied from the pinned reference library"] } }
```
Question shape: `{ "id": "q.voc.hiji-uchi.k2m.1", "type": "kanji-to-meaning", "item": "voc.hiji-uchi", "options": ["voc.hiji-uchi","voc.x","voc.y","voc.z"], "answer": 0 }`. Options are item references; the app renders the field and language. This keeps one bank for any UI-language decision (OPEN-05).

### 6.3 Selection hash (the only "randomness")

FNV-1a 32-bit over UTF-8 bytes. Exam questions for attempt k of a belt are the pool ordered by `hash("exam:" + belt + ":" + k + ":" + questionId)`, taking one question per item per section, then per-section type spread rules. Review variant for an item is `reviewCount mod variants`. Same inputs give the same questions on both platforms and make every test reproducible. Retakes differ because `k` increases.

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
- Module completion is derived, not stored: a module is complete when every item in it is `learned`. This avoids storing lesson IDs and makes content edits safe.
- `inProgress` snapshots record the question IDs and `contentVersion`; if the version differs on open they are discarded (answered items are already saved, so no progress is lost; FR-015 loses only a mid-lesson position after a content update).
- The `fsrs` block carries the algorithm in `settings`/schema notes (`fsrs-6`) so a future change of algorithm is a migration.

### 6.5 Migration

Two independent kinds, both pure functions with shared fixtures in `spec/vectors/migration/`:

1. **Progress schema migration**: `schemaVersion` N to N+1 chain, run on load and on import. Before migrating, the previous document is kept as `progress.bak` (last known good). Progress newer than the app is not opened (read-only message), never downgraded.
2. **Content migration** on `contentVersion` change, by ID: unknown IDs in progress are looked up in the package's retired map; if `replacedBy` exists, the record moves (on merge, keep the record with the higher stability); otherwise it is dropped from review without error (FR-062 AC2). New items start unlearned; their module becomes incomplete again, but graduation is never reversed (FR-047).

---

## 7. SRS algorithm (ADR-0005)

| | SM-2 | FSRS (recommended: FSRS-6, default weights) |
|---|---|---|
| Model | Interval 1 day, 6 days, then previous interval times E-factor; E-factor starts at 2.5, floor 1.3; quality 0 to 5; below 3 restarts the sequence and leaves E-factor unchanged [S5] | Per item state: difficulty, stability, retrievability; interval chosen from a desired retention; FSRS-6 uses 21 weights; the project's current version is FSRS-7 with 34 parameters [S1][S2][S4] |
| Fit with binary grading | Poor. We can grade only correct or wrong (multiple choice). With q fixed at 4 for correct, E-factor never moves, so every item follows 1, 6, 15, 38 days. [Reasoning] | Good. Again and Good drive difficulty and stability per item, so weak items grow slower. |
| Needs tuning data | None | Defaults only; optimisation needs review history and tooling we will not have. Defaults are population-fitted to other learners and cards, so the retention gain for this content is unproven. [Reasoning] |
| Implementations | Trivial (about 15 lines), exact parity | Libraries exist: ts-fsrs (MIT, supports FSRS 3 to 7, defaults to FSRS-7) [S3]; swift-fsrs (MIT, FSRS-5 and FSRS-6, iOS 14 or later) [S4] |
| Parity risk | Negligible | Medium: the two libraries default to different FSRS versions. Floating-point results can differ in the last bits. |
| Meets FR-031 a to d | Yes | Yes (verified by vector properties) |

**Recommendation: FSRS-6, weights and parameters stored in the content package** (`srs` block), binary grading (wrong = Again, right = Good). No response-time grading (it would add nondeterminism and penalise slower or assistive-technology users [Reasoning]). Fuzz disabled so scheduling is deterministic.

**How parity of scheduling is guaranteed:**
- Both apps wrap the library behind one `Scheduler` interface and feed it local dates as UTC midnight, so time of day and time zone cannot differ. Intervals are whole days.
- Both apps are configured from the same package `srs` block, so a library default (FSRS-7 in ts-fsrs) can never be used by accident.
- Conformance vectors: at least 200 generated review sequences (grade lists with dates, including same-day relearning and long gaps) with expected state after each step from the TypeScript reference. Pass rule: `due` and interval identical; difficulty and stability within 1e-9 relative. Property tests for FR-031 a to d run on both sides.
- Library versions are pinned exactly. A version bump must pass the vectors unchanged.

Fallback trigger: if the Swift wrapper cannot meet the vectors after one corrective cycle, or either library is unmaintained, vendor the MIT-licensed code or switch to SM-2 (a Scheduler swap plus a progress migration).

---

## 8. Exam construction (ADR-0008)

Option C (owner decision). Content-defined (FR-041, FR-043); the values below are proposed defaults for the white belt.

| Section | Questions | Options | Minimum | Content |
|---|---|---|---|---|
| Vocabulary | 20 | 4 | 14 correct (70%) | Kanji to meaning, romaji to meaning, EN/FR to romaji over the belt's vocabulary |
| Dojo-kun | 8 | 4 (cloze); ordering of 7 lines | 6 correct (75%) | 7 cloze (one per line) plus 1 ordering of the 7 lines |
| Kata | 10 | 4 (move N); ordering of at least 5 steps | 7 correct (70%) | 6 "what is move N", 4 ordering windows |

- Total 38 questions. **Pass mark 80% overall** (31 of 38 correct, since 30 of 38 is 78.9%) **and every section at or above its minimum.** At about 12 seconds a question the exam takes about 8 minutes [Reasoning], close to the SM-3 median-session ceiling of 10 minutes; counts are content values, so they can shrink.
- **Retake rule (proposed):** unlimited retakes, no clock cooldown (avoids time-zone and clock-change differences between platforms), but the student must first complete a practice pass over the items missed in the last attempt (`requireMissedReview`). Questions differ per attempt via the attempt number in the selection hash (section 6.3).
- Source: only the belt's own items (FR-044). Pool per section must be at least the question count; the check warns below 2 times to keep retakes varied.
- Eligibility: all modules of the belt complete (FR-040). R1a content sets `exam.enabled: false` because the kata section cannot be built until kata modules exist.

**Guess-pass probability (FR-045).** Model: independent uniform random guesses. Per-question success: 1/options for multiple choice; 1/k! for ordering k steps (at least 1/120 for 5 steps, 1/5040 for the 7 dojo-kun lines).

Passing requires every section minimum, so the pass probability is at most that of any single section. Hand calculation, to be re-verified by the exact test in the content check [Reasoning]:

- Vocabulary, X ~ Binomial(20, 0.25), P(X >= 14) = P(14) + ... = 2.57e-5 + 3.43e-6 + 3.6e-7 + 2.8e-8 + ... = about **2.95e-5 (0.003%)**.
- Dojo-kun, treating the ordering question as p = 0.25 (conservative), Binomial(8, 0.25), P(X >= 6) = 3.85e-3 + 3.66e-4 + 1.5e-5 = about **4.2e-3**.
- Kata, treating all 10 as p = 0.25 (conservative), P(X >= 7) = 3.09e-3 + 3.86e-4 + 2.9e-5 + 1e-6 = about **3.5e-3**.
- Sections are independent, so overall is at most about 2.95e-5 x 4.2e-3 x 3.5e-3 = **about 4e-10**, and at most 2.95e-5 even by the loosest bound. The target of at most 1% holds by a wide margin, even for each section alone.

The content check recomputes the exact joint probability by dynamic programming (heterogeneous per-question probabilities, section minimums, overall mark) and fails a belt above 1%. Caveat: real students can eliminate implausible distractors, so the 1% is a model bound; the distractor rule (same category) is what keeps the model honest.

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
- Supply chain: at most 2 runtime dependencies per app; versions pinned; lockfiles committed. [Reasoning]
- Fitness functions: a Playwright test fails on any request to a different origin or any non-GET request; an iOS CI grep fails on `URLSession` or analytics imports.

---

## 12. Parity governance (ADR-0007)

- **Conformance vectors** (`spec/vectors/`): SRS sequences, selection (content fixture + progress + date + attempt number gives question IDs), exam scoring and graduation decisions, migration input and output, import validation cases. Generated from the TypeScript reference; both platforms consume them in their unit-test runners (Vitest, XCTest).
- **Acceptance scenarios** (`spec/acceptance/`): each scenario cites FR IDs and is written in a small fixed step vocabulary (launch with fixture content, today, and progress; tap by test ID; expect text by test ID; export progress and compare). The content tool compiles them to JSON; Playwright drives the web app, XCUITest drives iOS from the same JSON. This is "one shared acceptance suite" (NFR-040).
- **Test ID contract**: one list of identifiers used as `data-testid` on web and `accessibilityIdentifier` on iOS.
- **Clock and fixtures**: test builds accept a `today` override and a fixture progress file at launch; the override is excluded from release builds. [Reasoning]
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
| 6 | FSRS library divergence (FSRS-7 default in ts-fsrs, FSRS-5/6 in swift-fsrs) or abandoned library | M | M | 4 | Weights in package, exact pin, vectors, vendor or SM-2 fallback. |
| 7 | Stable-ID discipline broken, progress orphaned | M | H | 6 | ID ledger check in CI; retired map with `replacedBy`. |
| 8 | Migration bug loses progress (SM-6 target is 0) | L | H | 3 | Migration fixtures in both languages; `progress.bak`; export prompt before major updates; newer-than-app progress is never opened. |
| 9 | Stale or mixed content versions on web (service worker) | M | M | 4 | Hash in cache name; apply updates at next launch; release gate on hash equality. |
| 10 | TestFlight builds expire after 90 days; App Review delay; Apple enrolment friction | M | M | 4 | Plan builds per 90 days during pilot; submit to App Store at R1b; enrol early. |
| 11 | Third-party text or syllabus rights issue in a public repo (C-2, OPEN-06) | L | H | 3 | Provenance flag; owner confirms; licence decision (design.md open questions). |
| 12 | Exam too long or pool too small | L | M | 2 | Counts are content values; check warns when pool is under 2 times the question count. |
| 13 | Japanese rendering or screen readers read romaji as English (NFR-012) | M | M | 4 | `lang` tagging on web, accessibility language on iOS, 10-entry manual check. |
| 14 | Hosting terms change or the app is monetised later | L | L | 1 | Static files move to Cloudflare Pages unchanged. |
| 15 | iOS CI cost or runner availability | L | M | 2 | Run XCUITest on a local Mac as a fallback; keep the iOS suite short. |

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

Facts used: FSRS-7 is the project's latest version (34 parameters), FSRS-6 uses 21 weights per swift-fsrs, ts-fsrs v6 needs Node 24 or later [S1][S3][S4]. iOS 26 ran on 79% of all devices and 86% of devices from the last four years as of 7 June 2026 [S10].

Not verified (treat as assumptions): SwiftData minimum iOS (the fetched page had no content; we avoid SwiftData anyway); whether ts-fsrs disables fuzz by default (we set it explicitly); vite-plugin-pwa support for Vite 8 (page does not state it); free macOS runner minutes on public repos; JavaScriptCore behaviours cited in the B1 column; WCAG 2.5.7 text; file picker and share APIs on iOS.

## 15. ADR index

0001 logic-sharing approach; 0002 web stack; 0003 iOS stack and minimum version; 0004 content format and pipeline; 0005 SRS algorithm; 0006 progress storage and export; 0007 parity conformance suite; 0008 exam construction; 0009 hosting and distribution.
