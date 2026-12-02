/**
 * The review queue (FR-030 to FR-034).
 *
 * Review draws only questions that grade an item: an ordering question never
 * changes SRS state (architecture 5.6, finding 7), so a dojo-kun line is
 * reviewed through its cloze variants and a kata step through its
 * "what is move N" variants.
 *
 * Review crosses belts by default, because forgetting white belt vocabulary
 * after grading to orange is exactly what spaced repetition is for (FR-032).
 */

import { daysBetween, isDue, type DateOnly } from './dates.ts'
import { questionsForItem, type ContentPackage } from './content.ts'
import type { Progress } from './progress.ts'

export interface DueItem {
  itemId: string
  /** The question to ask, chosen by the review variant rule. */
  questionId: string
  /** How many days overdue; 0 when due today. */
  overdueBy: number
  belt: string
}

export interface QueueOptions {
  on: DateOnly
  /** Cap on the session, from settings (FR-034). */
  sessionSize: number
  /** Restrict to one belt; undefined means every learned belt (FR-032). */
  belt?: string
  /** Put the weakest items first instead of the most overdue (FR-033). */
  weakestFirst?: boolean
  /**
   * Include items that are not due yet, for a "practise anyway" session.
   * Answers still schedule normally.
   */
  includeNotDue?: boolean
}

/**
 * Build the review queue.
 *
 * Order: most overdue first, so the longest-forgotten item is seen first;
 * ties break on lower stability (weaker items first), then on item ID so the
 * order is total and reproducible.
 */
export function buildQueue(progress: Progress, pkg: ContentPackage, options: QueueOptions): DueItem[] {
  const candidates: Array<DueItem & { stability: number }> = []

  for (const [itemId, record] of Object.entries(progress.items)) {
    const item = pkg.items[itemId]
    if (item === undefined) continue
    if (options.belt !== undefined && item.belt !== options.belt) continue
    if (!options.includeNotDue && !isDue(record.fsrs.due, options.on)) continue

    const questions = questionsForItem(pkg, itemId)
    if (questions.length === 0) continue
    // The review variant rule (architecture 6.3): reviewCount mod variants.
    const reviewCount = record.fsrs.reps
    const question = questions[reviewCount % questions.length]!

    candidates.push({
      itemId,
      questionId: question.id,
      overdueBy: Math.max(0, daysBetween(record.fsrs.due, options.on)),
      belt: item.belt,
      stability: record.fsrs.s,
    })
  }

  candidates.sort((a, b) => {
    if (options.weakestFirst === true) {
      if (a.stability !== b.stability) return a.stability - b.stability
    }
    if (a.overdueBy !== b.overdueBy) return b.overdueBy - a.overdueBy
    if (a.stability !== b.stability) return a.stability - b.stability
    return a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0
  })

  return candidates.slice(0, Math.max(1, options.sessionSize)).map(({ stability: _stability, ...item }) => item)
}

/** How many items are due, ignoring the session cap (for the home badge). */
export function dueCount(progress: Progress, pkg: ContentPackage, on: DateOnly, belt?: string): number {
  let count = 0
  for (const [itemId, record] of Object.entries(progress.items)) {
    const item = pkg.items[itemId]
    if (item === undefined) continue
    if (belt !== undefined && item.belt !== belt) continue
    if (isDue(record.fsrs.due, on)) count++
  }
  return count
}

/** Learned items that are not due yet, so the UI can offer extra practice. */
export function learnedCount(progress: Progress, pkg: ContentPackage, belt?: string): number {
  let count = 0
  for (const itemId of Object.keys(progress.items)) {
    const item = pkg.items[itemId]
    if (item === undefined) continue
    if (belt !== undefined && item.belt !== belt) continue
    count++
  }
  return count
}

/** The next date anything comes due, so an empty queue can say when to return. */
export function nextDueDate(progress: Progress, pkg: ContentPackage, belt?: string): DateOnly | null {
  let soonest: DateOnly | null = null
  for (const [itemId, record] of Object.entries(progress.items)) {
    const item = pkg.items[itemId]
    if (item === undefined) continue
    if (belt !== undefined && item.belt !== belt) continue
    if (soonest === null || record.fsrs.due < soonest) soonest = record.fsrs.due
  }
  return soonest
}
