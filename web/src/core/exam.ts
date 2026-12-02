/**
 * The belt exam: selection, scoring, the missed-item review pass and
 * graduation (FR-040 to FR-047, ADR-0008, architecture 8).
 *
 * Option C, the mixed sectioned exam: a student passes only by reaching the
 * overall pass mark **and** every section's minimum, so a strong vocabulary
 * cannot carry a student who does not know the kata.
 *
 * Everything here is pure, and every value that shapes the exam comes from
 * content (FR-041), so changing the section mix or the pass mark is a content
 * edit, not a code change.
 */

import { hashOrder } from './hash.ts'
import { isOrdering, type ContentPackage, type Question } from './content.ts'
import type { DateOnly } from './dates.ts'
import { beltComplete, type ExamProgress, type Progress } from './progress.ts'

/** Correct answers needed for a percentage of a question count. */
export function requiredCorrect(questions: number, percent: number): number {
  // Rounded first, so 0.7 * 10 = 6.999999999999999 does not lose a question.
  return Math.ceil(Number(((questions * percent) / 100).toFixed(9)))
}

export interface ExamSectionPlan {
  id: string
  /** Question IDs in the order they will be asked. */
  questions: string[]
  /** Correct answers needed to meet this section's minimum. */
  minimum: number
}

export interface ExamPlan {
  belt: string
  /** The attempt number this plan was drawn for; retakes differ by it. */
  attempt: number
  contentVersion: string
  sections: ExamSectionPlan[]
  /** Correct answers needed overall. */
  requiredOverall: number
  totalQuestions: number
  passPct: number
}

/**
 * Draw an exam for `attempt` (FR-043, architecture 5.6).
 *
 * Within a section, types are processed in the order content lists them, and
 * each type's eligible pool is ordered by the attempt hash. Two constraints
 * then filter the draw:
 *
 *  - **At most one question per item per section**, counted across all of the
 *    section's item-based types rather than per type. So the twenty
 *    vocabulary questions cover twenty different words even though they mix
 *    three question types, and seven cloze questions come from seven lines.
 *  - **Ordering windows must be distinct and must not share a start step**,
 *    so a kata section cannot draw four near-identical windows.
 *
 * The attempt number is in the hash, so a retake draws a different set
 * without the app storing anything about previous attempts.
 */
export function selectExam(pkg: ContentPackage, beltId: string, attempt: number): ExamPlan | null {
  const belt = pkg.belts[beltId]
  const pools = pkg.exam[beltId]
  if (belt === undefined || pools === undefined || belt.exam?.enabled !== true) return null

  const sections: ExamSectionPlan[] = []
  let totalQuestions = 0

  for (const section of pools.sections) {
    const chosen: string[] = []
    const usedItems = new Set<string>()
    const usedStarts = new Set<number>()

    for (const [type, count] of Object.entries(section.types)) {
      if (count <= 0) continue
      const pool = section.pools[type] ?? []
      const ordered = hashOrder(pool, (questionId) => `exam:${beltId}:${attempt}:${questionId}`)

      let taken = 0
      for (const questionId of ordered) {
        if (taken >= count) break
        const question = pkg.bank[questionId]
        if (question === undefined) continue

        if (isOrdering(question)) {
          const start = question.windowStart ?? -1
          if (usedStarts.has(start)) continue
          usedStarts.add(start)
        } else {
          if (usedItems.has(question.item)) continue
          usedItems.add(question.item)
        }
        chosen.push(questionId)
        taken++
      }
    }

    sections.push({
      id: section.id,
      questions: chosen,
      minimum: requiredCorrect(section.questions, section.minPct),
    })
    totalQuestions += chosen.length
  }

  return {
    belt: beltId,
    attempt,
    contentVersion: pkg.contentVersion,
    sections,
    requiredOverall: requiredCorrect(totalQuestions, belt.exam.passPct),
    totalQuestions,
    passPct: belt.exam.passPct,
  }
}

/** Every question of the plan, in the order they are asked. */
export function examQuestions(plan: ExamPlan): string[] {
  return plan.sections.flatMap((section) => section.questions)
}

export interface SectionResult {
  id: string
  correct: number
  asked: number
  minimum: number
  passed: boolean
}

export interface ExamResult {
  belt: string
  attempt: number
  correct: number
  asked: number
  percent: number
  sections: SectionResult[]
  /** True only when the overall mark AND every section minimum are met. */
  passed: boolean
  /** Why it failed, for an honest result screen. */
  failedOverall: boolean
  failedSections: string[]
  /** Items to review before a retake; empty on a pass. */
  needsMissedReview: string[]
}

/**
 * Score an attempt (FR-041).
 *
 * `answers` maps a question ID to whether it was answered correctly. An
 * ordering question is all or nothing and counts as one question (FR-021).
 * A question with no entry counts as wrong, so an abandoned exam cannot pass.
 */
export function scoreExam(
  pkg: ContentPackage,
  plan: ExamPlan,
  answers: ReadonlyMap<string, boolean>,
  options: { requireMissedReview?: boolean } = {},
): ExamResult {
  const sections: SectionResult[] = []
  let correct = 0
  let asked = 0

  for (const section of plan.sections) {
    let sectionCorrect = 0
    for (const questionId of section.questions) {
      if (answers.get(questionId) === true) sectionCorrect++
    }
    correct += sectionCorrect
    asked += section.questions.length
    sections.push({
      id: section.id,
      correct: sectionCorrect,
      asked: section.questions.length,
      minimum: section.minimum,
      passed: sectionCorrect >= section.minimum,
    })
  }

  const failedSections = sections.filter((section) => !section.passed).map((section) => section.id)
  const failedOverall = correct < plan.requiredOverall
  const passed = !failedOverall && failedSections.length === 0

  const requireMissedReview = options.requireMissedReview ?? pkg.belts[plan.belt]?.exam?.retake?.requireMissedReview ?? true

  return {
    belt: plan.belt,
    attempt: plan.attempt,
    correct,
    asked,
    percent: asked === 0 ? 0 : Math.round((correct / asked) * 100),
    sections,
    passed,
    failedOverall,
    failedSections,
    needsMissedReview: passed || !requireMissedReview ? [] : deriveMissedReview(pkg, plan, answers),
  }
}

/**
 * Derive `needsMissedReview` (architecture 8.1).
 *
 * A missed item-based question contributes its graded item. A missed ordering
 * question contributes *every* item it covers, since it has no graded item of
 * its own and getting the order wrong does not say which step was misplaced.
 *
 * The list follows the attempt's question order, is deduplicated, and replaces
 * any earlier list, so it always describes the last failed attempt only.
 */
export function deriveMissedReview(
  pkg: ContentPackage,
  plan: ExamPlan,
  answers: ReadonlyMap<string, boolean>,
): string[] {
  const missed: string[] = []
  const seen = new Set<string>()

  const add = (itemId: string): void => {
    if (seen.has(itemId)) return
    // Only items the package still has: a question could outlive its item
    // across a content change.
    if (pkg.items[itemId] === undefined) return
    seen.add(itemId)
    missed.push(itemId)
  }

  for (const questionId of examQuestions(plan)) {
    if (answers.get(questionId) === true) continue
    const question = pkg.bank[questionId]
    if (question === undefined) continue
    if (isOrdering(question)) {
      for (const stepId of question.answer) add(stepId)
    } else {
      add(question.gradedItem)
    }
  }

  return missed
}

// ---------------------------------------------------------------------------
// Eligibility and gating
// ---------------------------------------------------------------------------

export type ExamAvailability =
  | { state: 'not-enabled' }
  | { state: 'incomplete'; incompleteModules: string[] }
  | { state: 'ready'; attempt: number }
  | { state: 'needs-review'; items: string[] }
  | { state: 'passed'; on: DateOnly | null }

/**
 * What the exam screen should offer (FR-040, FR-043).
 *
 * Ordered by what blocks what: content first, then completion, then a pending
 * review pass, which gates a retake.
 */
export function examAvailability(progress: Progress, pkg: ContentPackage, beltId: string): ExamAvailability {
  const belt = pkg.belts[beltId]
  if (belt === undefined || belt.exam?.enabled !== true) return { state: 'not-enabled' }

  const record = progress.exam[beltId]
  if (record?.passed === true) return { state: 'passed', on: progress.graduated[beltId] ?? null }

  if (!beltComplete(progress, pkg, beltId)) {
    const incomplete = belt.modules.filter((moduleId) => {
      const module = pkg.modules[moduleId]
      if (module === undefined || module.items.length === 0) return true
      return !module.items.every((itemId) => progress.items[itemId] !== undefined)
    })
    return { state: 'incomplete', incompleteModules: incomplete }
  }

  const pending = record?.needsMissedReview ?? []
  if (pending.length > 0) return { state: 'needs-review', items: pending }

  return { state: 'ready', attempt: (record?.attempts ?? 0) + 1 }
}

/** Record a scored attempt. Does not graduate; the caller does that. */
export function recordAttempt(progress: Progress, result: ExamResult): Progress {
  const existing: ExamProgress = progress.exam[result.belt] ?? {
    attempts: 0,
    best: null,
    needsMissedReview: [],
    passed: null,
  }
  return {
    ...progress,
    exam: {
      ...progress.exam,
      [result.belt]: {
        attempts: existing.attempts + 1,
        best: existing.best === null ? result.percent : Math.max(existing.best, result.percent),
        // Replaces any earlier list (architecture 8.1).
        needsMissedReview: result.needsMissedReview,
        passed: result.passed ? true : (existing.passed ?? false),
      },
    },
  }
}

/**
 * Take one item off the review pass, as soon as its first answer is saved
 * (architecture 8.1), so a forced kill resumes with the remainder.
 */
export function clearMissedItem(progress: Progress, beltId: string, itemId: string): Progress {
  const record = progress.exam[beltId]
  if (record === undefined) return progress
  return {
    ...progress,
    exam: {
      ...progress.exam,
      [beltId]: {
        ...record,
        needsMissedReview: record.needsMissedReview.filter((pending) => pending !== itemId),
      },
    },
  }
}

/**
 * The questions for the missed-item review pass: one graded question per
 * listed item, by the normal review-variant rule (architecture 6.3).
 */
export function missedReviewQuestions(progress: Progress, pkg: ContentPackage, beltId: string): string[] {
  const items = progress.exam[beltId]?.needsMissedReview ?? []
  const questions: string[] = []
  for (const itemId of items) {
    const forItem = Object.values(pkg.bank)
      .filter((question: Question) => question.gradedItem === itemId)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    if (forItem.length === 0) continue
    const reviewCount = progress.items[itemId]?.fsrs.reps ?? 0
    questions.push(forItem[reviewCount % forItem.length]!.id)
  }
  return questions
}
