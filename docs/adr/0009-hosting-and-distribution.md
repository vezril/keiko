# ADR-0009: Hosting and distribution

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
Hosting cost should be near zero. GitHub Pages: site up to 1 GB, soft 100 GB per month bandwidth, no commercial use [GitHub docs]. Cloudflare Pages free plan: static asset requests free and unlimited, 20,000 files, 25 MiB per asset [Cloudflare docs]. TestFlight: up to 10,000 external testers, builds testable for 90 days, review for the first external build [Apple]. Apple Developer Program: 99 USD per year, fee waiver possible for eligible nonprofits [Apple]. A privacy policy URL is required [Apple App Privacy details, guideline 5.1.1].

## Decision
- Web: GitHub Pages, deployed from a CI workflow on the main branch. Fall back to Cloudflare Pages if commercial use, custom headers or bandwidth become an issue.
- iOS: TestFlight external testing for the R1a pilot; App Store release at R1b. Enrol in the Apple Developer Program early.
- Host a static `privacy.html` in the web build and link it from both apps and App Store Connect.
- App Privacy answer "no data collected", justified by on-device-only processing.

## Consequences
- Positive: web cost 0; one recurring cost (Apple fee).
- Positive: no server, no data-protection duties beyond the privacy page.
- Negative: GitHub Pages terms bar commercial use; a monetisation decision (NG-8, OPEN-12) would force a move.
- Negative: TestFlight builds expire after 90 days, so the pilot needs re-uploads.
- Negative: App Review timing is outside our control and can slip R1b.
- Negative: a project site is served under a sub-path, so the web build needs a base-path setting. [Reasoning]
