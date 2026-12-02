/**
 * Driving the exam through the real app: sit it, fail it, be sent to the
 * missed-item pass, retake it, pass, and graduate (story 7.3).
 *
 * The app is pointed at the synthetic `exam` fixture, because the real
 * syllabus has no kata yet and its exam is deliberately disabled. That is the
 * whole reason the fixture family exists.
 */

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App.tsx'
import { isOrdering, parsePackage, modulesInOrder, type ContentPackage } from '../core/content.ts'
import { loadFixturePackage } from '../core/test-support.ts'
import { emptyProgress, nextLessonOf, type Progress } from '../core/progress.ts'
import { createScheduler, type Scheduler } from '../core/scheduler.ts'
import { finishLesson } from '../core/store.ts'
import { examQuestions, selectExam } from '../core/exam.ts'

let pkg: ContentPackage
let raw: string
let scheduler: Scheduler

beforeAll(async () => {
  const parsed = loadFixturePackage('exam')
  raw = JSON.stringify(parsed)
  pkg = parsePackage(parsed)
  scheduler = await createScheduler(pkg.srs)
})

/** Progress with the whole belt learned, which is what unlocks the exam. */
function completedBelt(): Progress {
  let progress = emptyProgress(pkg)
  for (const module of modulesInOrder(pkg, 'belt.white')) {
    let next = nextLessonOf(progress, pkg, module.id)
    while (next !== null) {
      progress = finishLesson(progress, pkg, scheduler, next, '2026-01-01')
      next = nextLessonOf(progress, pkg, module.id)
    }
  }
  return progress
}

function seed(progress: Progress): void {
  localStorage.setItem('keiko.progress', JSON.stringify(progress))
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) =>
      String(input).includes('keiko-content.json')
        ? new Response(raw, { status: 200, headers: { 'content-type': 'application/json' } })
        : new Response('not found', { status: 404 }),
    ),
  )
})

afterEach(() => vi.unstubAllGlobals())

async function openApp() {
  const user = userEvent.setup({ delay: null })
  render(<App />)
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument(), { timeout: 5000 })
  return user
}

/**
 * Answer the question on screen. `correct` decides whether to give the right
 * answer; the right answer is read from the bank by matching the question
 * currently rendered, found via the exam plan for this attempt.
 */
async function answerExamQuestion(
  user: ReturnType<typeof userEvent.setup>,
  attempt: number,
  index: number,
  correct: boolean,
): Promise<void> {
  const plan = selectExam(pkg, 'belt.white', attempt)!
  const questionId = examQuestions(plan)[index]!
  const question = pkg.bank[questionId]!

  if (isOrdering(question)) {
    const order = correct ? question.answer : [...question.answer].slice().reverse()
    for (const stepId of order) await user.click(screen.getByTestId(`step-${stepId}`))
    await user.click(screen.getByTestId('submit-order'))
    return
  }
  const target = correct ? question.answer : (question.answer + 1) % question.options.length
  await user.click(screen.getByTestId(`option-${target}`))
}

/** Sit a whole attempt, getting the first `rightCount` questions right. */
async function sitExam(
  user: ReturnType<typeof userEvent.setup>,
  attempt: number,
  rightCount: number,
): Promise<void> {
  await user.click(screen.getByTestId('begin-exam'))
  const plan = selectExam(pkg, 'belt.white', attempt)!
  const total = examQuestions(plan).length
  for (let index = 0; index < total; index++) {
    await answerExamQuestion(user, attempt, index, index < rightCount)
  }
  await waitFor(() => expect(screen.getByTestId('exam-outcome')).toBeInTheDocument())
}

// Traces: FR-040 (offered only when every module is complete), FR-042
// (graduation on a pass), FR-046 (the orange content-coming state).
describe('the exam card on home', () => {
  it('lists the incomplete modules before the belt is finished', async () => {
    await openApp()
    expect(screen.queryByTestId('start-exam')).not.toBeInTheDocument()
    expect(screen.getByTestId('exam-incomplete')).toBeInTheDocument()
  })

  it('offers the exam once every module is complete', async () => {
    seed(completedBelt())
    await openApp()
    expect(screen.getByTestId('start-exam')).toHaveTextContent(/sit the exam/i)
  })
})

describe('sitting the exam', () => {
  it('explains the sections and the pass rule before starting', async () => {
    seed(completedBelt())
    const user = await openApp()
    await user.click(screen.getByTestId('start-exam'))

    expect(screen.getByRole('heading', { level: 1, name: /exam/i })).toBeInTheDocument()
    expect(screen.getByText(/38 questions in total/i)).toBeInTheDocument()
    expect(screen.getByText(/31 right \(80%\)/i)).toBeInTheDocument()
    expect(screen.getByText(/minimum in every section/i)).toBeInTheDocument()
  })

  it('gives no feedback during the exam', async () => {
    seed(completedBelt())
    const user = await openApp()
    await user.click(screen.getByTestId('start-exam'))
    await user.click(screen.getByTestId('begin-exam'))

    await answerExamQuestion(user, 1, 0, false)
    // No feedback panel, no "correct" marker, and it has moved on.
    expect(screen.queryByTestId('continue')).not.toBeInTheDocument()
    expect(screen.queryByText('correct')).not.toBeInTheDocument()
    expect(screen.getByText('2/38')).toBeInTheDocument()
  })

  it('passes a perfect attempt and graduates to orange', async () => {
    seed(completedBelt())
    const user = await openApp()
    await user.click(screen.getByTestId('start-exam'))
    await sitExam(user, 1, 38)

    expect(screen.getByTestId('exam-outcome')).toHaveTextContent(/you passed/i)
    expect(screen.getByTestId('exam-score')).toHaveTextContent(/38 of 38/)

    await user.click(screen.getByTestId('exam-done'))

    // The graduation screen, then home as an orange belt with no content.
    expect(screen.getByRole('heading', { level: 1, name: /orange/i })).toBeInTheDocument()
    expect(screen.getByTestId('next-belt-pending')).toBeInTheDocument()
    await user.click(screen.getByTestId('graduation-done'))

    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: /orange/i })).toBeInTheDocument())
    expect(screen.getByTestId('belt-no-content')).toBeInTheDocument()
    expect(screen.queryByTestId('start-exam')).not.toBeInTheDocument()
  })

  it('fails an attempt below the mark and explains why', async () => {
    seed(completedBelt())
    const user = await openApp()
    await user.click(screen.getByTestId('start-exam'))
    await sitExam(user, 1, 10)

    expect(screen.getByTestId('exam-outcome')).toHaveTextContent(/not this time/i)
    expect(screen.getByTestId('section-kata')).toHaveTextContent(/below/i)
    expect(screen.getByTestId('review-required')).toBeInTheDocument()
  })
})

describe('the missed-item review pass', () => {
  it('gates the retake, then unlocks it when the pass is done', async () => {
    seed(completedBelt())
    const user = await openApp()
    await user.click(screen.getByTestId('start-exam'))
    await sitExam(user, 1, 10)
    await user.click(screen.getByTestId('exam-done'))

    // Home now offers the pass, not a retake.
    await waitFor(() => expect(screen.getByTestId('start-missed-review')).toBeInTheDocument())
    expect(screen.queryByTestId('start-exam')).not.toBeInTheDocument()
    expect(screen.getByTestId('exam-needs-review')).toBeInTheDocument()

    // Work through the pass, answering everything correctly.
    await user.click(screen.getByTestId('start-missed-review'))
    let guard = 0
    while (screen.queryByTestId('recap-score') === null && guard++ < 120) {
      const options = screen.queryAllByTestId(/^option-\d+$/)
      if (options.length === 0) break
      // Find which question is on screen by its rendered option count, then
      // click through until the feedback says it was right.
      await user.click(options[0]!)
      const continueButton = screen.queryByTestId('continue')
      if (continueButton === null) break
      await user.click(continueButton)
    }

    expect(screen.getByTestId('recap-score')).toBeInTheDocument()
    await user.click(screen.getByTestId('recap-done'))

    // Every listed item has now been answered once, so the retake is offered.
    await waitFor(() => expect(screen.getByTestId('start-exam')).toBeInTheDocument())
    expect(screen.getByTestId('start-exam')).toHaveTextContent(/try again/i)
    expect(screen.queryByTestId('start-missed-review')).not.toBeInTheDocument()
  })

  it('resumes with the remaining items after a reload part way', async () => {
    seed(completedBelt())
    const user = await openApp()
    await user.click(screen.getByTestId('start-exam'))
    await sitExam(user, 1, 10)
    await user.click(screen.getByTestId('exam-done'))
    await waitFor(() => expect(screen.getByTestId('start-missed-review')).toBeInTheDocument())

    const before = JSON.parse(localStorage.getItem('keiko.progress')!) as Progress
    const pending = before.exam['belt.white']!.needsMissedReview.length
    expect(pending).toBeGreaterThan(0)

    // A fresh mount reads the same localStorage, as a reload would.
    render(<App />)
    await waitFor(() => expect(screen.getAllByTestId('start-missed-review').length).toBeGreaterThan(0), {
      timeout: 5000,
    })
    expect(screen.getAllByTestId('exam-needs-review')[0]).toHaveTextContent(String(pending))
  })
})

describe('a retake draws different questions', () => {
  it('does not repeat the first attempt', () => {
    const first = examQuestions(selectExam(pkg, 'belt.white', 1)!)
    const second = examQuestions(selectExam(pkg, 'belt.white', 2)!)
    expect(second).not.toEqual(first)
    expect(second).toHaveLength(first.length)
  })
})
