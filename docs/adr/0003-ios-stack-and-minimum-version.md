# ADR-0003: iOS stack and minimum iOS version

- Status: Accepted (owner approved 2026-11-30)
- Date: 2026-11-30

## Context
The owner wants a native iOS app (not a PWA wrapper). It needs VoiceOver and Dynamic Type support (NFR-010), bundled content for offline first launch (NFR-001), and a plain build and test story for an agent. NFR-051 proposes supporting the current and previous major iOS version. iOS 26 ran on 79% of all devices and 86% of devices from the last four years as of 7 June 2026 [App Store support page]. swift-fsrs supports FSRS-5 and FSRS-6 and iOS 14 or later [swift-fsrs README].

## Decision
- Swift and SwiftUI, with an `@Observable` state container and `NavigationStack`. UIKit only if a gap forces it.
- The core lives in a local Swift package `KeikoCore` with no UI imports; tested with XCTest, runnable with `swift test`.
- UI and parity tests with XCUITest, driven by the shared scenario JSON (ADR-0007).
- **Minimum iOS 18** (current is 26, previous major is 18, per NFR-051). Re-check the usage figures before release; moving down to iOS 17 is a one-line change if the dojo's devices need it.
- Only third-party dependency: swift-fsrs via Swift Package Manager, pinned to an exact version.
- Progress as a JSON file (ADR-0006); no SwiftData or Core Data.
- Content is a bundled resource.

## Consequences
- Positive: native accessibility, offline from first launch, small dependency surface.
- Negative: iOS 18 excludes older devices; some students may be left out. [Reasoning: unknown dojo device mix, OPEN-16]
- Negative: swift-fsrs maintenance status is unclear from its README; vendoring is allowed by its MIT licence (fallback in ADR-0005).
- Negative: XCUITest is slower and flakier than Playwright; keep the iOS scenario set focused on the six key journeys.
