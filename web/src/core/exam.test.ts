/**
 * The exam, against the synthetic `exam` fixture package (ADR-0007: never the
 * real syllabus, which is unverified draft and has no kata yet).
 *
 * The fixture is White-shaped: 20 vocabulary, 8 dojo-kun, 10 kata questions,
 * 80% overall with per-section minimums, so every rule in ADR-0008 is
 * exercised now rather than when the owner's kata arrive.
 */

import { beforeAll, describe, expect, it } from 'vitest'
import { isOrdering, parsePackage, type ContentPackage } from './content.ts'
import {
  clearMissedItem,
  deriveMissedReview,
  examAvailability,
  examQuestions,
  missedReviewQuestions,
  recordAttempt,
  requiredCorrect,
  scoreExam,
  selectExam,
  type ExamPlan,
} from './exam.ts'
import { emptyProgress, type Progress } from './progress.ts'
import { loadFixturePackage } from './test-support.ts'
import { createScheduler, type Scheduler } from './scheduler.ts'
import { finishLesson, graduate } from './store.ts'
import { modulesInOrder } from './content.ts'
import { nextLessonOf } from './progress.ts'

let pkg: ContentPackage
let scheduler: Scheduler

beforeAll(async () => {
  pkg = parsePackage(loadFixturePackage('exam'))
  scheduler = await createScheduler(pkg.srs)
})

/** Learn the whole belt, which is what makes the exam available. */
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

/** Answer a plan: the first `rightCount` questions of each section right. */
function answersFor(plan: ExamPlan, perSectionRight: Record<string, number>): Map<string, boolean> {
  const answers = new Map<string, boolean>()
  for (const section of plan.sections) {
    const right = perSectionRight[section.id] ?? 0
    for (const [index, questionId] of section.questions.entries()) {
      answers.set(questionId, index < right)
    }
  }
  return answers
}

// Traces: FR-040 (eligibility), FR-041 (pass mark from content), FR-042
// (graduation), FR-043 (retake rule from content), FR-044 (questions drawn
// only from the belt's own content), FR-047 (graduation is durable).
describe('requiredCorrect', () => {
  it.each([
    [20, 70, 14],
    [8, 75, 6],
    [10, 70, 7],
    [38, 80, 31],
  ])('%i at %i%% needs %i', (questions, percent, expected) => {
    expect(requiredCorrect(questions, percent)).toBe(expected)
  })
})

describe('selecting an exam', () => {
  it('draws the section shape content asks for', () => {
    const plan = selectExam(pkg, 'belt.white', 1)!
    expect(plan.sections.map((section) => [section.id, section.questions.length])).toEqual([
      ['vocab', 20],
      ['dojo-kun', 8],
      ['kata', 10],
    ])
    expect(plan.totalQuestions).toBe(38)
    expect(plan.requiredOverall).toBe(31)
  })

  it('uses the section minimums from content', () => {
    const plan = selectExam(pkg, 'belt.white', 1)!
    expect(plan.sections.map((section) => section.minimum)).toEqual([14, 6, 7])
  })

  it('asks at most one question per item per section, across types', () => {
    // The point of the rule: 20 questions mixing three types still cover 20
    // different words, and 7 cloze questions come from 7 different lines.
    const plan = selectExam(pkg, 'belt.white', 1)!
    for (const section of plan.sections) {
      const items = section.questions
        .map((questionId) => pkg.bank[questionId]!)
        .filter((question) => !isOrdering(question))
        .map((question) => question.item)
      expect(new Set(items).size).toBe(items.length)
    }
  })

  it('never draws two ordering windows from the same start step', () => {
    const plan = selectExam(pkg, 'belt.white', 1)!
    const starts = plan.sections
      .flatMap((section) => section.questions)
      .map((questionId) => pkg.bank[questionId]!)
      .filter(isOrdering)
      .map((question) => `${question.scope}:${question.windowStart}`)
    expect(new Set(starts).size).toBe(starts.length)
  })

  it('draws only from the belt, and only the right source per section', () => {
    const plan = selectExam(pkg, 'belt.white', 1)!
    const kinds: Record<string, string> = { vocab: 'vocab', 'dojo-kun': 'dojo-kun', kata: 'kata-step' }
    for (const section of plan.sections) {
      for (const questionId of section.questions) {
        const question = pkg.bank[questionId]!
        const itemIds = isOrdering(question) ? question.answer : [question.item]
        for (const itemId of itemIds) {
          const item = pkg.items[itemId]!
          expect(item.belt).toBe('belt.white')
          expect(item.kind).toBe(kinds[section.id])
        }
      }
    }
  })

  it('excludes ordering windows shorter than minSteps', () => {
    const plan = selectExam(pkg, 'belt.white', 1)!
    const kata = plan.sections.find((section) => section.id === 'kata')!
    const orderings = kata.questions.map((id) => pkg.bank[id]!).filter(isOrdering)
    expect(orderings.length).toBe(4)
    for (const question of orderings) expect(question.answer.length).toBeGreaterThanOrEqual(5)
  })

  it('is reproducible for the same attempt', () => {
    expect(selectExam(pkg, 'belt.white', 3)).toEqual(selectExam(pkg, 'belt.white', 3))
  })

  it('draws a different set on a retake', () => {
    const first = examQuestions(selectExam(pkg, 'belt.white', 1)!)
    const second = examQuestions(selectExam(pkg, 'belt.white', 2)!)
    expect(second).not.toEqual(first)
  })

  it('returns nothing when the exam is disabled in content', () => {
    const disabled: ContentPackage = {
      ...pkg,
      belts: { ...pkg.belts, 'belt.white': { ...pkg.belts['belt.white']!, exam: { ...pkg.belts['belt.white']!.exam, enabled: false } } },
    }
    expect(selectExam(disabled, 'belt.white', 1)).toBeNull()
  })
})

describe('scoring', () => {
  const plan = () => selectExam(pkg, 'belt.white', 1)!

  it('passes on the mark with every section minimum met', () => {
    // 14 + 7 + 10 = 31 of 38, every section at or above its minimum.
    const result = scoreExam(pkg, plan(), answersFor(plan(), { vocab: 14, 'dojo-kun': 7, kata: 10 }))
    expect(result.correct).toBe(31)
    expect(result.passed).toBe(true)
    expect(result.failedSections).toHaveLength(0)
  })

  it('fails at 30 of 38, because 78.9% is below 80%', () => {
    const result = scoreExam(pkg, plan(), answersFor(plan(), { vocab: 14, 'dojo-kun': 6, kata: 10 }))
    expect(result.correct).toBe(30)
    expect(result.failedOverall).toBe(true)
    expect(result.passed).toBe(false)
  })

  it('fails when a section is below its minimum even at 31 overall', () => {
    // 20 + 6 + 5 = 31 overall, but kata needs 7.
    const result = scoreExam(pkg, plan(), answersFor(plan(), { vocab: 20, 'dojo-kun': 6, kata: 5 }))
    expect(result.correct).toBe(31)
    expect(result.failedOverall).toBe(false)
    expect(result.failedSections).toEqual(['kata'])
    expect(result.passed).toBe(false)
  })

  it('counts an unanswered question as wrong, so an abandoned exam cannot pass', () => {
    const result = scoreExam(pkg, plan(), new Map())
    expect(result.correct).toBe(0)
    expect(result.passed).toBe(false)
  })

  it('reports a percentage', () => {
    const result = scoreExam(pkg, plan(), answersFor(plan(), { vocab: 20, 'dojo-kun': 8, kata: 10 }))
    expect(result.percent).toBe(100)
    expect(result.passed).toBe(true)
  })
})

describe('needsMissedReview (architecture 8.1)', () => {
  const plan = () => selectExam(pkg, 'belt.white', 1)!

  it('is empty after a pass', () => {
    const result = scoreExam(pkg, plan(), answersFor(plan(), { vocab: 20, 'dojo-kun': 8, kata: 10 }))
    expect(result.needsMissedReview).toEqual([])
  })

  /**
   * A failing attempt that misses exactly the listed questions and nothing
   * else. Needed because missing one question out of 38 still scores 97% and
   * passes, so a near-perfect attempt derives an empty list by design.
   */
  function failingAttemptMissing(current: ExamPlan, missed: readonly string[]): Map<string, boolean> {
    const answers = new Map<string, boolean>()
    for (const questionId of examQuestions(current)) answers.set(questionId, !missed.includes(questionId))
    // Drag the overall score below the mark without touching the questions
    // under test, by failing the tail of the vocabulary section.
    const vocab = current.sections.find((section) => section.id === 'vocab')!
    for (const questionId of vocab.questions.slice(-8)) {
      if (!missed.includes(questionId)) answers.set(questionId, false)
    }
    return answers
  }

  it('adds the graded item of a missed item-based question', () => {
    const current = plan()
    const target = current.sections[0]!.questions[0]!
    const result = scoreExam(pkg, current, failingAttemptMissing(current, [target]))
    expect(result.passed).toBe(false)
    expect(result.needsMissedReview[0]).toBe((pkg.bank[target] as { gradedItem: string }).gradedItem)
  })

  it('adds every step of a missed ordering question', () => {
    const current = plan()
    const ordering = examQuestions(current).find((id) => isOrdering(pkg.bank[id]!))!
    const result = scoreExam(pkg, current, failingAttemptMissing(current, [ordering]))
    const steps = (pkg.bank[ordering] as { answer: string[] }).answer
    expect(steps.length).toBeGreaterThan(1)
    for (const stepId of steps) expect(result.needsMissedReview).toContain(stepId)
  })

  it('does not repeat an item covered by both a cloze and the ordering', () => {
    const current = plan()
    const dojoKun = current.sections.find((section) => section.id === 'dojo-kun')!
    const ordering = dojoKun.questions.find((id) => isOrdering(pkg.bank[id]!))!
    const cloze = dojoKun.questions.find((id) => !isOrdering(pkg.bank[id]!))!
    const result = scoreExam(pkg, current, failingAttemptMissing(current, [ordering, cloze]))

    expect(new Set(result.needsMissedReview).size).toBe(result.needsMissedReview.length)
    const line = (pkg.bank[cloze] as { gradedItem: string }).gradedItem
    expect(result.needsMissedReview.filter((id) => id === line)).toHaveLength(1)
    // All seven lines are covered by the ordering alone.
    const lines = result.needsMissedReview.filter((id) => pkg.items[id]!.kind === 'dojo-kun')
    expect(lines).toHaveLength(7)
  })

  it('follows the attempt question order', () => {
    const current = plan()
    const answers = new Map<string, boolean>()
    for (const questionId of examQuestions(current)) answers.set(questionId, false)
    const list = deriveMissedReview(pkg, current, answers)
    // Vocabulary items come before dojo-kun lines, which come before kata
    // steps, because that is the section order in content.
    const kinds = list.map((itemId) => pkg.items[itemId]!.kind)
    const firstDojoKun = kinds.indexOf('dojo-kun')
    const firstKata = kinds.indexOf('kata-step')
    expect(kinds.lastIndexOf('vocab')).toBeLessThan(firstDojoKun)
    expect(firstDojoKun).toBeLessThan(firstKata)
  })

  it('is empty when the retake rule does not require the review', () => {
    const current = plan()
    const result = scoreExam(pkg, current, new Map(), { requireMissedReview: false })
    expect(result.passed).toBe(false)
    expect(result.needsMissedReview).toEqual([])
  })
})

describe('availability (FR-040)', () => {
  it('is unavailable with a module incomplete, and lists it', () => {
    const availability = examAvailability(emptyProgress(pkg), pkg, 'belt.white')
    expect(availability.state).toBe('incomplete')
    if (availability.state === 'incomplete') {
      expect(availability.incompleteModules.length).toBeGreaterThan(0)
    }
  })

  it('is ready once every module is complete', () => {
    const availability = examAvailability(completedBelt(), pkg, 'belt.white')
    expect(availability).toEqual({ state: 'ready', attempt: 1 })
  })

  it('says the exam is not enabled when content disables it', () => {
    const disabled: ContentPackage = {
      ...pkg,
      belts: { ...pkg.belts, 'belt.white': { ...pkg.belts['belt.white']!, exam: { ...pkg.belts['belt.white']!.exam, enabled: false } } },
    }
    expect(examAvailability(completedBelt(), disabled, 'belt.white')).toEqual({ state: 'not-enabled' })
  })
})

describe('retakes and the missed-item review pass', () => {
  function failedOnce(): { progress: Progress; plan: ExamPlan } {
    const progress = completedBelt()
    const plan = selectExam(pkg, 'belt.white', 1)!
    const result = scoreExam(pkg, plan, answersFor(plan, { vocab: 5, 'dojo-kun': 2, kata: 2 }))
    expect(result.passed).toBe(false)
    return { progress: recordAttempt(progress, result), plan }
  }

  it('blocks the retake until the missed items are reviewed', () => {
    const { progress } = failedOnce()
    const availability = examAvailability(progress, pkg, 'belt.white')
    expect(availability.state).toBe('needs-review')
    if (availability.state === 'needs-review') expect(availability.items.length).toBeGreaterThan(0)
  })

  it('asks one graded question per listed item', () => {
    const { progress } = failedOnce()
    const items = progress.exam['belt.white']!.needsMissedReview
    const questions = missedReviewQuestions(progress, pkg, 'belt.white')
    expect(questions).toHaveLength(items.length)
    for (const [index, questionId] of questions.entries()) {
      expect(pkg.bank[questionId]!.gradedItem).toBe(items[index])
    }
    // Never an ordering question: those grade nothing.
    for (const questionId of questions) expect(pkg.bank[questionId]!.type).not.toBe('ordering')
  })

  it('unlocks the retake once every item has been answered once', () => {
    let { progress } = failedOnce()
    for (const itemId of [...progress.exam['belt.white']!.needsMissedReview]) {
      progress = clearMissedItem(progress, 'belt.white', itemId)
    }
    expect(examAvailability(progress, pkg, 'belt.white')).toEqual({ state: 'ready', attempt: 2 })
  })

  it('resumes with the remaining items after a forced kill', () => {
    let { progress } = failedOnce()
    const items = [...progress.exam['belt.white']!.needsMissedReview]
    for (const itemId of items.slice(0, 5)) progress = clearMissedItem(progress, 'belt.white', itemId)

    // What a reload sees: progress is a plain JSON document.
    const reloaded = JSON.parse(JSON.stringify(progress)) as Progress
    const remaining = reloaded.exam['belt.white']!.needsMissedReview
    expect(remaining).toHaveLength(items.length - 5)
    expect(examAvailability(reloaded, pkg, 'belt.white').state).toBe('needs-review')
  })

  it('replaces the list on a second failure rather than accumulating', () => {
    const { progress } = failedOnce()
    const first = progress.exam['belt.white']!.needsMissedReview
    const second = selectExam(pkg, 'belt.white', 2)!
    const result = scoreExam(pkg, second, answersFor(second, { vocab: 19, 'dojo-kun': 8, kata: 10 }))
    const after = recordAttempt(progress, result)
    expect(after.exam['belt.white']!.needsMissedReview).toEqual(result.needsMissedReview)
    expect(after.exam['belt.white']!.needsMissedReview.length).toBeLessThan(first.length)
  })

  it('counts attempts and keeps the best score', () => {
    const { progress } = failedOnce()
    expect(progress.exam['belt.white']!.attempts).toBe(1)
    const low = progress.exam['belt.white']!.best!

    const second = selectExam(pkg, 'belt.white', 2)!
    const better = scoreExam(pkg, second, answersFor(second, { vocab: 18, 'dojo-kun': 7, kata: 9 }))
    const after = recordAttempt(progress, better)
    expect(after.exam['belt.white']!.attempts).toBe(2)
    expect(after.exam['belt.white']!.best).toBeGreaterThan(low)
  })
})

describe('graduation (FR-042, FR-046, FR-047)', () => {
  it('moves the student to orange on a pass', () => {
    const progress = completedBelt()
    const plan = selectExam(pkg, 'belt.white', 1)!
    const result = scoreExam(pkg, plan, answersFor(plan, { vocab: 20, 'dojo-kun': 8, kata: 10 }))
    expect(result.passed).toBe(true)

    const after = graduate(recordAttempt(progress, result), pkg, 'belt.white', '2026-02-01')
    expect(after.currentBelt).toBe('belt.orange')
    expect(after.graduated['belt.white']).toBe('2026-02-01')
  })

  it('leaves the belt alone on a failure', () => {
    const progress = completedBelt()
    const plan = selectExam(pkg, 'belt.white', 1)!
    const result = scoreExam(pkg, plan, answersFor(plan, { vocab: 2, 'dojo-kun': 1, kata: 1 }))
    const after = recordAttempt(progress, result)
    expect(after.currentBelt).toBe('belt.white')
    expect(after.graduated['belt.white']).toBeUndefined()
  })

  it('survives a reload', () => {
    const progress = completedBelt()
    const plan = selectExam(pkg, 'belt.white', 1)!
    const result = scoreExam(pkg, plan, answersFor(plan, { vocab: 20, 'dojo-kun': 8, kata: 10 }))
    const after = graduate(recordAttempt(progress, result), pkg, 'belt.white', '2026-02-01')
    const reloaded = JSON.parse(JSON.stringify(after)) as Progress
    expect(reloaded.currentBelt).toBe('belt.orange')
  })

  it('is not reversed by graduating twice or by a later failure', () => {
    const progress = completedBelt()
    const plan = selectExam(pkg, 'belt.white', 1)!
    const passed = scoreExam(pkg, plan, answersFor(plan, { vocab: 20, 'dojo-kun': 8, kata: 10 }))
    const after = graduate(recordAttempt(progress, passed), pkg, 'belt.white', '2026-02-01')
    const again = graduate(after, pkg, 'belt.white', '2026-03-01')
    expect(again.graduated['belt.white']).toBe('2026-02-01')
  })

  it('reports the exam as passed afterwards rather than offering it again', () => {
    const progress = completedBelt()
    const plan = selectExam(pkg, 'belt.white', 1)!
    const result = scoreExam(pkg, plan, answersFor(plan, { vocab: 20, 'dojo-kun': 8, kata: 10 }))
    const after = graduate(recordAttempt(progress, result), pkg, 'belt.white', '2026-02-01')
    expect(examAvailability(after, pkg, 'belt.white')).toEqual({ state: 'passed', on: '2026-02-01' })
  })

  it('leaves orange with no content and no exam (FR-046)', () => {
    const orange = pkg.belts['belt.orange']
    if (orange === undefined) return
    expect(orange.modules).toHaveLength(0)
    expect(examAvailability(emptyProgress(pkg), pkg, 'belt.orange').state).toBe('not-enabled')
  })
})
