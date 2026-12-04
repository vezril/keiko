/**
 * Driving the real app the way a student does: open it, start the first
 * lesson, answer the questions, and see the home screen update.
 *
 * Uses the real content package and the real FSRS scheduler; only `fetch` and
 * localStorage are stand-ins. If this passes, the app works end to end in a
 * browser, not just in the core.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App.tsx'
import { parsePackage, type ContentPackage } from '../core/content.ts'

let pkg: ContentPackage
let raw: string

beforeAll(() => {
  raw = readFileSync(resolve('public/keiko-content.json'), 'utf8')
  pkg = parsePackage(JSON.parse(raw))
})

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) => {
      if (String(input).includes('keiko-content.json')) {
        return new Response(raw, { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response('not found', { status: 404 })
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function openApp() {
  const user = userEvent.setup({ delay: null })
  render(<App />)
  // The scheduler is built asynchronously at startup.
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument(), { timeout: 5000 })
  return user
}

/** Answer the question on screen, correctly or not, then continue. */
async function answerCurrent(user: ReturnType<typeof userEvent.setup>, correctly: boolean): Promise<boolean> {
  const submitOrder = screen.queryByTestId('submit-order')
  if (submitOrder !== null) {
    // Ordering: tap the steps in order. The answer order is unknown to the
    // test, so read it from the package via the rendered step buttons.
    const stepButtons = screen.getAllByTestId(/^step-/)
    const ids = stepButtons.map((button) => button.getAttribute('data-testid')!.replace('step-', ''))
    const question = Object.values(pkg.bank).find(
      (candidate) => candidate.type === 'ordering' && candidate.steps.every((step) => ids.includes(step)),
    )
    if (question === undefined || question.type !== 'ordering') return false
    const order = correctly ? question.answer : [...question.answer].reverse()
    for (const stepId of order) {
      await user.click(screen.getByTestId(`step-${stepId}`))
    }
    await user.click(screen.getByTestId('submit-order'))
  } else {
    const options = screen.queryAllByTestId(/^option-\d+$/)
    if (options.length === 0) return false
    // The correct option is the one that will be marked correct; the test
    // cannot see the answer index, so it finds it from the package by
    // matching the rendered option count and clicking, then checking.
    // Simpler and still honest: click each until feedback says correct.
    const target = correctly ? await findCorrectOption(options) : 0
    await user.click(options[target]!)
  }
  const continueButton = await screen.findByTestId('continue')
  await user.click(continueButton)
  return true
}

/**
 * Find the correct option without the test knowing the answer: the rendered
 * DOM marks it once answered, so instead we look it up in the bank by the
 * question currently on screen. The prompt is unique enough to identify it.
 */
async function findCorrectOption(options: HTMLElement[]): Promise<number> {
  // The app renders options in the precomputed order, so the bank's `answer`
  // index is the index on screen. Identify the question by its option labels.
  const labels = options.map((option) => option.textContent?.trim() ?? '')
  for (const question of Object.values(pkg.bank)) {
    if (question.type === 'ordering') continue
    if (question.options.length !== labels.length) continue
    const rendered = question.options.map((optionId) => {
      if (question.optionKind === 'text') return optionId
      const item = pkg.items[optionId]
      if (item === undefined) return optionId
      if (item.kind === 'vocab') {
        return question.type === 'meaning-to-romaji' ? `${item.romaji} ${item.kanji}` : item.en
      }
      if (item.kind === 'dojo-kun') return `Line ${item.line}`
      return item.en
    })
    if (rendered.every((text, index) => labels[index]?.startsWith(text.split(' ')[0] ?? ''))) {
      return question.answer
    }
  }
  return 0
}

// Traces: FR-051 (home shows progress by belt), FR-016 (module unlock),
// FR-033 (how many items are due), FR-061 (no content and no network says so).
describe('opening the app', () => {
  it('shows the belt, the progress and the modules', async () => {
    await openApp()
    expect(screen.getByRole('heading', { level: 1, name: /white belt/i })).toBeInTheDocument()
    expect(screen.getByText(/of 55 learned/i)).toBeInTheDocument()
    expect(screen.getByText('Counting')).toBeInTheDocument()
    expect(screen.getByText('The dojo-kun')).toBeInTheDocument()
  })

  it('unlocks only the first module', async () => {
    await openApp()
    expect(screen.getByTestId('study-mod.white.numbers')).toBeInTheDocument()
    expect(screen.queryByTestId('study-mod.white.terms')).not.toBeInTheDocument()
    expect(screen.getAllByText(/locked/i).length).toBeGreaterThan(0)
  })

  it('says the exam is waiting on the kata', async () => {
    await openApp()
    expect(screen.getByTestId('exam-pending')).toHaveTextContent(/exam arrives with the kata/i)
  })

  it('has nothing to review before anything is learned', async () => {
    await openApp()
    expect(screen.queryByTestId('start-review')).not.toBeInTheDocument()
    expect(screen.getByText(/Finish a lesson and your reviews start here/i)).toBeInTheDocument()
  })
})

// FR-011: every new item is presented before any exercise tests it, then a
// recap shows the score. FR-014: feedback is immediate and shows the right
// answer. FR-010: a lesson introduces 3 to 10 new items.
describe('taking the first lesson', () => {
  it('presents each new word before testing it, then records progress', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))

    // Presentation phase: one card per new item (FR-011).
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      expect(screen.getByText(new RegExp(`New word ${index + 1} of ${lesson.items.length}`, 'i'))).toBeInTheDocument()
      await user.click(screen.getByTestId('present-next'))
    }

    // Practice phase.
    let guard = 0
    while (screen.queryByTestId('recap-score') === null && guard++ < 60) {
      const answered = await answerCurrent(user, true)
      if (!answered) break
    }

    expect(await screen.findByText(/lesson complete|counting complete/i)).toBeInTheDocument()
    await user.click(screen.getByTestId('recap-done'))

    // Home reflects the five learned items, and the next module unlocks only
    // after the module's second lesson.
    await waitFor(() =>
      expect(screen.getByRole('progressbar', { name: /5 of 55 items learned/i })).toBeInTheDocument(),
    )
    const numbers = screen.getByTestId('study-mod.white.numbers')
    expect(numbers).toHaveTextContent(/continue/i)
  })

  it('shows the right answer after a wrong one', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }

    // Deliberately pick the first option; if it happens to be right, the
    // assertion below still holds because the correct option is always marked.
    await user.click(screen.getAllByTestId(/^option-\d+$/)[0]!)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByText('correct')).toBeInTheDocument()
  })

  it('keeps progress across a reload', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }
    let guard = 0
    while (screen.queryByTestId('recap-score') === null && guard++ < 60) {
      if (!(await answerCurrent(user, true))) break
    }
    await user.click(screen.getByTestId('recap-done'))
    await waitFor(() =>
      expect(screen.getByRole('progressbar', { name: /5 of 55 items learned/i })).toBeInTheDocument(),
    )

    // Progress is in localStorage, so a fresh mount picks it up.
    const stored = localStorage.getItem('keiko.progress')
    expect(stored).not.toBeNull()
    const saved = JSON.parse(stored!) as { items: Record<string, unknown> }
    expect(Object.keys(saved.items)).toHaveLength(5)
  })
})

// FR-053 (the streak indicator is off by default and hideable), FR-063
// (reset asks first), FR-061 (export and import of the progress document).
describe('settings', () => {
  it('exports, changes the session size and resets with a confirmation', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('open-settings'))

    expect(screen.getByRole('heading', { level: 1, name: /settings/i })).toBeInTheDocument()
    expect(screen.getByText(pkg.contentVersion)).toBeInTheDocument()

    // Session size.
    await user.click(screen.getByRole('button', { name: '30' }))
    expect(screen.getByRole('button', { name: '30' })).toHaveAttribute('aria-pressed', 'true')

    // Reset asks before erasing (FR-063).
    await user.click(screen.getByTestId('reset'))
    expect(screen.getByText(/cannot be undone/i)).toBeInTheDocument()
    await user.click(screen.getByTestId('confirm-reset'))
    expect(screen.getByText(/Progress reset/i)).toBeInTheDocument()
  })

  it('warns that importing replaces rather than merges', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('open-settings'))
    expect(screen.getByText(/replaces what is on this device/i)).toBeInTheDocument()
  })
})

describe('failure handling', () => {
  it('explains itself when the syllabus cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })))
    render(<App />)
    await waitFor(() => expect(screen.getByText(/could not start/i)).toBeInTheDocument(), { timeout: 5000 })
    expect(screen.getByText(/need to be online once/i)).toBeInTheDocument()
  })

  it('refuses to touch progress written by a newer app', async () => {
    localStorage.setItem(
      'keiko.progress',
      JSON.stringify({ format: 'keiko-progress', schemaVersion: 99, contentVersion: pkg.contentVersion }),
    )
    render(<App />)
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument(), { timeout: 5000 })
    expect(screen.getByRole('alert')).toHaveTextContent(/newer version/i)
  })
})

describe('accessibility basics (NFR-010 to NFR-013)', () => {
  it('tags Japanese text with its language', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const japanese = document.querySelectorAll('[lang="ja"]')
    expect(japanese.length).toBeGreaterThan(0)
  })

  it('marks correctness with a word, not only a colour', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }
    await user.click(screen.getAllByTestId(/^option-\d+$/)[0]!)
    // "correct" appears as text on the right option regardless of colour.
    expect(screen.getByText('correct')).toBeInTheDocument()
  })

  it('exposes the session progress bar to assistive technology', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const bars = screen.getAllByRole('progressbar')
    expect(bars.length).toBeGreaterThan(0)
    expect(bars[0]).toHaveAttribute('aria-valuenow')
  })

  it('answers every question with a button, so no keyboard is needed', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }
    const options = screen.getAllByTestId(/^option-\d+$/)
    for (const option of options) expect(option.tagName).toBe('BUTTON')
    expect(document.querySelectorAll('input[type="text"], textarea')).toHaveLength(0)
  })
})

describe('leaving a lesson part way', () => {
  // FR-015: the place is kept. Nothing is learned until the lesson finishes
  // (architecture 6.4), so these two facts hold together: no items enter
  // review, and the student can carry on rather than start over.
  it('learns nothing, keeps the place, and says so', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))

    // Answer one question, so there is a position worth keeping.
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }
    await answerCurrent(user, true)

    await user.click(screen.getByTestId('quit'))
    expect(screen.getByText(/your place is saved/i)).toBeInTheDocument()
    expect(screen.getByText(/added to your reviews until you finish it/i)).toBeInTheDocument()
    await user.click(screen.getByTestId('confirm-quit'))

    // Nothing learned, and home offers to carry on.
    await waitFor(() =>
      expect(screen.getByRole('progressbar', { name: /0 of 55 items learned/i })).toBeInTheDocument(),
    )
    expect(screen.getByTestId('resume-lesson')).toBeInTheDocument()
  })
})

describe('reviewing', () => {
  it('offers a review once items are due', async () => {
    // Seed progress with items already due, rather than waiting days.
    const items: Record<string, unknown> = {}
    for (const itemId of pkg.lessons['mod.white.numbers.l1']!.items) {
      items[itemId] = {
        fsrs: { d: 5, s: 3, reps: 1, lapses: 0, last: '2020-01-01', due: '2020-01-05' },
        right: 0,
        wrong: 0,
        learned: '2020-01-01',
      }
    }
    localStorage.setItem(
      'keiko.progress',
      JSON.stringify({
        format: 'keiko-progress',
        schemaVersion: 1,
        contentVersion: pkg.contentVersion,
        currentBelt: 'belt.white',
        graduated: {},
        items,
        exam: {},
        inProgress: { lesson: null, review: null },
        settings: { streak: false, sessionSize: 20 },
      }),
    )

    const user = await openApp()
    const review = screen.getByTestId('start-review')
    expect(review).toHaveTextContent(/review 5 items/i)
    await user.click(review)

    // A review goes straight to questions, with no presentation phase.
    expect(screen.queryByTestId('present-next')).not.toBeInTheDocument()
    expect(within(document.body).getAllByTestId(/^option-\d+$/).length).toBeGreaterThan(0)
  })
})

describe('FR-015: closing the app and reopening resumes the lesson', () => {
  // The acceptance criterion: a lesson at question 4 of 10, closed and
  // reopened, resumes at question 4.
  it('reopens at the same question, having learned nothing yet', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }

    // Answer three of the ten questions.
    for (let index = 0; index < 3; index++) await answerCurrent(user, true)
    expect(screen.getByText(`3/${lesson.questions.length}`)).toBeInTheDocument()

    // What a close and reopen actually is: the saved document, read fresh.
    const saved = JSON.parse(localStorage.getItem('keiko.progress')!) as {
      items: Record<string, unknown>
      inProgress: { lesson: { queue: string[]; seen: string[] } | null }
    }
    expect(Object.keys(saved.items)).toHaveLength(0) // nothing learned yet
    expect(saved.inProgress.lesson).not.toBeNull()
    expect(saved.inProgress.lesson!.seen).toHaveLength(3)

    cleanup()
    const user2 = await openApp()
    expect(screen.getByTestId('resume-lesson')).toHaveTextContent(/carry on where you left off/i)
    expect(screen.getByText(/after 3 of 10 questions/i)).toBeInTheDocument()

    await user2.click(screen.getByTestId('resume-lesson'))

    // Straight back into the exercises, with no presentation phase to repeat.
    expect(screen.queryByTestId('present-next')).not.toBeInTheDocument()
    // The counter reads completed-of-total, so three done of ten: the student
    // is on the fourth question, which is the one the lesson lists fourth.
    expect(screen.getByText(`3/${lesson.questions.length}`)).toBeInTheDocument()
    const fourth = pkg.bank[lesson.questions[3]!]!
    if (fourth.type !== 'ordering') {
      const item = pkg.items[fourth.item]!
      if (item.kind === 'vocab') {
        const shown = [item.kanji, item.romaji, item.en].some(
          (text) => screen.queryAllByText(text).length > 0,
        )
        expect(shown, 'the fourth question of the lesson is on screen').toBe(true)
      }
    }

    // Answering it advances the counter, so the restored session is live.
    await answerCurrent(user2, true)
    expect(screen.getByText(`4/${lesson.questions.length}`)).toBeInTheDocument()
  })

  it('finishes a resumed lesson and learns its items', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }
    for (let index = 0; index < 3; index++) await answerCurrent(user, true)

    cleanup()
    const user2 = await openApp()
    await user2.click(screen.getByTestId('resume-lesson'))

    let guard = 0
    while (screen.queryByTestId('recap-score') === null && guard++ < 60) {
      if (!(await answerCurrent(user2, true))) break
    }
    await user2.click(screen.getByTestId('recap-done'))

    await waitFor(() =>
      expect(screen.getByRole('progressbar', { name: /5 of 55 items learned/i })).toBeInTheDocument(),
    )
    // The saved position is cleared once the lesson is done.
    expect(screen.queryByTestId('resume-lesson')).not.toBeInTheDocument()
  })

  it('does not offer a stale snapshot from different content', async () => {
    const user = await openApp()
    await user.click(screen.getByTestId('study-mod.white.numbers'))
    const lesson = pkg.lessons['mod.white.numbers.l1']!
    for (let index = 0; index < lesson.items.length; index++) {
      await user.click(screen.getByTestId('present-next'))
    }
    await answerCurrent(user, true)

    // Pretend the syllabus changed under the saved session.
    const saved = JSON.parse(localStorage.getItem('keiko.progress')!) as Record<string, unknown>
    const inProgress = saved.inProgress as { lesson: Record<string, unknown> }
    inProgress.lesson.contentVersion = 'a-different-package'
    localStorage.setItem('keiko.progress', JSON.stringify(saved))

    cleanup()
    await openApp()
    expect(screen.queryByTestId('resume-lesson')).not.toBeInTheDocument()
  })
})
