/**
 * Lesson generation (FR-010, FR-011) and the practice sequence (story 1.5).
 *
 * A lesson introduces 3 to 10 new items, except a final remainder lesson.
 * Modules may state explicit lesson sizes, which is how the owner's
 * "learn the word parts before the compound technique" rule is made visible in
 * the content: `lessons: [5, 4]` puts the parts in lesson 1 and the techniques
 * built from them in lesson 2.
 */

import type { Diagnostics } from './diagnostics.ts'
import type { BankResult } from './bank.ts'
import { VOCAB_TYPES } from './bank.ts'
import type { Item, Lesson, ModuleType } from './types.ts'

export const MIN_LESSON_ITEMS = 3
export const MAX_LESSON_ITEMS = 10

/** Preferred new items per lesson, before balancing. */
const TARGET_LESSON_ITEMS = 5

/**
 * Split `count` items into balanced lesson sizes within the 3 to 10 range.
 * Larger lessons come first, so a remainder lands at the end (FR-010 AC1).
 */
export function lessonSizes(count: number, target = TARGET_LESSON_ITEMS): number[] {
  if (count <= 0) return []
  if (count <= MAX_LESSON_ITEMS && count <= target) return [count]

  let lessons = Math.max(1, Math.round(count / target))
  while (Math.ceil(count / lessons) > MAX_LESSON_ITEMS) lessons++
  while (lessons > 1 && Math.floor(count / lessons) < MIN_LESSON_ITEMS) lessons--

  const base = Math.floor(count / lessons)
  const extra = count % lessons
  return Array.from({ length: lessons }, (_, index) => base + (index < extra ? 1 : 0))
}

interface BuildLessonsInput {
  moduleId: string
  belt: string
  type: ModuleType
  /** Item IDs in authored order. For a kata module, the kata's step IDs. */
  itemIds: string[]
  /** Explicit lesson sizes from the module file, when the author set them. */
  explicitSizes?: number[]
  items: Map<string, Item>
  bank: BankResult
}

export function buildLessons(input: BuildLessonsInput, diags: Diagnostics): Lesson[] {
  const { moduleId, belt, itemIds } = input
  const sizes = resolveSizes(input, diags)

  const lessons: Lesson[] = []
  let cursor = 0
  for (const [position, size] of sizes.entries()) {
    const slice = itemIds.slice(cursor, cursor + size)
    cursor += size
    const index = position + 1
    const id = `${moduleId}.l${index}`
    lessons.push({
      id,
      module: moduleId,
      belt,
      index,
      items: slice,
      questions: practiceSequence(slice, input, position === sizes.length - 1),
    })
  }
  return lessons
}

function resolveSizes(input: BuildLessonsInput, diags: Diagnostics): number[] {
  const total = input.itemIds.length
  const explicit = input.explicitSizes
  if (explicit === undefined || explicit.length === 0) return lessonSizes(total)

  const sum = explicit.reduce((running, size) => running + size, 0)
  if (sum !== total) {
    diags.error('lesson-sizes-sum', `lesson sizes sum to ${sum} but the module has ${total} items`, {
      id: input.moduleId,
      field: 'lessons',
    })
    return lessonSizes(total)
  }
  for (const [position, size] of explicit.entries()) {
    const isLast = position === explicit.length - 1
    if (size > MAX_LESSON_ITEMS || (size < MIN_LESSON_ITEMS && !(isLast && explicit.length > 1))) {
      diags.error(
        'lesson-size',
        `lesson ${position + 1} introduces ${size} items; a lesson takes ${MIN_LESSON_ITEMS} to ${MAX_LESSON_ITEMS} (only a final remainder may be smaller)`,
        { id: input.moduleId, field: 'lessons' },
      )
    }
  }
  return explicit
}

/**
 * The practice sequence for one lesson.
 *
 * Vocabulary: 2 questions per item, with the three types rotated across items
 * so any lesson of 2 or more items exercises all three (story 1.5 AC-6). The
 * sequence interleaves — one question per item, then a second round — rather
 * than grouping by item, so the student is not answering the same word twice
 * in a row.
 *
 * Dojo-kun: one cloze per line, then the ordering question.
 * Kata: 2 "what is move N" per step, then one window ordering.
 */
function practiceSequence(itemIds: string[], input: BuildLessonsInput, isLastLesson: boolean): string[] {
  const { bank, type } = input

  if (type === 'vocabulary') {
    const rounds: string[][] = [[], []]
    for (const [position, itemId] of itemIds.entries()) {
      const available = bank.byItem.get(itemId) ?? []
      for (const round of [0, 1]) {
        const wanted = VOCAB_TYPES[(position * 2 + round) % VOCAB_TYPES.length]
        const match =
          available.find((questionId) => questionId.includes(`.${wanted}.`)) ?? available[round] ?? available[0]
        if (match !== undefined) rounds[round]!.push(match)
      }
    }
    return [...rounds[0]!, ...rounds[1]!]
  }

  if (type === 'dojo-kun') {
    const cloze = itemIds
      .map((itemId) => (bank.byItem.get(itemId) ?? []).find((questionId) => questionId.includes('.cloze.')))
      .filter((questionId): questionId is string => questionId !== undefined)
    const ordering = bank.orderingBy.get('dojo-kun') ?? []
    // Only the lesson that completes the module asks for the full ordering.
    const tail = isLastLesson && ordering[0] !== undefined ? [ordering[0]] : []
    return [...cloze, ...tail]
  }

  // Kata: two move-n per step, interleaved, then one window that covers them.
  const rounds: string[][] = [[], []]
  for (const itemId of itemIds) {
    const available = (bank.byItem.get(itemId) ?? []).filter((questionId) => questionId.includes('.move-n.'))
    for (const round of [0, 1]) {
      const match = available[round]
      if (match !== undefined) rounds[round]!.push(match)
    }
  }
  const kataId = input.items.get(itemIds[0] ?? '')?.kind === 'kata-step'
    ? (input.items.get(itemIds[0]!) as { kata: string }).kata
    : undefined
  const windows = kataId !== undefined ? (input.bank.orderingBy.get(kataId) ?? []) : []
  const window = windows.find((questionId) => {
    const question = input.bank.bank[questionId]
    return question?.type === 'ordering' && question.answer.every((stepId) => itemIds.includes(stepId))
  })
  return [...rounds[0]!, ...rounds[1]!, ...(window !== undefined ? [window] : [])]
}
