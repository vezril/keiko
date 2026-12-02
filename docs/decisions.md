# Decisions and findings since the plan

What changed after `docs/architecture.md` revision 1.1 and the nine ADRs, and
what was verified rather than assumed. Newest first.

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
