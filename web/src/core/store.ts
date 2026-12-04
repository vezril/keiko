/**
 * Applying session results to progress. Pure functions: progress in,
 * progress out, with the scheduler injected.
 */

import type { DateOnly } from './dates.ts'
import type { ContentPackage } from './content.ts'
import type { Grade, Scheduler } from './scheduler.ts'
import { initialState } from './scheduler.ts'
import type { ItemProgress, Progress } from './progress.ts'
import { beltComplete } from './progress.ts'
import type { Session } from './session.ts'
import { schedulableAnswers, score } from './session.ts'

/**
 * Finish a lesson (architecture 6.4).
 *
 * Every item in the lesson becomes learned now, with the initial SRS state,
 * regardless of how the student answered: lesson practice requeues until
 * right, so its correctness carries little signal. An item already learned is
 * left alone, so repeating a lesson never resets its schedule.
 *
 * A lesson abandoned part way learns nothing, which is why this is only
 * called once the session reports `done`.
 */
export function finishLesson(
  progress: Progress,
  pkg: ContentPackage,
  scheduler: Scheduler,
  lessonId: string,
  on: DateOnly,
): Progress {
  const lesson = pkg.lessons[lessonId]
  if (lesson === undefined) return progress

  const items: Record<string, ItemProgress> = { ...progress.items }
  for (const itemId of lesson.items) {
    if (items[itemId] !== undefined) continue
    items[itemId] = {
      fsrs: initialState(scheduler, on),
      right: 0,
      wrong: 0,
      learned: on,
    }
  }

  return {
    ...progress,
    items,
    inProgress: { ...progress.inProgress, lesson: null },
  }
}

/**
 * Apply ONE review answer, as it is given (FR-031, NFR-050).
 *
 * Scheduling per answer rather than per session is what makes a forced kill
 * safe: everything answered is already saved. The alternative, applying the
 * whole session at the end, loses the lot if the app goes away mid-session,
 * which is exactly the failure NFR-050 names.
 *
 * Only a first answer schedules. A requeued retry is ignored, so answering
 * right on the second attempt cannot undo the lapse (ADR-0005). A wrong
 * answer grades Again and a right one Good: there is no Hard or Easy because
 * a multiple-choice answer carries no confidence signal, and grading on
 * response time would penalise slower or assistive-technology users.
 */
export function applyAnswer(
  progress: Progress,
  scheduler: Scheduler,
  answer: { gradedItem: string | null; correct: boolean; first: boolean },
  on: DateOnly,
): Progress {
  if (!answer.first || answer.gradedItem === null) return progress
  const existing = progress.items[answer.gradedItem]
  if (existing === undefined) return progress

  const grade: Grade = answer.correct ? 'good' : 'again'
  return {
    ...progress,
    items: {
      ...progress.items,
      [answer.gradedItem]: {
        ...existing,
        fsrs: scheduler.schedule(existing.fsrs, grade, on),
        right: existing.right + (answer.correct ? 1 : 0),
        wrong: existing.wrong + (answer.correct ? 0 : 1),
      },
    },
  }
}

/**
 * Apply a finished review session (FR-031).
 *
 * Kept for the case where a whole session is applied at once. The app now
 * schedules per answer through `applyAnswer`, so this is idempotent only in
 * the sense that it would double-count: callers use one approach or the other,
 * never both.
 */
export function applyReview(
  progress: Progress,
  pkg: ContentPackage,
  scheduler: Scheduler,
  session: Session,
  on: DateOnly,
): Progress {
  const items: Record<string, ItemProgress> = { ...progress.items }

  for (const { itemId, correct } of schedulableAnswers(session)) {
    const existing = items[itemId]
    if (existing === undefined) continue
    const grade: Grade = correct ? 'good' : 'again'
    items[itemId] = {
      ...existing,
      fsrs: scheduler.schedule(existing.fsrs, grade, on),
      right: existing.right + (correct ? 1 : 0),
      wrong: existing.wrong + (correct ? 0 : 1),
    }
  }

  void pkg
  return {
    ...progress,
    items,
    inProgress: { ...progress.inProgress, review: null },
  }
}

/**
 * Record the first-try tallies from a lesson, so the home screen can show
 * weak items even before the first review. Does not touch scheduling.
 */
export function recordLessonAccuracy(progress: Progress, session: Session): Progress {
  const items: Record<string, ItemProgress> = { ...progress.items }
  for (const record of session.answers) {
    if (!record.first || record.gradedItem === null) continue
    const existing = items[record.gradedItem]
    if (existing === undefined) continue
    items[record.gradedItem] = {
      ...existing,
      right: existing.right + (record.correct ? 1 : 0),
      wrong: existing.wrong + (record.correct ? 0 : 1),
    }
  }
  void score
  return { ...progress, items }
}

/**
 * Graduation (FR-045 to FR-047).
 *
 * Release 1 graduates on a passed exam. The exam is content-disabled until the
 * kata arrive, so this is reachable only once `exam.enabled` is true; it is
 * here so that flipping that flag needs no new code.
 *
 * Graduation is never reversed, even if a content update adds new items and
 * makes the belt incomplete again.
 */
export function graduate(progress: Progress, pkg: ContentPackage, beltId: string, on: DateOnly): Progress {
  const belt = pkg.belts[beltId]
  if (belt === undefined) return progress
  const next = Object.values(pkg.belts)
    .sort((a, b) => a.order - b.order)
    .find((candidate) => candidate.order > belt.order)

  return {
    ...progress,
    graduated: { ...progress.graduated, [beltId]: progress.graduated[beltId] ?? on },
    currentBelt: next?.id ?? progress.currentBelt,
  }
}

/** Whether the belt's exam may be sat: every module complete and exam enabled. */
export function examEligible(progress: Progress, pkg: ContentPackage, beltId: string): boolean {
  const belt = pkg.belts[beltId]
  if (belt === undefined || belt.exam?.enabled !== true) return false
  return beltComplete(progress, pkg, beltId)
}

/** Reset everything (FR-063). The caller is responsible for confirming first. */
export function resetProgress(pkg: ContentPackage): Progress {
  return {
    format: 'keiko-progress',
    schemaVersion: 1,
    contentVersion: pkg.contentVersion,
    currentBelt: Object.values(pkg.belts).sort((a, b) => a.order - b.order)[0]?.id ?? 'belt.white',
    graduated: {},
    items: {},
    exam: {},
    inProgress: { lesson: null, review: null },
    settings: { streak: false, sessionSize: 20 },
  }
}
