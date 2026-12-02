<!--
Keep this short. The commit messages carry the detail; this is the summary a
reviewer reads first.
-->

## What this changes

<!-- One or two sentences. What is different afterwards, in the student's terms
     where that makes sense. -->

## Why

<!-- The problem, or the requirement. Cite requirement IDs (FR-0xx, NFR-0xx)
     where they apply; `make coverage` reads citations from tests, so a new
     requirement needs a test that names it. -->

## How it was verified

<!-- Not "tests pass" but what was actually checked. If something could not be
     verified, say so here rather than leaving it implied. -->

- [ ] `make ci` passes locally
- [ ] New or changed behaviour has a test
- [ ] Content changes: `make check` passes, and the ID ledger is up to date
      (`npm run -w @keiko/content ledger -- --write`)

## Anything a reviewer should push back on

<!-- Judgement calls, trade-offs, anything deliberately left undone. Say it
     here rather than hoping it goes unnoticed. -->

---

<!-- Reminders, not a checklist to tick for its own sake:

  - This repository is PUBLIC. No secrets, no personal data, no absolute paths
    under a home directory. `make scan` enforces it, but it only knows the
    patterns it was taught.
  - Content is unverified until the owner says otherwise. Do not flip
    `verification: verified` on anyone else's behalf.
  - Runtime dependencies are on an allow-list. Adding one needs an ADR.
-->
