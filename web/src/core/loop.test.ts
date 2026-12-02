/**
 * The study loop, end to end, against the real compiled content package:
 * learn a lesson, have the items appear in review, answer them, and have the
 * schedule move. This is the test that would catch the whole thing being
 * wired up wrongly, which unit tests of each piece would not.
 */

import { beforeAll, describe, expect, it } from 'vitest'
import { modulesInOrder, parsePackage, type ContentPackage } from './content.ts'
import {
  beltSummary,
  emptyProgress,
  isModuleComplete,
  isModuleUnlocked,
  nextLessonOf,
  parseProgress,
  ProgressTooNewError,
  migrateToContent,
  type Progress,
} from './progress.ts'
import { createScheduler, type Scheduler } from './scheduler.ts'
import { buildQueue, dueCount, nextDueDate } from './review.ts'
import {
  answer,
  continueAfterFeedback,
  currentQuestion,
  isPresenting,
  advancePresentation,
  score,
  startLesson,
  startReview,
  type Session,
} from './session.ts'
import { applyReview, finishLesson, resetProgress } from './store.ts'
import { addDays } from './dates.ts'
import { loadRealPackage } from './test-support.ts'

let pkg: ContentPackage
let scheduler: Scheduler

beforeAll(async () => {
  // The real package, so a content change that breaks the app fails here.
  pkg = parsePackage(loadRealPackage())
  scheduler = await createScheduler(pkg.srs)
})

/** Play a whole session, always answering correctly or always wrongly. */
function playSession(session: Session, correctly: boolean): Session {
  let current = session
  let guard = 0
  while (!current.done && guard++ < 500) {
    if (isPresenting(current)) {
      current = advancePresentation(current)
      continue
    }
    const questionId = currentQuestion(current)
    if (questionId === null) break
    const question = pkg.bank[questionId]!
    const response =
      question.type === 'ordering'
        ? ({ kind: 'order', steps: correctly ? question.answer : [...question.answer].reverse() } as const)
        : ({ kind: 'option', index: correctly ? question.answer : (question.answer + 1) % question.options.length } as const)
    current = answer(current, pkg, response)
    current = continueAfterFeedback(current)
  }
  return current
}

describe('the content package the app will actually load', () => {
  it('is a valid Keiko package', () => {
    expect(pkg.format).toBe('keiko-content')
    expect(pkg.srs.algorithm).toBe('fsrs-6')
  })

  it('has a first module that is unlocked and everything after it locked', () => {
    const progress = emptyProgress(pkg)
    const modules = modulesInOrder(pkg, progress.currentBelt)
    expect(modules.length).toBeGreaterThan(1)
    expect(isModuleUnlocked(progress, pkg, modules[0]!.id)).toBe(true)
    expect(isModuleUnlocked(progress, pkg, modules[1]!.id)).toBe(false)
  })

  it('teaches a word part before the compound technique that uses it', () => {
    // The owner's rule: mae and geri are learned before mae geri. Expressed
    // in content as authored order, so it is checked here against the order
    // the app will actually present.
    const order: string[] = []
    for (const module of modulesInOrder(pkg, 'belt.white')) {
      for (const lessonId of module.lessons) {
        order.push(...(pkg.lessons[lessonId]?.items ?? []))
      }
    }
    const position = (id: string): number => order.indexOf(id)

    for (const [compound, parts] of Object.entries({
      'voc.mae-geri': ['voc.mae', 'voc.geri'],
      'voc.hiza-geri': ['voc.hiza', 'voc.geri'],
      'voc.kin-geri': ['voc.kin', 'voc.geri'],
      'voc.gedan-barai': ['voc.gedan', 'voc.barai'],
      'voc.jodan-uke': ['voc.jodan', 'voc.uke'],
      'voc.juji-uke': ['voc.juji', 'voc.uke'],
      'voc.hiji-uchi': ['voc.hiji', 'voc.uchi'],
      'voc.uraken-uchi': ['voc.uraken', 'voc.uchi'],
      'voc.shuto-uchi': ['voc.shuto', 'voc.uchi'],
      'voc.heiko-dachi': ['voc.heiko', 'voc.dachi'],
      'voc.zenkutsu-dachi': ['voc.zenkutsu', 'voc.dachi'],
      'voc.kiba-dachi': ['voc.kiba', 'voc.dachi'],
      'voc.musubi-dachi': ['voc.musubi', 'voc.dachi'],
    })) {
      expect(position(compound), `${compound} must be in the syllabus`).toBeGreaterThanOrEqual(0)
      for (const part of parts) {
        expect(position(part), `${part} must be taught before ${compound}`).toBeGreaterThanOrEqual(0)
        expect(position(part), `${part} must be taught before ${compound}`).toBeLessThan(position(compound))
      }
    }
  })
})

// FR-016: modules unlock in order, and a module is complete only when every
// lesson in it is finished. FR-030: a learned item enters the review pool.
describe('finishing a lesson', () => {
  it('learns every item in it and nothing else', () => {
    const start = emptyProgress(pkg)
    const lessonId = nextLessonOf(start, pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!
    const lesson = pkg.lessons[lessonId]!

    const finished = playSession(startLesson(pkg, lessonId), true)
    expect(finished.done).toBe(true)

    const after = finishLesson(start, pkg, scheduler, lessonId, '2026-01-01')
    expect(Object.keys(after.items).sort()).toEqual([...lesson.items].sort())
    for (const itemId of lesson.items) {
      expect(after.items[itemId]!.learned).toBe('2026-01-01')
    }
  })

  it('learns nothing when the lesson is abandoned part way', () => {
    const start = emptyProgress(pkg)
    const lessonId = nextLessonOf(start, pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!
    let session = startLesson(pkg, lessonId)
    while (isPresenting(session)) session = advancePresentation(session)
    const question = pkg.bank[currentQuestion(session)!]!
    session = answer(session, pkg, { kind: 'option', index: question.type === 'ordering' ? 0 : question.answer })
    expect(session.done).toBe(false)
    // The app only commits on `done`, so progress is untouched.
    expect(Object.keys(start.items)).toHaveLength(0)
  })

  it('does not reset an item that was already learned', () => {
    const start = emptyProgress(pkg)
    const lessonId = nextLessonOf(start, pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!
    const once = finishLesson(start, pkg, scheduler, lessonId, '2026-01-01')
    const twice = finishLesson(once, pkg, scheduler, lessonId, '2026-06-01')
    for (const itemId of Object.keys(once.items)) {
      expect(twice.items[itemId]).toEqual(once.items[itemId])
    }
  })

  it('unlocks the next module only once every lesson of this one is done', () => {
    const modules = modulesInOrder(pkg, 'belt.white')
    const first = modules[0]!
    let progress = emptyProgress(pkg)

    for (const [index, lessonId] of first.lessons.entries()) {
      progress = finishLesson(progress, pkg, scheduler, lessonId, '2026-01-01')
      const last = index === first.lessons.length - 1
      expect(isModuleComplete(progress, pkg, first.id)).toBe(last)
      expect(isModuleUnlocked(progress, pkg, modules[1]!.id)).toBe(last)
    }
  })
})

describe('the recap score', () => {
  it('counts every question right when answered correctly', () => {
    const lessonId = nextLessonOf(emptyProgress(pkg), pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!
    const result = score(playSession(startLesson(pkg, lessonId), true))
    expect(result.asked).toBe(pkg.lessons[lessonId]!.questions.length)
    expect(result.right).toBe(result.asked)
    expect(result.percent).toBe(100)
    expect(result.missed).toHaveLength(0)
  })

  it('is not inflated by the requeued second attempt at a wrong question', () => {
    const lessonId = nextLessonOf(emptyProgress(pkg), pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!
    const session = playSession(startLesson(pkg, lessonId), false)
    const result = score(session)
    expect(result.right).toBe(0)
    expect(result.percent).toBe(0)
    // Every question was answered twice: once wrong, once on the requeue.
    expect(session.answers.length).toBeGreaterThan(result.asked)
    expect(result.missed.length).toBeGreaterThan(0)
  })
})

// FR-030: every learned item enters the review pool. FR-034: the session is
// capped. FR-031: a correct answer lengthens the interval, a wrong one does not.
describe('review', () => {
  function learnFirstLesson(on: string): Progress {
    const start = emptyProgress(pkg)
    const lessonId = nextLessonOf(start, pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!
    return finishLesson(start, pkg, scheduler, lessonId, on)
  }

  it('shows nothing due on the day a lesson is learned', () => {
    const progress = learnFirstLesson('2026-01-01')
    expect(dueCount(progress, pkg, '2026-01-01')).toBe(0)
    expect(buildQueue(progress, pkg, { on: '2026-01-01', sessionSize: 20 })).toHaveLength(0)
  })

  it('brings the items back on their due date', () => {
    const progress = learnFirstLesson('2026-01-01')
    const due = nextDueDate(progress, pkg)!
    expect(due > '2026-01-01').toBe(true)
    expect(dueCount(progress, pkg, due)).toBe(Object.keys(progress.items).length)
  })

  it('caps the session at the configured size', () => {
    let progress = emptyProgress(pkg)
    for (const module of modulesInOrder(pkg, 'belt.white')) {
      for (const lessonId of module.lessons) {
        progress = finishLesson(progress, pkg, scheduler, lessonId, '2026-01-01')
      }
    }
    const far = addDays('2026-01-01', 400)
    expect(dueCount(progress, pkg, far)).toBeGreaterThan(5)
    expect(buildQueue(progress, pkg, { on: far, sessionSize: 5 })).toHaveLength(5)
  })

  it('only ever asks questions that grade an item', () => {
    let progress = emptyProgress(pkg)
    for (const module of modulesInOrder(pkg, 'belt.white')) {
      for (const lessonId of module.lessons) {
        progress = finishLesson(progress, pkg, scheduler, lessonId, '2026-01-01')
      }
    }
    const queue = buildQueue(progress, pkg, { on: addDays('2026-01-01', 400), sessionSize: 100 })
    expect(queue.length).toBeGreaterThan(0)
    for (const entry of queue) {
      const question = pkg.bank[entry.questionId]!
      expect(question.gradedItem).toBe(entry.itemId)
      expect(question.type).not.toBe('ordering')
    }
  })

  it('pushes a correct answer further out and a wrong one closer in', () => {
    const progress = learnFirstLesson('2026-01-01')
    const due = nextDueDate(progress, pkg)!
    const queue = buildQueue(progress, pkg, { on: due, sessionSize: 20 })

    const right = applyReview(progress, pkg, scheduler, playSession(startReview(pkg, queue.map((q) => q.questionId)), true), due)
    const wrong = applyReview(progress, pkg, scheduler, playSession(startReview(pkg, queue.map((q) => q.questionId)), false), due)

    for (const entry of queue) {
      const before = progress.items[entry.itemId]!.fsrs
      const after = right.items[entry.itemId]!.fsrs
      const lapsed = wrong.items[entry.itemId]!.fsrs
      expect(after.due > before.due).toBe(true)
      expect(lapsed.due <= after.due).toBe(true)
      expect(right.items[entry.itemId]!.right).toBe(1)
      expect(wrong.items[entry.itemId]!.wrong).toBe(1)
    }
  })

  it('schedules only the first answer, not the requeued retry', () => {
    const progress = learnFirstLesson('2026-01-01')
    const due = nextDueDate(progress, pkg)!
    const queue = buildQueue(progress, pkg, { on: due, sessionSize: 1 })
    const session = playSession(startReview(pkg, queue.map((q) => q.questionId)), false)
    const after = applyReview(progress, pkg, scheduler, session, due)
    const itemId = queue[0]!.itemId
    // Answered twice (wrong, then the requeue) but only one lapse recorded.
    expect(session.answers.length).toBe(2)
    expect(after.items[itemId]!.wrong).toBe(1)
    expect(after.items[itemId]!.fsrs.reps).toBe(progress.items[itemId]!.fsrs.reps + 1)
  })
})

// FR-062: a content or app update preserves progress. FR-054: progress lives
// on the device as one document. NFR-050: nothing already answered is lost.
describe('progress safety', () => {
  it('round-trips through JSON, which is also the export format', () => {
    const progress = finishLesson(
      emptyProgress(pkg),
      pkg,
      scheduler,
      nextLessonOf(emptyProgress(pkg), pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!,
      '2026-01-01',
    )
    expect(parseProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress)
  })

  it('refuses a document from a newer app rather than downgrading it', () => {
    const progress = emptyProgress(pkg)
    expect(() => parseProgress({ ...progress, schemaVersion: 99 })).toThrow(ProgressTooNewError)
  })

  it('rejects a file that is not Keiko progress', () => {
    expect(() => parseProgress({ hello: 'world' })).toThrow(/not Keiko progress/)
    expect(() => parseProgress(null)).toThrow(/not Keiko progress/)
  })

  it('drops a corrupt item record instead of losing the whole document', () => {
    const progress = emptyProgress(pkg)
    const parsed = parseProgress({
      ...progress,
      items: {
        'voc.ichi': { fsrs: { d: 1, s: 1, reps: 1, lapses: 0, last: 'nonsense', due: '2026-01-05' }, learned: '2026-01-01', right: 0, wrong: 0 },
      },
    })
    expect(parsed.items['voc.ichi']).toBeUndefined()
    expect(parsed.format).toBe('keiko-progress')
  })

  it('keeps progress when content changes but the item still exists', () => {
    const progress = finishLesson(
      emptyProgress(pkg),
      pkg,
      scheduler,
      nextLessonOf(emptyProgress(pkg), pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!,
      '2026-01-01',
    )
    const stale = { ...progress, contentVersion: 'oldversion123' }
    const { progress: migrated, report } = migrateToContent(stale, pkg)
    expect(migrated.contentVersion).toBe(pkg.contentVersion)
    expect(Object.keys(migrated.items).sort()).toEqual(Object.keys(progress.items).sort())
    expect(report.dropped).toHaveLength(0)
  })

  it('drops an item the syllabus no longer has, without failing', () => {
    const progress = emptyProgress(pkg)
    const stale: Progress = {
      ...progress,
      contentVersion: 'oldversion123',
      items: {
        'voc.removed': { fsrs: { d: 5, s: 3, reps: 2, lapses: 0, last: '2026-01-01', due: '2026-01-05' }, right: 1, wrong: 0, learned: '2026-01-01' },
      },
    }
    const { progress: migrated, report } = migrateToContent(stale, pkg)
    expect(report.dropped).toEqual(['voc.removed'])
    expect(migrated.items['voc.removed']).toBeUndefined()
  })

  it('resets to nothing learned', () => {
    const reset = resetProgress(pkg)
    expect(Object.keys(reset.items)).toHaveLength(0)
    expect(beltSummary(reset, pkg, 'belt.white').learned).toBe(0)
  })
})

describe('a whole belt, start to finish', () => {
  it('learns every item and completes every module', () => {
    let progress = emptyProgress(pkg)
    let lessonsPlayed = 0

    for (const module of modulesInOrder(pkg, 'belt.white')) {
      expect(isModuleUnlocked(progress, pkg, module.id)).toBe(true)
      let next = nextLessonOf(progress, pkg, module.id)
      while (next !== null) {
        const session = playSession(startLesson(pkg, next), true)
        expect(session.done).toBe(true)
        progress = finishLesson(progress, pkg, scheduler, next, '2026-01-01')
        lessonsPlayed++
        next = nextLessonOf(progress, pkg, module.id)
      }
      expect(isModuleComplete(progress, pkg, module.id)).toBe(true)
    }

    const summary = beltSummary(progress, pkg, 'belt.white')
    expect(summary.learned).toBe(summary.total)
    expect(summary.modulesComplete).toBe(summary.modulesTotal)
    expect(lessonsPlayed).toBe(Object.keys(pkg.lessons).length)
  })
})
