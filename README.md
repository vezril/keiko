# Keiko

A spaced-repetition app for the Centre Lamarre Kyokushin syllabus. Short
lessons, review that comes back when you are about to forget, progress by belt.

Release 1 covers the **white belt**: the vocabulary and the dojo-kun now, the
kata and the belt exam once the owner supplies the kata.

> **The content in this repository is a draft.** Every vocabulary entry is
> marked `unverified` pending the owner's correction pass, and the dojo-kun
> text is Latin placeholder filler, not the real dojo-kun. The content check
> refuses to produce a release build while that is true. Do not learn from it
> yet.

## What it is

- A web app (`web/`) that installs to a phone home screen and works fully
  offline. No accounts, no server, no analytics: everything the app knows
  about you stays on your device.
- One content package (`content/`) compiled by a build-time tool
  (`tools/content/`). Belts are data, so adding a belt is a content-only
  change.
- Spaced repetition using FSRS-6 with whole-day intervals.

A native iOS app is planned and the study rules are kept in pure TypeScript
(`web/src/core`, no DOM or React imports) so they can be ported, but iOS is
not part of this milestone.

## Running it

Requires **Node 24** (`ts-fsrs` 6 declares `node >=24`, and FSRS-6's 21
weights do not exist in `ts-fsrs` 5). Homebrew installs it keg-only, and the
`Makefile` puts it on `PATH` for you, so no shell setup is needed.

```sh
brew install node@24     # if you do not have it
make install             # install dependencies
make web                 # compile the content, then run the dev server
```

Then open the printed `http://localhost:…/keiko/` address.

```sh
make help                # list every target
make content             # check the content and compile the package
make check               # content check only (authoring gate)
make release             # content check in release mode (blocks unverified)
make test                # content tool suite and web suite
make build               # production build into web/dist
make scan                # secret and private-path scan, dependency allow-list
make coverage            # which requirements are covered by a test
make ci                  # everything CI runs
```

### Putting it on a phone

Once deployed (see below), open the site in Safari and choose **Share → Add to
Home Screen**. It then launches like an app and works with no network.

Installing also matters for your progress: iOS Safari can evict a website's
storage after seven days without a visit, and an installed app is much less
likely to lose it. Export a copy from Settings now and then regardless.

## Deployment

`.github/workflows/deploy.yml` builds and publishes `web/dist` to GitHub Pages
on every push to `main`. It needs **Pages enabled** on the repository with
*Source: GitHub Actions* (Settings → Pages). The workflow also refuses to
publish a build whose syllabus did not make it into the bundle, since the app
is useless without it.

The app is served from a subdirectory (`/keiko/`), which `vite.config.ts` sets
as `base`. Override it with `KEIKO_BASE` to host it elsewhere.

## Layout

```
content/            authored YAML: belts.yaml, srs.yaml, entries/, belts/, id-ledger.yaml
tools/content/      the content toolchain (check, build, ledger) and its tests
tools/scan/         repository hygiene gate
web/                the web app; src/core is pure TypeScript with no DOM
docs/               PRD, architecture, ADRs, per-story specs
openspec/           the change proposal and capability specs
build/              generated, not committed: keiko-content.json
```

## How the content works

Authored YAML is checked and compiled into one `keiko-content.json` that the
app reads. The app never parses YAML and never generates a question: lessons,
every exercise with its option order, and the exam pools are all precomputed
at build time. The only randomness anywhere is a specified FNV-1a hash, so
every question is reproducible from the content alone.

The check is the gate. It fails the build on a missing field, a broken
reference, a duplicate or renamed ID, non-contiguous module positions, a
dojo-kun that is not seven lines, an exam whose sections do not add up, or an
SRS setting that would break whole-day scheduling. In release mode it also
fails on any unverified entry without an explicit waiver.

### Adding or correcting content

```sh
vim content/entries/vocab/kicks.yaml   # edit
make check                             # see what it says
make content                           # compile
```

When you add or remove an entry, the ID ledger needs updating:

```sh
npm run -w @keiko/content ledger -- --write
```

IDs are assigned once and never reused, because a student's progress is keyed
by them. To rename an item, keep its ID. To replace one, retire the old ID
with a `replacedBy` pointing at the new one, and progress moves across.

Marking an entry verified is how it becomes shippable:

```yaml
- id: voc.mae-geri
  verification: verified    # was: unverified
```

## Contributing

`main` takes changes through a pull request with passing checks. Run `make ci`
before opening one; it runs the same gates. See `CONTRIBUTING.md`.

## Documentation

- `docs/prd.md` — requirements (FR and NFR IDs referenced throughout the code)
- `docs/architecture.md` — the design, schemas and parity rules
- `docs/adr/` — the nine accepted decisions and why
- `docs/decisions.md` — decisions and verified findings since the plan
- `docs/accessibility.md` — what the audit checks, and what it cannot
- `docs/coverage.md` — generated: which requirements a test cites
- `docs/stories/` — per-story acceptance criteria
- `openspec/changes/white-belt-release-1/` — the change proposal and specs

## Privacy

No accounts, no telemetry, no third-party requests. Progress is a single JSON
document in your browser's local storage, identical to the file Settings
exports. Nothing is ever sent anywhere; the only network request the app makes
is for its own syllabus file, from its own origin.
