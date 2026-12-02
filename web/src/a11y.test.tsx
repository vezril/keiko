/**
 * The accessibility audit (story 4.3, NFR-010 to NFR-013).
 *
 * Three guarantees, each checked a different way because no single tool covers
 * them:
 *
 *  AC-1  axe-core runs over every screen, asserting no serious or critical
 *        WCAG 2.2 A/AA violation. Colour contrast is NOT checked here: jsdom
 *        has no layout engine, so axe cannot measure rendered colour. It is
 *        checked properly, by computing WCAG ratios from the palette, in
 *        `contrast.test.ts`.
 *  AC-2  every exercise type is completed with the keyboard alone, no pointer.
 *  AC-3  every exercise type is completed with reduced motion, and no
 *        animation is driven from JavaScript.
 *
 * Findings are fixed at source; no rule is suppressed (story 4.3 Dev Notes).
 * What these tests cannot establish is in `docs/accessibility.md`: jsdom is
 * not a screen reader, and a real VoiceOver pass on a real iPhone is still
 * owed.
 */

import axe, { type Result } from 'axe-core'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './app/App.tsx'
import { modulesInOrder, parsePackage, type ContentPackage } from './core/content.ts'
import { loadFixturePackage, loadRealPackage } from './core/test-support.ts'
import { emptyProgress, nextLessonOf, type Progress } from './core/progress.ts'
import { createScheduler, type Scheduler } from './core/scheduler.ts'
import { finishLesson } from './core/store.ts'

let pkg: ContentPackage
let raw: string
let examPkg: ContentPackage
let examRaw: string
let scheduler: Scheduler

beforeAll(async () => {
  const real = loadRealPackage()
  raw = JSON.stringify(real)
  pkg = parsePackage(real)
  const fixture = loadFixturePackage('exam')
  examRaw = JSON.stringify(fixture)
  examPkg = parsePackage(fixture)
  scheduler = await createScheduler(pkg.srs)
})

/**
 * WCAG 2.2 A and AA, excluding the rules jsdom cannot evaluate.
 *
 * `color-contrast` needs a layout engine to resolve computed colour, and
 * region/landmark rules depend on viewport geometry. Excluding them here is
 * honest only because contrast is checked by direct computation elsewhere.
 */
const AXE_OPTIONS: axe.RunOptions = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
  rules: {
    'color-contrast': { enabled: false },
  },
}

function describeViolations(violations: Result[]): string {
  return violations
    .map((violation) => {
      const targets = violation.nodes
        .slice(0, 3)
        .map((node) => `      ${String(node.target)}`)
        .join('\n')
      return `  [${violation.impact}] ${violation.id}: ${violation.help}\n${targets}`
    })
    .join('\n')
}

/** Assert no serious or critical violation on what is currently rendered. */
async function expectNoSeriousViolations(label: string): Promise<void> {
  const results = await axe.run(document.body, AXE_OPTIONS)
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  )
  expect(serious, `${label} has accessibility violations:\n${describeViolations(serious)}`).toHaveLength(0)
}

function completedBelt(target: ContentPackage): Progress {
  let progress = emptyProgress(target)
  for (const module of modulesInOrder(target, 'belt.white')) {
    let next = nextLessonOf(progress, target, module.id)
    while (next !== null) {
      progress = finishLesson(progress, target, scheduler, next, '2026-01-01')
      next = nextLessonOf(progress, target, module.id)
    }
  }
  return progress
}

function stubFetch(body: string): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) =>
      String(input).includes('keiko-content.json')
        ? new Response(body, { status: 200, headers: { 'content-type': 'application/json' } })
        : new Response('not found', { status: 404 }),
    ),
  )
}

async function openApp(body = raw) {
  stubFetch(body)
  const user = userEvent.setup({ delay: null })
  render(<App />)
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument(), { timeout: 10_000 })
  return user
}

beforeEach(() => {
  localStorage.clear()
  // Default to reduced motion: it must never be the degraded path.
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }))
})

afterEach(() => vi.unstubAllGlobals())

/** Walk a lesson to its first practice question. */
async function openFirstQuestion(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(screen.getByTestId('study-mod.white.numbers'))
  while (screen.queryByTestId('present-next') !== null) {
    await user.click(screen.getByTestId('present-next'))
  }
}

// ---------------------------------------------------------------------------
// AC-1: axe over every screen
// ---------------------------------------------------------------------------

// Traces: NFR-010 (operable without a pointer), NFR-011 (contrast and never
// colour alone), NFR-012, NFR-013 (language tagging), FR-014 (feedback).
describe('AC-1: no serious or critical WCAG violation', () => {
  it('home, on first launch', async () => {
    await openApp()
    await expectNoSeriousViolations('Home (first launch)')
  })

  it('home, with progress and reviews due', async () => {
    const progress = completedBelt(pkg)
    localStorage.setItem('keiko.progress', JSON.stringify(progress))
    await openApp()
    await expectNoSeriousViolations('Home (with progress)')
  })

  it('the item presentation step of a lesson', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    await expectNoSeriousViolations('Lesson presentation')
  })

  it('a multiple-choice question', async () => {
    const user = await openApp()
    await openFirstQuestion(user)
    await expectNoSeriousViolations('Multiple-choice question')
  })

  it('a question showing feedback', async () => {
    const user = await openApp()
    await openFirstQuestion(user)
    await user.click(screen.getByTestId('option-0'))
    await expectNoSeriousViolations('Question feedback')
  })

  it('a cloze question', async () => {
    // The dojo-kun module is last, so learn the belt first to unlock it.
    localStorage.setItem('keiko.progress', JSON.stringify(partiallyLearnedToDojoKun()))
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.dojo-kun'))
    while (screen.queryByTestId('present-next') !== null) {
      await user.click(screen.getByTestId('present-next'))
    }
    expect(screen.getByText(/which word completes the line/i)).toBeInTheDocument()
    await expectNoSeriousViolations('Cloze question')
  })

  it('a tap-to-place ordering question', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(partiallyLearnedToDojoKun()))
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.dojo-kun'))
    while (screen.queryByTestId('present-next') !== null) {
      await user.click(screen.getByTestId('present-next'))
    }
    // Answer the cloze questions until the ordering question appears.
    let guard = 0
    while (screen.queryByTestId('submit-order') === null && guard++ < 30) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      await user.click(options[0]!)
      const next = screen.queryByTestId('continue')
      if (next === null) break
      await user.click(next)
    }
    expect(screen.getByTestId('submit-order')).toBeInTheDocument()
    await expectNoSeriousViolations('Ordering question')
  })

  it('a review session', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(dueProgress()))
    const user = await openApp()
    await user.click(screen.getByTestId('start-review'))
    await expectNoSeriousViolations('Review session')
  })

  it('the lesson recap', async () => {
    const user = await openApp()
    await openFirstQuestion(user)
    let guard = 0
    while (screen.queryByTestId('recap-score') === null && guard++ < 60) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      await user.click(options[0]!)
      const next = screen.queryByTestId('continue')
      if (next === null) break
      await user.click(next)
    }
    await expectNoSeriousViolations('Lesson recap')
  })

  it('settings', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('open-settings'))
    await expectNoSeriousViolations('Settings')
  })

  it('settings with the reset confirmation open', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('open-settings'))
    await user.click(screen.getByTestId('reset'))
    await expectNoSeriousViolations('Settings (reset confirmation)')
  })

  it('the quit confirmation', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    await user.click(screen.getByTestId('quit'))
    await expectNoSeriousViolations('Quit confirmation')
  })

  it('the start-up failure screen', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })))
    render(<App />)
    await waitFor(() => expect(screen.getByText(/could not start/i)).toBeInTheDocument(), { timeout: 10_000 })
    await expectNoSeriousViolations('Start-up failure')
  })

  it('the exam intro', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(completedBelt(examPkg)))
    const user = await openApp(examRaw)
    await user.click(screen.getByTestId('start-exam'))
    await expectNoSeriousViolations('Exam intro')
  })

  it('an exam question', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(completedBelt(examPkg)))
    const user = await openApp(examRaw)
    await user.click(screen.getByTestId('start-exam'))
    await user.click(screen.getByTestId('begin-exam'))
    await expectNoSeriousViolations('Exam question')
  })
})

/** Progress with every module learned except the dojo-kun, which unlocks it. */
function partiallyLearnedToDojoKun(): Progress {
  let progress = emptyProgress(pkg)
  for (const module of modulesInOrder(pkg, 'belt.white')) {
    if (module.type === 'dojo-kun') break
    let next = nextLessonOf(progress, pkg, module.id)
    while (next !== null) {
      progress = finishLesson(progress, pkg, scheduler, next, '2026-01-01')
      next = nextLessonOf(progress, pkg, module.id)
    }
  }
  return progress
}

/** Progress whose items are all overdue, so a review is available. */
function dueProgress(): Progress {
  const progress = completedBelt(pkg)
  const items: Progress['items'] = {}
  for (const [itemId, record] of Object.entries(progress.items)) {
    items[itemId] = { ...record, fsrs: { ...record.fsrs, last: '2020-01-01', due: '2020-01-05', reps: 1 } }
  }
  return { ...progress, items }
}

// ---------------------------------------------------------------------------
// AC-2: keyboard only
// ---------------------------------------------------------------------------

describe('AC-2: every exercise is completable with the keyboard alone', () => {
  it('reaches and answers a multiple-choice question with no pointer', async () => {
    const user = await openApp()

    // Tab to the module's study button and activate it with the keyboard.
    const study = screen.getByTestId('study-mod.white.numbers')
    await tabTo(user, study)
    await user.keyboard('{Enter}')

    // The presentation step autofocuses its button, so Enter advances.
    while (screen.queryByTestId('present-next') !== null) {
      await user.keyboard('{Enter}')
    }

    const options = screen.getAllByTestId(/^option-\d+$/)
    await tabTo(user, options[0]!)
    await user.keyboard('{Enter}')

    // Feedback appeared and its Continue button is focused.
    expect(screen.getByTestId('continue')).toBeInTheDocument()
    expect(document.activeElement).toBe(screen.getByTestId('continue'))
    await user.keyboard('{Enter}')
    expect(screen.queryByTestId('continue')).not.toBeInTheDocument()
  })

  it('answers with the space bar as well as Enter', async () => {
    const user = await openApp()
    await openFirstQuestion(user)
    const options = screen.getAllByTestId(/^option-\d+$/)
    await tabTo(user, options[0]!)
    await user.keyboard(' ')
    expect(screen.getByTestId('continue')).toBeInTheDocument()
  })

  it('completes a tap-to-place ordering question with the keyboard', async () => {
    // WCAG 2.2 "dragging movements": ordering must have a non-drag path, and
    // tap-to-place is operable by keyboard because every step is a button.
    localStorage.setItem('keiko.progress', JSON.stringify(partiallyLearnedToDojoKun()))
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.dojo-kun'))
    while (screen.queryByTestId('present-next') !== null) {
      await user.click(screen.getByTestId('present-next'))
    }
    let guard = 0
    while (screen.queryByTestId('submit-order') === null && guard++ < 30) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      await user.click(options[0]!)
      const next = screen.queryByTestId('continue')
      if (next === null) break
      await user.click(next)
    }

    // Place every step using only the keyboard.
    let steps = screen.queryAllByTestId(/^step-/)
    expect(steps.length).toBeGreaterThan(1)
    while (steps.length > 0) {
      await tabTo(user, steps[0]!)
      await user.keyboard('{Enter}')
      steps = screen.queryAllByTestId(/^step-/)
    }

    const submit = screen.getByTestId('submit-order')
    expect(submit).toBeEnabled()
    await tabTo(user, submit)
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('continue')).toBeInTheDocument()
  })

  it('removes a placed step with the keyboard, so a mistake is recoverable', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(partiallyLearnedToDojoKun()))
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.dojo-kun'))
    while (screen.queryByTestId('present-next') !== null) {
      await user.click(screen.getByTestId('present-next'))
    }
    let guard = 0
    while (screen.queryByTestId('submit-order') === null && guard++ < 30) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      await user.click(options[0]!)
      const next = screen.queryByTestId('continue')
      if (next === null) break
      await user.click(next)
    }

    const first = screen.queryAllByTestId(/^step-/)[0]!
    const label = first.textContent
    await tabTo(user, first)
    await user.keyboard('{Enter}')

    // The placed chip announces how to undo, and Enter removes it.
    const placed = screen.getByRole('button', { name: new RegExp(`Position 1:.*Tap to remove`, 'i') })
    expect(placed).toBeInTheDocument()
    await tabTo(user, placed)
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: label ?? '' })).toBeInTheDocument()
  })

  it('completes a review session with the keyboard', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(dueProgress()))
    const user = await openApp()
    const start = screen.getByTestId('start-review')
    await tabTo(user, start)
    await user.keyboard('{Enter}')

    const options = screen.getAllByTestId(/^option-\d+$/)
    await tabTo(user, options[0]!)
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('continue')).toBeInTheDocument()
  })

  it('needs no text entry anywhere: there is never an input to type into', async () => {
    const user = await openApp()
    await openFirstQuestion(user)
    expect(document.querySelectorAll('input:not([type="file"]), textarea, [contenteditable="true"]')).toHaveLength(0)
  })

  it('gives every control a visible focus style', async () => {
    await openApp()
    // Asserted against the stylesheet, since jsdom computes no styles: the
    // rule must exist and must not be the browser default removed outright.
    const css = readStylesheet()
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:/)
    expect(css).not.toMatch(/outline:\s*(none|0)\s*;?\s*\}/)
  })
})

/** Tab until `target` has focus. Fails loudly if it is unreachable. */
async function tabTo(user: ReturnType<typeof userEvent.setup>, target: Element): Promise<void> {
  for (let presses = 0; presses < 120; presses++) {
    if (document.activeElement === target) return
    await user.tab()
  }
  throw new Error(`could not reach ${target.outerHTML.slice(0, 120)} with the Tab key`)
}

function readStylesheet(): string {
  // The stylesheet is imported by main.tsx, which tests do not load, so read
  // it from disk: this asserts the shipped CSS, not a test-time copy.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { readFileSync } = require('node:fs') as typeof import('node:fs')
  const { resolve } = require('node:path') as typeof import('node:path')
  for (const candidate of ['src/styles.css', 'web/src/styles.css']) {
    try {
      return readFileSync(resolve(candidate), 'utf8')
    } catch {
      continue
    }
  }
  throw new Error('could not read styles.css')
}

// ---------------------------------------------------------------------------
// AC-3: reduced motion
// ---------------------------------------------------------------------------

describe('AC-3: reduced motion', () => {
  it('turns off every transition and animation in the stylesheet', async () => {
    const css = readStylesheet()
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(block).toMatch(/transition:\s*none\s*!important/)
    expect(block).toMatch(/animation:\s*none\s*!important/)
  })

  it('drives no animation from JavaScript, so the CSS switch is sufficient', async () => {
    await openApp()
    // Nothing may animate outside CSS: no Web Animations, no rAF loops.
    const sources = ['src/app/App.tsx', 'src/app/SessionView.tsx', 'src/app/QuestionView.tsx', 'src/app/ExamView.tsx']
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    for (const file of sources) {
      let text: string
      try {
        text = readFileSync(resolve(file), 'utf8')
      } catch {
        text = readFileSync(resolve('web', file), 'utf8')
      }
      expect(text, `${file} animates from JavaScript`).not.toMatch(
        /requestAnimationFrame|\.animate\(|setInterval\(.*(?:transform|opacity)/,
      )
    }
  })

  it('completes a lesson under reduced motion', async () => {
    // matchMedia reports reduced motion in every test here, so this is the
    // reduced-motion variant of the whole journey.
    const user = await openApp()
    await openFirstQuestion(user)
    let guard = 0
    while (screen.queryByTestId('recap-score') === null && guard++ < 60) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      await user.click(options[0]!)
      const next = screen.queryByTestId('continue')
      if (next === null) break
      await user.click(next)
    }
    expect(screen.getByTestId('recap-score')).toBeInTheDocument()
  })

  it('completes an ordering question under reduced motion', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(partiallyLearnedToDojoKun()))
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.dojo-kun'))
    while (screen.queryByTestId('present-next') !== null) {
      await user.click(screen.getByTestId('present-next'))
    }
    let guard = 0
    while (screen.queryByTestId('submit-order') === null && guard++ < 30) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      await user.click(options[0]!)
      const next = screen.queryByTestId('continue')
      if (next === null) break
      await user.click(next)
    }
    let steps = screen.queryAllByTestId(/^step-/)
    while (steps.length > 0) {
      await user.click(steps[0]!)
      steps = screen.queryAllByTestId(/^step-/)
    }
    await user.click(screen.getByTestId('submit-order'))
    expect(screen.getByTestId('continue')).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Structure and announcement
// ---------------------------------------------------------------------------

describe('structure and announcement', () => {
  it('gives every screen exactly one level-1 heading', async () => {
    const user = await openApp()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    await user.click(screen.getByTestId('open-settings'))
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('labels every section so a screen reader can navigate by region', async () => {
    await openApp()
    for (const section of document.querySelectorAll('section')) {
      const labelled =
        section.hasAttribute('aria-labelledby') ||
        section.hasAttribute('aria-label') ||
        section.querySelector('h1, h2, h3') !== null
      expect(labelled, `an unlabelled section: ${section.outerHTML.slice(0, 80)}`).toBe(true)
    }
  })

  it('announces feedback politely rather than silently recolouring', async () => {
    const user = await openApp()
    await openFirstQuestion(user)
    await user.click(screen.getByTestId('option-0'))
    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    // The verdict is words, not only a colour (NFR-012).
    expect(status.textContent).toMatch(/correct|not quite/i)
  })

  it('announces a blocking problem assertively', async () => {
    localStorage.setItem(
      'keiko.progress',
      JSON.stringify({ format: 'keiko-progress', schemaVersion: 99, contentVersion: pkg.contentVersion }),
    )
    await openApp()
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('tags Japanese text so it is not read with an English voice (NFR-013)', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const tagged = [...document.querySelectorAll('[lang="ja"]')]
    expect(tagged.length).toBeGreaterThan(0)
    for (const element of tagged) expect(element.textContent?.trim()).not.toBe('')
  })

  it('tags French text too, since the entries are bilingual', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    expect(document.querySelectorAll('[lang="fr"]').length).toBeGreaterThan(0)
  })

  it('exposes progress as a progressbar with a readable name', async () => {
    await openApp()
    const bar = screen.getAllByRole('progressbar')[0]!
    expect(bar).toHaveAttribute('aria-valuenow')
    expect(bar).toHaveAttribute('aria-valuemax')
    expect(bar.getAttribute('aria-label')).toBeTruthy()
  })

  it('names the ordering controls with their position and how to undo', async () => {
    localStorage.setItem('keiko.progress', JSON.stringify(partiallyLearnedToDojoKun()))
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.dojo-kun'))
    while (screen.queryByTestId('present-next') !== null) {
      await user.click(screen.getByTestId('present-next'))
    }
    let guard = 0
    while (screen.queryByTestId('submit-order') === null && guard++ < 30) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      await user.click(options[0]!)
      const next = screen.queryByTestId('continue')
      if (next === null) break
      await user.click(next)
    }
    await user.click(screen.queryAllByTestId(/^step-/)[0]!)
    expect(screen.getByRole('button', { name: /Position 1:.*Tap to remove/i })).toBeInTheDocument()
  })
})
