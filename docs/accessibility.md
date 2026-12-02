# Accessibility

Story 4.3. What is checked automatically, what is checked by assertion, and
what is still owed to a human with a screen reader.

## Why this document exists

An accessibility statement that only lists passing checks is misleading. The
automated suite here is real and it found real bugs, but jsdom is not a
browser and it is certainly not a screen reader. The limits are stated as
plainly as the results.

## What is enforced on every run

| Check | Where | What it covers |
|---|---|---|
| axe-core, WCAG 2.2 A/AA | `web/src/a11y.test.tsx` | 15 screens and states, failing on any serious or critical violation |
| Contrast ratios | `web/src/contrast.test.ts` | 20 foreground/background pairs computed from the shipped palette |
| Keyboard only | `web/src/a11y.test.tsx` | every exercise type completed with no pointer, including ordering |
| Reduced motion | `web/src/a11y.test.tsx` | every exercise completed, and no animation driven from JavaScript |
| Structure | `web/src/a11y.test.tsx` | one `h1` per screen, every `section` labelled, live regions, `lang` tagging |

Screens audited: home on first launch and with progress; the lesson
presentation step; a multiple-choice question and its feedback; a cloze
question; a tap-to-place ordering question; a review session; the lesson
recap; settings and its reset confirmation; the quit confirmation; the
start-up failure screen; the exam intro and an exam question.

## Design decisions that carry the accessibility weight

These are properties of the design, not of a test, which is why they hold on
every screen rather than only where someone remembered to check.

- **Ordering is tap-to-place, never drag.** Each step is a button: tap to
  append, tap a placed step to remove it. This satisfies WCAG 2.2's dragging
  movements criterion by having no drag path at all, and it is operable by
  keyboard and by screen reader for free. Placed steps are named
  `Position 3: <step>. Tap to remove.` so position and the undo affordance are
  both announced.
- **Correctness is never only a colour.** Every verdict carries a word
  (`correct`, `your answer`, `Not quite`) and a symbol, and the feedback panel
  is an `aria-live="polite"` status region, so it is announced rather than
  silently recoloured.
- **Nothing needs typing.** Every answer is a button. There is no text input
  anywhere in the app except the file picker for importing progress, which is
  asserted. This was a deliberate choice: typing Japanese on a phone is a
  barrier, and it would also have made answers impossible to score
  deterministically.
- **Japanese and French text is language-tagged** (`lang="ja"`, `lang="fr"`),
  so a screen reader does not read kanji or French with an English voice.
- **Tap targets are at least 44px** and nothing requires pointer precision.
- **Focus is visible and moved deliberately.** `:focus-visible` draws a 3px
  accent outline, never `outline: none`, and the Continue button after
  feedback is focused so the keyboard path does not require re-tabbing.
- **Reduced motion is honoured in CSS**, and no animation is driven from
  JavaScript, so the single `prefers-reduced-motion` block is sufficient
  rather than one of two places to remember.

## What the audit found and fixed

Two real defects, both fixed at source rather than suppressed.

1. **An unlabelled form control** (axe, critical). The hidden file input for
   importing progress had no accessible name, so anyone navigating by form
   field met an anonymous control. It now has a name and is out of the tab
   order, since the visible button opens it.
2. **A control border too faint to see** (contrast). `--line` was 1.53:1
   against the page, where 3:1 is required for anything that identifies a
   control. This mattered more than the number suggests: a card or answer
   button sits on `--surface` against a `--bg` page, and those differ by only
   **1.09:1**, so the border was the *only* thing marking where a control
   began. Raised to 3.33:1. `--wrong` was also raised from 4.48:1 to 5.04:1 on
   its background, having missed 4.5:1 by a hair.

The tightest margin now is `--correct` on `--correct-bg` at **4.51:1**. It
passes, but any darkening of that pair will break it.

## What is NOT verified

Stated plainly, because these are the gaps that matter.

- **No real screen reader has been used.** jsdom exposes a DOM and an
  accessibility tree approximation, not VoiceOver's behaviour. Announcement
  order, rotor navigation, gesture conflicts in the installed PWA and whether
  the live regions actually interrupt usefully are all unverified. **A
  VoiceOver pass on a real iPhone is owed before the dojo pilot.**
- **axe cannot check contrast here.** jsdom has no layout engine, so
  `color-contrast` is disabled in the axe run and contrast is computed from
  the palette instead. That catches a bad palette but would not catch, say,
  text placed over an image or a gradient. The app currently has neither.
- **No real browser has run the suite.** Safari, Chrome and Firefox behaviour,
  and the installed-PWA presentation with safe-area insets, are untested
  (NFR-051).
- **Zoom and reflow are unverified.** WCAG 1.4.10 reflow at 320px and 400%
  zoom needs a real viewport. The layout is a single column with no fixed
  heights, which should reflow, but "should" is not "does".
- **Text spacing (WCAG 1.4.12) is unverified** for the same reason.
- **Kata and exam screens with real content.** They are audited against the
  synthetic fixture; the real kata have not arrived, and long step text could
  change wrapping and tap targets.

## Before the dojo pilot

1. VoiceOver pass on a real iPhone, installed to the home screen, covering one
   lesson, one review session and one exam.
2. A real-browser axe run with contrast enabled, which story 4.2's Playwright
   runner would give.
3. Zoom to 400% and a 320px viewport, checking nothing is cut off or overlaps.
4. Re-audit the kata screens once the owner's kata content lands.
