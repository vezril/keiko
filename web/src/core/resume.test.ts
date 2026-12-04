/**
 * Resuming an interrupted session (FR-015) and keeping what was already
 * answered when the app is killed (NFR-050).
 *
 * The second is the one that actually loses a student's work: before this,
 * review answers were applied only when the whole session completed, so a
 * forced kill threw away every answer given. A lesson is different by design
 * and that difference is asserted here too, not assumed.
 */

import { beforeAll, describe, expect, it } from 'vitest'
import { isOrdering, modulesInOrder, parsePackage, type ContentPackage, type Question } from './content.ts'
import { loadRealPackage } from './test-support.ts'
import { emptyProgress, nextLessonOf, parseProgress, type Progress } from './progress.ts'
import { createScheduler, type Scheduler } from './scheduler.ts'
import {
  advancePresentation,
  answer,
  continueAfterFeedback,
  currentQuestion,
  isPresenting,
  restoreSession,
  score,
  snapshotRemaining,
  startLesson,
  startReview,
  toSnapshot,
  type Session,
} from './session.ts'
import { applyAnswer, finishLesson } from './store.ts'
import { buildQueue } from './review.ts'

let pkg: ContentPackage
let scheduler: Scheduler

beforeAll(async () => {
  pkg = parsePackage(loadRealPackage())
  scheduler = await createScheduler(pkg.srs)
})

/**
 * Narrow a question to the multiple-choice form. Throws rather than silently
 * doing something else, because a test that quietly skipped the case it meant
 * to cover would be worse than one that fails.
 */
function choice(question: Question): { answer: number; optionCount: number } {
  if (isOrdering(question)) throw new Error(`expected a choice question, got ordering: ${question.id}`)
  return { answer: question.answer, optionCount: question.options.length }
}

const firstLesson = () => nextLessonOf(emptyProgress(pkg), pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!

/** Advance past the presentation phase. */
function pastPresentation(session: Session): Session {
  let current = session
  while (isPresenting(current)) current = advancePresentation(current)
  return current
}

/** Answer `count` questions correctly, stopping between questions. */
function answerSome(session: Session, count: number): Session {
  let current = session
  for (let index = 0; index < count && !current.done; index++) {
    const questionId = currentQuestion(current)
    if (questionId === null) break
    const question = pkg.bank[questionId]!
    const response = isOrdering(question)
      ? ({ kind: 'order', steps: question.answer } as const)
      : ({ kind: 'option', index: question.answer } as const)
    current = answer(current, pkg, response)
    current = continueAfterFeedback(current)
  }
  return current
}

describe('FR-015: a snapshot is only taken at a point worth restoring', () => {
  it('is taken between questions', () => {
    const session = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 2)
    const snapshot = toSnapshot(session, 'lesson')
    expect(snapshot).not.toBeNull()
    expect(snapshot!.queue.length).toBeGreaterThan(0)
    expect(snapshot!.seen).toHaveLength(2)
  })

  it('is refused while feedback is on screen', () => {
    // A snapshot here would describe an answer counted but not yet acted on,
    // so restoring it would either lose the answer or ask it twice.
    let session = pastPresentation(startLesson(pkg, firstLesson()))
    const question = pkg.bank[currentQuestion(session)!]!
    session = answer(session, pkg, { kind: 'option', index: choice(question).answer })
    expect(session.feedback).not.toBeNull()
    expect(toSnapshot(session, 'lesson')).toBeNull()
  })

  it('is refused for a finished session, since there is nothing to resume', () => {
    const session = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 100)
    expect(session.done).toBe(true)
    expect(toSnapshot(session, 'lesson')).toBeNull()
  })

  it('is taken during the presentation phase too', () => {
    const session = advancePresentation(startLesson(pkg, firstLesson()))
    const snapshot = toSnapshot(session, 'lesson')
    expect(snapshot!.presented).toBe(1)
  })
})

describe('FR-015: restoring puts the student back where they were', () => {
  it('restores the queue, the position and the answers', () => {
    const before = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 3)
    const snapshot = toSnapshot(before, 'lesson')!
    const after = restoreSession(snapshot, pkg)!

    expect(after.queue).toEqual(before.queue)
    expect(after.seen).toEqual(before.seen)
    expect(after.requeued).toEqual(before.requeued)
    expect(after.answers).toEqual(before.answers)
    expect(after.presented).toBe(before.presented)
    expect(after.lessonId).toBe(before.lessonId)
    expect(after.feedback).toBeNull()
  })

  it('asks the same next question it would have asked', () => {
    const before = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 3)
    const after = restoreSession(toSnapshot(before, 'lesson')!, pkg)!
    expect(currentQuestion(after)).toBe(currentQuestion(before))
  })

  it('survives the JSON round trip the storage layer performs', () => {
    const before = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 3)
    const snapshot = toSnapshot(before, 'lesson')!
    const reloaded = parseProgress({
      ...emptyProgress(pkg),
      inProgress: { lesson: JSON.parse(JSON.stringify(snapshot)), review: null },
    })
    const after = restoreSession(reloaded.inProgress.lesson!, pkg)!
    expect(currentQuestion(after)).toBe(currentQuestion(before))
  })

  it('finishes to the same score as an uninterrupted run', () => {
    // The real test of restoring faithfully: the recap must not change.
    const uninterrupted = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 100)

    const interrupted = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 3)
    const resumed = answerSome(restoreSession(toSnapshot(interrupted, 'lesson')!, pkg)!, 100)

    expect(resumed.done).toBe(true)
    expect(score(resumed)).toEqual(score(uninterrupted))
  })

  it('keeps the requeue-once rule across a restart', () => {
    // A question answered wrongly before the interruption must not get a
    // second requeue after it.
    let session = pastPresentation(startLesson(pkg, firstLesson()))
    const questionId = currentQuestion(session)!
    const { answer: right, optionCount } = choice(pkg.bank[questionId]!)
    session = answer(session, pkg, { kind: 'option', index: (right + 1) % optionCount })
    session = continueAfterFeedback(session)
    expect(session.requeued).toContain(questionId)

    const resumed = restoreSession(toSnapshot(session, 'lesson')!, pkg)!
    expect(resumed.requeued).toContain(questionId)

    const finished = answerSome(resumed, 100)
    const asked = finished.answers.filter((record) => record.questionId === questionId)
    expect(asked).toHaveLength(2)
    expect(asked.filter((record) => record.first)).toHaveLength(1)
  })

  it('reports how much is left, for the resume prompt', () => {
    const session = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 3)
    const remaining = snapshotRemaining(toSnapshot(session, 'lesson')!)
    expect(remaining.done).toBe(3)
    expect(remaining.total).toBeGreaterThan(3)
  })
})

describe('FR-015: a snapshot that cannot be trusted is refused, not repaired', () => {
  it('refuses one from a different content package', () => {
    const session = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 2)
    const snapshot = { ...toSnapshot(session, 'lesson')!, contentVersion: 'something-else' }
    expect(restoreSession(snapshot, pkg)).toBeNull()
  })

  it('refuses one naming a question that no longer exists', () => {
    const session = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 2)
    const snapshot = { ...toSnapshot(session, 'lesson')!, queue: ['q.gone.forever.1'] }
    expect(restoreSession(snapshot, pkg)).toBeNull()
  })

  it('refuses one naming a lesson that no longer exists', () => {
    const session = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 2)
    const snapshot = { ...toSnapshot(session, 'lesson')!, lessonId: 'mod.gone.l1' }
    expect(restoreSession(snapshot, pkg)).toBeNull()
  })

  it('drops a malformed snapshot when progress is read', () => {
    const parsed = parseProgress({
      ...emptyProgress(pkg),
      inProgress: { lesson: { kind: 'nonsense', queue: 'not an array' }, review: null },
    })
    expect(parsed.inProgress.lesson).toBeNull()
  })

  it('clamps a presentation position that outran a shortened lesson', () => {
    const session = answerSome(pastPresentation(startLesson(pkg, firstLesson())), 1)
    const snapshot = { ...toSnapshot(session, 'lesson')!, presented: 9999 }
    const restored = restoreSession(snapshot, pkg)!
    expect(restored.presented).toBe(restored.presenting.length)
    expect(isPresenting(restored)).toBe(false)
  })
})

describe('NFR-050: a forced kill keeps the review answers already given', () => {
  function learnedAndDue(): { progress: Progress; due: string } {
    let progress = emptyProgress(pkg)
    const lessonId = firstLesson()
    progress = finishLesson(progress, pkg, scheduler, lessonId, '2026-01-01')
    const due = Object.values(progress.items)[0]!.fsrs.due
    return { progress, due }
  }

  it('schedules each answer as it is given, not at the end', () => {
    const { progress, due } = learnedAndDue()
    const queue = buildQueue(progress, pkg, { on: due, sessionSize: 20 })
    expect(queue.length).toBeGreaterThan(2)

    let current = progress
    let session = startReview(
      pkg,
      queue.map((entry) => entry.questionId),
    )

    // Answer two, then stop as if the app were killed.
    for (let index = 0; index < 2; index++) {
      const questionId = currentQuestion(session)!
      session = answer(session, pkg, { kind: 'option', index: choice(pkg.bank[questionId]!).answer })
      const record = session.answers[session.answers.length - 1]!
      current = applyAnswer(current, scheduler, record, due)
      session = continueAfterFeedback(session)
    }

    // The two answered items have moved on; the rest have not.
    const answered = queue.slice(0, 2).map((entry) => entry.itemId)
    for (const itemId of answered) {
      expect(current.items[itemId]!.fsrs.due).not.toBe(progress.items[itemId]!.fsrs.due)
      expect(current.items[itemId]!.right).toBe(1)
    }
    for (const entry of queue.slice(2)) {
      expect(current.items[entry.itemId]!.fsrs.due).toBe(progress.items[entry.itemId]!.fsrs.due)
    }
  })

  it('does not schedule an item twice when the retry is answered', () => {
    const { progress, due } = learnedAndDue()
    const queue = buildQueue(progress, pkg, { on: due, sessionSize: 1 })
    const itemId = queue[0]!.itemId

    let current = progress
    let session = startReview(pkg, [queue[0]!.questionId])

    // Wrong, then right on the requeued retry.
    for (const correct of [false, true]) {
      const questionId = currentQuestion(session)
      if (questionId === null) break
      const { answer: right, optionCount } = choice(pkg.bank[questionId]!)
      const index = correct ? right : (right + 1) % optionCount
      session = answer(session, pkg, { kind: 'option', index })
      current = applyAnswer(current, scheduler, session.answers[session.answers.length - 1]!, due)
      session = continueAfterFeedback(session)
    }

    // One lapse recorded, not a lapse and a success.
    expect(current.items[itemId]!.wrong).toBe(1)
    expect(current.items[itemId]!.right).toBe(0)
    expect(current.items[itemId]!.fsrs.reps).toBe(progress.items[itemId]!.fsrs.reps + 1)
  })

  it('a lesson answer schedules nothing, because items are learned at the end', () => {
    // Architecture 6.4: lesson practice requeues until right, so its
    // correctness carries little signal and must not drive the schedule.
    const progress = emptyProgress(pkg)
    let session = pastPresentation(startLesson(pkg, firstLesson()))
    const question = pkg.bank[currentQuestion(session)!]!
    session = answer(session, pkg, { kind: 'option', index: choice(question).answer })
    const after = applyAnswer(progress, scheduler, session.answers[0]!, '2026-01-01')
    // The item is not learned yet, so there is nothing to schedule.
    expect(after).toEqual(progress)
    expect(Object.keys(after.items)).toHaveLength(0)
  })
})
