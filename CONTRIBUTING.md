# Contributing

## The short version

```sh
git switch -c your-branch
# make changes
make ci                  # everything the pull request will be checked against
git push -u origin your-branch
gh pr create
```

`main` is protected: it takes changes through a pull request with passing
checks, not direct pushes.

## What the checks are

`make ci` runs the same four gates CI does, so a green run locally means a
green pull request:

| Gate | What fails it |
|---|---|
| `make scan` | a secret-shaped string, an absolute path under a home directory, a runtime dependency off the allow-list |
| `make content` | content that breaks the schema, a broken reference, a duplicate or unrecorded ID, an exam whose sections do not add up, an SRS setting that would break whole-day scheduling |
| `make test` | a type error or a failing test, in the content toolchain or the web app |
| `make coverage` | a requirement with no test citation and no stated reason, or an exemption that has gone stale |

CI also runs the release gate (`make release`) and reports it without failing
the build. It is **expected to fail** while the syllabus is unverified draft
and the dojo-kun is placeholder text. That is deliberate: the blockers stay
visible on every run instead of being forgotten.

## Things worth knowing before you change something

**This repository is public.** Everything committed is published, and git
history keeps it even after a later commit removes it. The owner's source
notes live outside this repository and their paths must never appear in it. If
a real secret ever reaches a commit, rotate it first and rewrite history
second.

**Content is data, and it is unverified until the owner says otherwise.** Do
not set `verification: verified` on anyone else's behalf: that flag is the only
thing standing between a draft translation and a student learning it. Adding
or removing an entry means updating the ID ledger:

```sh
npm run -w @keiko/content ledger -- --write
```

IDs are assigned once and never reused, because a student's progress is keyed
by them. To rename an item, keep its ID. To replace one, retire the old ID with
a `replacedBy`.

**Runtime dependencies are on an allow-list** (`react`, `react-dom`,
`ts-fsrs`). Development tooling is not restricted; what ships to a student's
device is. Adding a runtime dependency needs an ADR in `docs/adr/`, because it
is what keeps "no user data leaves the device" true by construction rather
than by review.

**`web/src/core` stays pure.** No DOM, no React imports. The study rules, the
scheduler wrapper, the progress schema and the session machine live there so
they can be tested without a browser and ported to iOS later.

**Cite requirements from tests.** `make coverage` reads FR and NFR IDs out of
test files. If you implement a requirement, name it in the test that covers
it. If you genuinely cannot test it, add it to
`docs/coverage-exemptions.yaml` with a reason saying what would lift the
exemption.

## Writing commits

The commit message carries the reasoning; the pull request body carries the
summary. Say what changed and why, and name what you decided against where the
choice was not obvious. A reader six months from now has the diff already and
needs the argument.

## Documents worth reading first

- `docs/prd.md` — the requirements, by ID
- `docs/architecture.md` — the design, schemas and the rules questions follow
- `docs/adr/` — the nine accepted decisions and their reasoning
- `docs/decisions.md` — what has changed since the plan, and what was verified
- `docs/accessibility.md` — what the audit checks, and what it cannot
