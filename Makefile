# Keiko: one entry point (architecture section 4).
#
# Node 24 is required (ts-fsrs 6 declares node >=24, and ADR-0005 pins FSRS-6,
# whose 21 weights do not exist in ts-fsrs 5.x). Homebrew installs node@24
# keg-only, so prepend it here rather than asking every shell to be configured.

NODE24 := /opt/homebrew/opt/node@24/bin
export PATH := $(NODE24):$(PATH)

.PHONY: help install content fixtures check release test web build scan coverage ci clean

help:
	@echo "make install   install workspace dependencies"
	@echo "make content   check and compile content, and the test fixtures"
	@echo "make fixtures  compile the synthetic fixture packages only"
	@echo "make check     run the content check only (authoring gate)"
	@echo "make release   run the content check in release mode (blocks unverified)"
	@echo "make test      run the content tool suite and the web unit suite"
	@echo "make web       run the web app in dev mode"
	@echo "make build     build the deployable web app (runs content first)"
	@echo "make scan      scan the repository for secrets and private paths"
	@echo "make coverage  report which requirements are covered by a test"
	@echo "make ci        everything CI runs"

install:
	npm install

# The compiled package is copied into web/public so Vite serves and precaches
# it like any other asset. It is generated, so it is git-ignored in both places.
#
# The synthetic fixture packages go to build/ only, never web/public: they are
# test data and must not ship in the app. The web suite reads them from there.
content:
	npm run -w @keiko/content build:package
	cp build/keiko-content.json web/public/keiko-content.json
	npm run -w @keiko/content fixtures

fixtures:
	npm run -w @keiko/content fixtures

check:
	npm run -w @keiko/content check

release:
	npm run -w @keiko/content check:release

# Typecheck first: CI's web job does, and a `make ci` that skipped it let type
# errors reach the runner while passing locally.
test:
	npm run -w @keiko/content typecheck
	npm run -w @keiko/content test
	npm run -w @keiko/web typecheck
	npm run -w @keiko/web test

web: content
	npm run -w @keiko/web dev

build: content
	npm run -w @keiko/web build

scan:
	node tools/scan/scan.mjs

# Writes docs/coverage.md and fails on a requirement with no test and no
# stated reason (story 4.3 AC-4).
coverage:
	node tools/coverage/report.mjs

ci: scan content test coverage
	@echo "CI checks passed"

clean:
	rm -rf build web/dist web/dev-dist web/public/keiko-content.json
