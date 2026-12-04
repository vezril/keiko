/**
 * The lesson and review session machine (FR-011 to FR-015, FR-030 to FR-034).
 *
 * Pure: every transition takes a session and returns a new one. No DOM, no
 * storage, no clock. That is what makes the whole study loop testable without
 * a browser, and what would let a native client reuse the same rules.
 *
 * Two kinds of session, deliberately sharing one machine because the student
 * experiences them the same way:
 *
 *  - A lesson presents its new items first, then practises them, requeueing a
 *    wrong question until it is answered right. Nothing is scheduled until the
 *    lesson finishes, at which point every item in it becomes learned.
 *  - A review asks one question per due item. Only the FIRST answer schedules
 *    (ADR-0005); a wrong item is asked once more at the end to end on a
 *    success, but that second answer does not move its state again.
 */

import { isOrdering, type ContentPackage, type Question } from './content.ts'
import type { SessionSnapshot } from './progress.ts'

export type SessionKind = 'lesson' | 'review'

/** What the student submitted: an option index, or an ordering of step IDs. */
export type Response = { kind: 'option'; index: number } | { kind: 'order'; steps: string[] }

export interface AnswerRecord {
  questionId: string
  /** The item this answer graded, or null for an ordering question. */
  gradedItem: string | null
  correct: boolean
  /** True when this was the student's first sight of the question. */
  first: boolean
}

export interface Session {
  kind: SessionKind
  /** For a lesson: the lesson ID. For a review: null. */
  lessonId: string | null
  contentVersion: string
  /** Items the lesson introduces, shown before any exercise (FR-011). */
  presenting: string[]
  /** Index into `presenting`; equal to its length once presentation is done. */
  presented: number
  /** Remaining question IDs, in order. */
  queue: string[]
  /** The answer to the question just submitted, awaiting "continue". */
  feedback: { questionId: string; correct: boolean; response: Response } | null
  answers: AnswerRecord[]
  /** Questions already seen once, so a requeue is not counted as a first try. */
  seen: string[]
  /** Questions requeued after a wrong answer, so each requeues at most once. */
  requeued: string[]
  done: boolean
}

export function startLesson(pkg: ContentPackage, lessonId: string): Session {
  const lesson = pkg.lessons[lessonId]
  if (lesson === undefined) throw new Error(`unknown lesson ${lessonId}`)
  return {
    kind: 'lesson',
    lessonId,
    contentVersion: pkg.contentVersion,
    presenting: [...lesson.items],
    presented: 0,
    queue: [...lesson.questions],
    feedback: null,
    answers: [],
    seen: [],
    requeued: [],
    done: lesson.questions.length === 0,
  }
}

export function startReview(pkg: ContentPackage, questionIds: string[]): Session {
  return {
    kind: 'review',
    lessonId: null,
    contentVersion: pkg.contentVersion,
    presenting: [],
    presented: 0,
    queue: [...questionIds],
    feedback: null,
    answers: [],
    seen: [],
    requeued: [],
    done: questionIds.length === 0,
  }
}

/** True while new items are still being introduced (FR-011). */
export function isPresenting(session: Session): boolean {
  return session.presented < session.presenting.length
}

export function currentItem(session: Session): string | null {
  return isPresenting(session) ? (session.presenting[session.presented] ?? null) : null
}

export function advancePresentation(session: Session): Session {
  if (!isPresenting(session)) return session
  return { ...session, presented: session.presented + 1 }
}

export function currentQuestion(session: Session): string | null {
  if (isPresenting(session) || session.feedback !== null) return null
  return session.queue[0] ?? null
}

/** Grade a response against a question. Ordering is all or nothing (FR-021). */
export function grade(question: Question, response: Response): boolean {
  if (isOrdering(question)) {
    if (response.kind !== 'order') return false
    if (response.steps.length !== question.answer.length) return false
    return question.answer.every((stepId, index) => response.steps[index] === stepId)
  }
  if (response.kind !== 'option') return false
  return response.index === question.answer
}

/**
 * Submit an answer. The session moves into a feedback state: the student must
 * see the correct answer before continuing (FR-014), so the queue does not
 * advance until `continueAfterFeedback`.
 */
export function answer(session: Session, pkg: ContentPackage, response: Response): Session {
  const questionId = currentQuestion(session)
  if (questionId === null) return session
  const question = pkg.bank[questionId]
  if (question === undefined) return session

  const correct = grade(question, response)
  const first = !session.seen.includes(questionId)

  return {
    ...session,
    feedback: { questionId, correct, response },
    seen: first ? [...session.seen, questionId] : session.seen,
    answers: [
      ...session.answers,
      { questionId, gradedItem: question.gradedItem, correct, first },
    ],
  }
}

/**
 * Leave the feedback state and move on.
 *
 * A wrong answer requeues the question once, at the end: in a lesson so the
 * student leaves having answered everything right, and in a review so the
 * session ends on a success. The requeued answer never schedules again.
 */
export function continueAfterFeedback(session: Session): Session {
  const feedback = session.feedback
  if (feedback === null) return session

  const rest = session.queue.slice(1)
  const shouldRequeue = !feedback.correct && !session.requeued.includes(feedback.questionId)
  const queue = shouldRequeue ? [...rest, feedback.questionId] : rest

  return {
    ...session,
    queue,
    requeued: shouldRequeue ? [...session.requeued, feedback.questionId] : session.requeued,
    feedback: null,
    done: queue.length === 0,
  }
}

export interface SessionScore {
  /** Questions answered for the first time. */
  asked: number
  /** First-try correct answers. */
  right: number
  percent: number
  /** Items answered wrong at least once, for the recap. */
  missed: string[]
}

/**
 * The recap score (FR-011). Counted on first answers only, so requeued
 * repeats cannot inflate it.
 */
export function score(session: Session): SessionScore {
  const firstAnswers = session.answers.filter((record) => record.first)
  const right = firstAnswers.filter((record) => record.correct).length
  const missed: string[] = []
  for (const record of firstAnswers) {
    if (record.correct) continue
    if (record.gradedItem !== null && !missed.includes(record.gradedItem)) missed.push(record.gradedItem)
  }
  return {
    asked: firstAnswers.length,
    right,
    percent: firstAnswers.length === 0 ? 0 : Math.round((right / firstAnswers.length) * 100),
    missed,
  }
}

/**
 * The answers a review should schedule: the first answer for each graded item
 * (ADR-0005). Ordering questions are excluded because they grade nothing.
 */
export function schedulableAnswers(session: Session): Array<{ itemId: string; correct: boolean }> {
  const result: Array<{ itemId: string; correct: boolean }> = []
  const taken = new Set<string>()
  for (const record of session.answers) {
    if (!record.first || record.gradedItem === null) continue
    if (taken.has(record.gradedItem)) continue
    taken.add(record.gradedItem)
    result.push({ itemId: record.gradedItem, correct: record.correct })
  }
  return result
}

/** Progress through the session, for a progress bar. */
export function sessionProgress(session: Session): { done: number; total: number } {
  const total = session.seen.length + session.queue.length
  return { done: session.seen.length, total: Math.max(total, 1) }
}

// ---------------------------------------------------------------------------
// Saving and restoring a session (FR-015, NFR-050)
// ---------------------------------------------------------------------------

/**
 * Capture a session so it can be resumed after the app closes.
 *
 * Returns null when there is nothing worth saving: a finished session, or one
 * with feedback still on screen. The feedback case matters. A snapshot taken
 * mid-feedback would describe an answer that had been counted but not yet
 * acted on, and restoring it would either lose the answer or ask the question
 * twice. Callers therefore save *between* questions, which is always a
 * consistent point.
 */
export function toSnapshot(session: Session, purpose: SessionSnapshot['kind']): SessionSnapshot | null {
  if (session.done || session.feedback !== null) return null
  return {
    kind: purpose,
    lessonId: session.lessonId,
    contentVersion: session.contentVersion,
    presented: session.presented,
    queue: [...session.queue],
    seen: [...session.seen],
    requeued: [...session.requeued],
    answers: session.answers.map((record) => ({
      questionId: record.questionId,
      gradedItem: record.gradedItem,
      correct: record.correct,
      first: record.first,
    })),
  }
}

/**
 * Rebuild a session from a snapshot, or null if it cannot be trusted.
 *
 * Refused when the snapshot came from a different content package, or when any
 * question or lesson it names has since gone. Question IDs are meaningful only
 * within one compiled package, so a mismatch is not something to repair
 * (architecture 6.4). Refusing costs the student their position in the session
 * and nothing else, because the answers were saved as they were given.
 */
export function restoreSession(snapshot: SessionSnapshot, pkg: ContentPackage): Session | null {
  if (snapshot.contentVersion !== pkg.contentVersion) return null
  if (snapshot.queue.length === 0) return null
  if (snapshot.queue.some((questionId) => pkg.bank[questionId] === undefined)) return null

  let presenting: string[] = []
  if (snapshot.kind === 'lesson') {
    const lesson = snapshot.lessonId === null ? undefined : pkg.lessons[snapshot.lessonId]
    if (lesson === undefined) return null
    presenting = [...lesson.items]
  }

  return {
    kind: snapshot.kind === 'lesson' ? 'lesson' : 'review',
    lessonId: snapshot.lessonId,
    contentVersion: snapshot.contentVersion,
    presenting,
    // Clamped, so a snapshot written before a lesson's item list changed
    // cannot skip past the end of the presentation.
    presented: Math.min(snapshot.presented, presenting.length),
    queue: [...snapshot.queue],
    feedback: null,
    answers: snapshot.answers.map((record) => ({
      questionId: record.questionId,
      gradedItem: record.gradedItem,
      correct: record.correct,
      first: record.first,
    })),
    seen: [...snapshot.seen],
    requeued: [...snapshot.requeued],
    done: false,
  }
}

/** How much of a saved session is left, for the resume prompt. */
export function snapshotRemaining(snapshot: SessionSnapshot): { done: number; total: number } {
  const done = snapshot.seen.length
  return { done, total: done + snapshot.queue.length }
}
