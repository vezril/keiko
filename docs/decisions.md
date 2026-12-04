# Decisions and findings since the plan

What changed after `docs/architecture.md` revision 1.1 and the nine ADRs, and
what was verified rather than assumed. Newest first.

---

## 2026-12-04: interrupted sessions resume, and a killed review keeps its answers

Closes FR-015, the only coverage exemption that was a gap in the product
rather than a limit of the test environment.

### A killed review was losing every answer

Found while implementing FR-015, and the more serious of the two problems.
Review answers were applied to progress only when the whole session
*completed*, so closing the app mid-session discarded every answer given. That
contradicts NFR-050 ("progress to the last completed answer is kept") and
architecture 8.1, which says of the missed-item pass that "it is persisted per
answer, so a forced kill resumes with the remaining items". A comment in
`App.tsx` asserted exactly that behaviour while the code did the opposite: the
comment was aspirational, not descriptive.

Scheduling now happens per answer, through `applyAnswer`. A lesson is
deliberately different: its items are not learned until the lesson finishes
(architecture 6.4), so a lesson answer schedules nothing, and that asymmetry
is asserted rather than assumed.

### `inProgress` was dead schema

The progress document has carried `inProgress.lesson` and `inProgress.review`
since the first commit, and nothing ever wrote them. They now hold a
`SessionSnapshot` complete enough to rebuild a session exactly: the
presentation position, the remaining queue, which questions have been seen,
which have been requeued, and the answers so far. Without the last three, a
resumed session would report the wrong recap score or allow a second requeue
of a question already requeued once; both are asserted.

Two decisions worth stating:

1. **A snapshot is only taken between questions**, never while feedback is on
   screen. A mid-feedback snapshot would describe an answer counted but not
   yet acted on, so restoring it would either lose the answer or ask the
   question twice. `toSnapshot` returns null in that state rather than
   trusting callers to know.
2. **A snapshot that cannot be trusted is refused, not repaired.** A different
   `contentVersion`, a missing question or a missing lesson all discard it
   (architecture 6.4). The cost is only the position in the session, because
   answers were saved as they were given. A presentation position that outran
   a shortened lesson is clamped rather than refused, since that one is
   harmless.

### A claim in the UI that had become false

The quit dialog told the student that leaving a lesson meant starting "again
from the top". True when written, wrong once the place is saved. It now says
the place is kept *and* that nothing enters review until the lesson finishes,
which are both true and are the two facts that matter.

---

## 2026-12-02: the exam built against fixtures, guess-pass gate verified

Epic E7 (stories 7.1 to 7.3) is implemented and tested, except the part that
needs the owner's kata.

### The guess-pass check agrees with the architecture's independent figure

Architecture section 8 states an exact joint guess-pass probability of about
**4.5e-17** for the default white definition, computed by the readiness review
and re-derived by hand, and tells implementers to treat the content check's
dynamic-programming result as authoritative.

The check now computes it, and agrees:

| Figure | Architecture | Computed |
|---|---|---|
| Vocabulary section | 2.951e-5 | **2.951e-5** |
| Dojo-kun section | ~1.3e-3 | **1.345e-3** |
| Kata section | ~9.9e-6 | **9.924e-6** |
| Product of sections | ~3.8e-13 | **3.939e-13** |
| **Exact joint** | **~4.5e-17** | **4.538e-17** |

Two independent derivations of a non-obvious number agreeing to three
significant figures is real evidence the DP is right, rather than merely
self-consistent. The architecture's loose hand bound of 4e-10 is about seven
orders of magnitude too generous and is not used as a test expectation, as it
warned.

The gate fails a weak definition, not just reports it: a 4-question,
2-option section with a 25% pass mark computes **93.75%** and fails the build.

Ordering probability uses the **fewest steps in the section's eligible pool**
rather than the nominal `minSteps`, so leaving 3-step and 4-step windows in the
bank for lesson practice cannot weaken an exam. For the white defaults that
gives 1/5040 for the seven dojo-kun lines and 1/120 for a five-step kata
window, matching the architecture exactly.

### The synthetic fixture family is now built, not just described

`npm run -w @keiko/content fixtures` compiles the four trees epics.md
specifies (`base`, `two-belt`, `kata`, `exam`) to `build/fixtures/*.json`.
This is what lets the kata question types and the whole exam be built and
tested **before** the owner supplies the real kata.

- They go to `build/` only, never `web/public/`: test data must not ship in the
  app, and the service worker would otherwise precache it.
- Compiling them is itself a check. Each tree has to satisfy every rule real
  content does, which already caught two fixture bugs: the vocabulary module
  needed widening to 24 entries, because a 20-question section drawing at most
  one question per item cannot be filled from 6; and the `exam` tree needed an
  Orange belt, because without a next belt there is nothing for graduation to
  promote to.
- Definitions live in `tools/content/src/fixtures.ts`, shared by the CLI and
  the tool's own tests, so the trees the web suite loads cannot drift from the
  ones the tool tests.

### Exam decisions not fixed by the specs

1. **No feedback during an exam.** FR-014's immediate feedback is a lesson and
   review rule. Showing the right answer mid-exam would both hand the student
   the answer and leak the bank for a retake, and an exam is a measurement, not
   practice. Everything is explained on the result screen, which names *why* it
   failed (the overall mark, which sections, and what will be reviewed).
2. **An abandoned exam is not recorded.** Leaving part way scores nothing and
   does not count as an attempt, so a mistap cannot cost a student a retake.
   An unanswered question in a submitted attempt counts as wrong, so an exam
   cannot be passed by skipping.
3. **FNV-1a is duplicated** in `web/src/core/hash.ts` and
   `tools/content/src/hash.ts`. The browser bundle should not reach into the
   build toolchain, and the app needs two of the seven functions. Both suites
   assert the algorithm's published test vectors, which is the same mechanism
   ADR-0007 uses to hold two language implementations together.

### Still blocked

The exam cannot be enabled for the white belt until the kata arrive: the kata
section has no pool without them, and the check fails an enabled exam whose
pool is smaller than its question count. White's exam is authored with its R1b
section shape and `enabled: false`, so the owner's kata plus flipping one flag
turns it on with no code change.

---

## 2026-12-02: owner unblocks content, iOS deferred

The owner answered the four blocked items from the release-1 plan.

### 1. White belt vocabulary supplied (story 5.1, was BLOCKED)

The owner supplied 33 romaji terms and one structural rule:

> Any technique names, the words should be learned individually first
> (mae + g(k)eri), before learning the techniques.

**Decision: component words are items in their own right, authored before the
compounds that use them.** Treating the rule as a module-ordering constraint
rather than a note, because lesson generation follows authored order, so
authoring the parts first makes the rule hold by construction. Modules state
their lesson split explicitly (`lessons: [5, 4]`) so the parts and the
techniques land in separate lessons and the intent is visible in the content.

The 33 supplied terms expand to **48 entries** once the components are items:
`dachi`, `uke`, `barai`, `juji`, `uchi`, `geri`, `heiko`, `zenkutsu`, `kiba`,
`musubi`, `hiji`, `uraken`, `shuto`, `kin`, `hiza` were implied by the compound
names but not listed. That also clears the exam's 20-vocabulary-item pool
minimum comfortably.

**Still needed from the owner.** The owner supplied romaji only, but FR-003
requires kanji, English and French on every entry. All three were drafted and
every entry is `verification: unverified`, so `make release` refuses to build.
Two romaji spellings were normalised and need a ruling, noted in the entries:

| Owner's spelling | Used | Reason |
|---|---|---|
| `sichi` | `shichi` (七) | standard romanisation |
| `jyuu` | `juu` (十) | standard romanisation |

Resolves epics.md open question 1 (practice sequence length): 2 questions per
vocabulary item with the three types rotated across items, so any lesson of
two or more items exercises all three types.

### 2. Dojo-kun placeholder (story 5.2, still blocked)

The owner will supply the text later and asked for a Latin placeholder. Seven
lines of Latin filler are in `content/entries/dojo-kun.yaml`, all
`unverified`, carrying a prominent warning. This unblocks the cloze rule, the
ordering question and the review loop against a real seven-line shape.

Still needed: the English text of all 7 lines, the canonical dojo variant for
lines 3 and 4, a ruling on the French wording.

### 3. Kata still blocked (story 6.1)

The owner named Taikyoku Sono Ichi and Ni but not their step sequences, and
chose to supply the steps later rather than have them drafted for correction.
So the kata module, and with it the exam and graduation, stay unbuilt. The
content model, the check, the bank's kata question types and the exam pool
machinery are all implemented and tested against a synthetic kata fixture, so
the kata arrive as a content-only change.

White belt's exam ships `enabled: false` with its R1b section shape already
authored. The app shows "the exam arrives with the kata" rather than hiding it.

### 4. iOS deferred; the web PWA is the MVP (story 4.6 dropped)

> 4.6 - Ignore this, lets just build an MVP I can run on my phoen

**Decision: build epics E1 and E2 (content tooling and the web study loop) and
ship the web app as an installable PWA.** Chosen over sideloading a native
build because it needs no Apple Developer account and no seven-day
re-provisioning, and because the web app is the reference implementation the
whole parity strategy is built around.

**Consequences, deliberately accepted:**

- Epic E3 (iOS) is not built. Story 1.1's Xcode and `KeikoCore` scaffold is
  dropped; `make ios-test` does not exist.
- Most of epic E4 loses its purpose *for now*. Conformance vectors
  (`spec/vectors/`), the shared scenario format and the XCUITest runner exist
  to keep two native implementations in sync; with one implementation they
  would test TypeScript against itself. Not built. The equivalent assurance is
  in `web/src/core/*.test.ts`, which pins the same properties ADR-0005 and
  ADR-0007 specify (whole-day intervals, the wrong-answer rule, determinism,
  round-trip fidelity) as executable tests.
- **The iOS path is kept open, not closed.** `web/src/core` stays pure
  TypeScript with no DOM or React imports; the study rules, the scheduler
  wrapper, the progress schema and the session machine all live there. Reviving
  E3 and E4 means porting that directory and generating vectors from it, which
  is what ADR-0001 always intended.

This is a sequencing change, not an architecture change. ADR-0001 still holds.

---

## 2026-12-02: ts-fsrs 6.0.1 verified, closing architecture 7.1

Architecture section 7.1 listed six library behaviours as **unconfirmed** and
required a conformance vector rather than an assumption. All are now measured
against the pinned `ts-fsrs@6.0.1`, and the results justify every pin in
`content/srs.yaml`.

| Setting | Documented as | **Measured default** | Consequence |
|---|---|---|---|
| `enableShortTerm` | unconfirmed | **`true`** | must be set false |
| `learningSteps` | believed 1m/10m | **`["1m","10m"]`** | must be emptied |
| `relearningSteps` | unconfirmed | **`["10m"]`** | must be emptied |
| `enableFuzz` | unconfirmed | `false` | set anyway |
| `requestRetention` | named `desiredRetention` | `0.9` | confirmed, and the option **is** `desiredRetention` |
| `maximumInterval` | unconfirmed | `36500` | pinned to 365 |
| Selecting FSRS-6 | option unconfirmed | **`version: 'FSRS-6'`** | confirmed |
| Default version | FSRS-7 | FSRS-7 | must be stated |

**The whole-day vector passes under FSRS-6 and fails under FSRS-7.** With this
configuration, FSRS-6 gives a new card graded Good a due date 3 days out and
one graded Again 1 day out. FSRS-7, same configuration, schedules a first
`Again` **three seconds** out. Keiko stores calendar dates, so leaving
`version` to the library would have silently corrupted every lapse. This is
the concrete justification for ADR-0005's insistence on pinning.

Other findings:

- **`default_w` is the FSRS-6 preset**: 21 weights whose last value, `0.1542`,
  equals the exported `FSRS6_DEFAULT_DECAY`. Copied into `content/srs.yaml`.
- **The minimal progress schema is sufficient.** ADR-0006 stores only
  `{d, s, reps, lapses, last, due}`. Replaying a grade sequence from those six
  fields alone gives results identical to carrying the library's own card
  object through. Verified, and pinned by a test.
- **`state` never leaves `Review`** and `scheduledDays` is always an integer
  under this configuration, so the progress document needs neither field.
- **`cardId` is a random UUID.** It is never persisted: it would put a random
  identifier in the progress document, against NFR-020, and make results
  irreproducible.
- **`review()` is synchronous**; only `DefaultScheduler()` construction is
  async, exactly as architecture 7.2 assumed.
- **`stabilityFast` is FSRS-7 only.** The review input type requires it but
  FSRS-6 neither reads nor emits it: values from 0 to 999 give identical
  results. Passed as 0 and documented.
- **The wrong-answer rule holds** with no need for the relaxation architecture
  7.3 allowed for: a wrong answer is never longer than the previous interval,
  strictly shorter above 1 day, and never longer than a correct answer from the
  same state. The permitted tie occurs only at a 1-day interval.

### Node 24

`ts-fsrs@6` declares `node >=24`, and FSRS-6's 21 weights do not exist in
`ts-fsrs@5` (which is FSRS-5, 19 weights). Node 24 is therefore required, not
preferred. Installed keg-only via Homebrew and put on `PATH` by the `Makefile`
rather than by changing the developer's shell profile.
