/**
 * The exercise bank (story 1.5, architecture 5.6).
 *
 * Every question both apps will ever ask is precomputed here, including option
 * order and ordering shuffles. That is the point: it takes the most
 * parity-sensitive logic out of the duplicated per-platform code, and makes
 * every question reproducible from the content alone (ADR-0001, ADR-0004).
 *
 * Nothing in this file may use Math.random.
 */

import { fnv1a, hashOrder, placeAnswer, shuffleNonIdentity } from './hash.ts'
import type { Diagnostics } from './diagnostics.ts'
import type { DojoKunItem, Item, KataStepItem, Question, QuestionType, VocabItem } from './types.ts'

/** The three vocabulary types, in the order used to rotate across a lesson. */
export const VOCAB_TYPES = ['kanji-to-meaning', 'romaji-to-meaning', 'meaning-to-romaji'] as const

/** Variants per vocabulary type (architecture 5.6: "at least 2 of each of 3 types"). */
const VOCAB_VARIANTS = 2

/** Distinct shuffles of the 7-line dojo-kun ordering question. */
const DOJO_KUN_ORDERING_SHUFFLES = 4

/** Kata ordering window lengths (architecture 5.6: windows of 3 to 8 steps). */
const KATA_WINDOW_LENGTHS = [3, 4, 5, 6, 7, 8]

/** "What is move N" variants per kata step. */
const MOVE_N_VARIANTS = 2

export interface BankResult {
  bank: Record<string, Question>
  /** Question IDs grouped by the item they grade, in a stable order. */
  byItem: Map<string, string[]>
  /** Ordering question IDs by scope and owner (kata ID, or "dojo-kun"). */
  orderingBy: Map<string, string[]>
}

interface BuildBankInput {
  items: Map<string, Item>
  kata: Map<string, { steps: string[] }>
  /** Options per question, from the belt's exam section, default 4. */
  optionCount: number
}

/**
 * Strip punctuation from a romaji token and lower-case it. Used by the cloze
 * rule for both candidate selection and distractor comparison, so a trailing
 * comma never makes two identical words look different.
 */
export function normaliseToken(token: string): string {
  return token.replace(/[^\p{L}\p{N}'-]/gu, '').toLowerCase()
}

/**
 * Candidate token indexes for a cloze blank (architecture 5.6).
 * Tokens of at least 3 letters; if a line has none, every token is a candidate.
 */
export function clozeCandidates(romaji: string): number[] {
  const tokens = romaji.split(' ').map(normaliseToken)
  const long = tokens.map((token, index) => ({ token, index })).filter((entry) => entry.token.length >= 3)
  const pool = long.length > 0 ? long : tokens.map((token, index) => ({ token, index })).filter((e) => e.token !== '')
  return pool.map((entry) => entry.index)
}

/**
 * Which token indexes the two cloze variants blank.
 * Variant 1 takes the longest candidate, variant 2 the second longest
 * *distinct* candidate, each breaking ties on first occurrence.
 */
export function clozeBlanks(romaji: string, override?: number[]): number[] {
  const tokens = romaji.split(' ').map(normaliseToken)
  if (override !== undefined && override.length > 0) return override
  const candidates = clozeCandidates(romaji)
  const ranked = [...candidates].sort((a, b) => {
    const lengthDiff = (tokens[b]?.length ?? 0) - (tokens[a]?.length ?? 0)
    return lengthDiff !== 0 ? lengthDiff : a - b
  })
  const blanks: number[] = []
  const takenWords = new Set<string>()
  for (const index of ranked) {
    const word = tokens[index] ?? ''
    if (takenWords.has(word)) continue
    takenWords.add(word)
    blanks.push(index)
    if (blanks.length === 2) break
  }
  return blanks
}

export function buildBank(input: BuildBankInput, diags: Diagnostics): BankResult {
  const bank: Record<string, Question> = {}
  const byItem = new Map<string, string[]>()
  const orderingBy = new Map<string, string[]>()
  const distractorCount = Math.max(1, input.optionCount - 1)

  const add = (question: Question): void => {
    bank[question.id] = question
    if (question.gradedItem !== null) {
      const list = byItem.get(question.gradedItem) ?? []
      list.push(question.id)
      byItem.set(question.gradedItem, list)
    }
  }

  const vocab = [...input.items.values()].filter((item): item is VocabItem => item.kind === 'vocab')
  const dojoKun = [...input.items.values()]
    .filter((item): item is DojoKunItem => item.kind === 'dojo-kun')
    .sort((a, b) => a.line - b.line)
  const kataSteps = [...input.items.values()].filter((item): item is KataStepItem => item.kind === 'kata-step')

  // --- vocabulary ----------------------------------------------------------
  for (const item of vocab) {
    for (const type of VOCAB_TYPES) {
      for (let variant = 1; variant <= VOCAB_VARIANTS; variant++) {
        const id = `q.${item.id}.${type}.${variant}`
        const distractors = pickVocabDistractors(item, vocab, type, variant, distractorCount, diags)
        if (distractors.length < distractorCount) continue
        const placed = placeAnswer(id, item.id, distractors)
        add({
          id,
          type,
          item: item.id,
          gradedItem: item.id,
          optionKind: 'item',
          options: placed.options,
          answer: placed.answer,
          promptField: type === 'kanji-to-meaning' ? 'kanji' : type === 'romaji-to-meaning' ? 'romaji' : 'meaning',
        })
      }
    }
  }

  // --- dojo-kun cloze ------------------------------------------------------
  for (const item of dojoKun) {
    const tokens = item.romaji.split(' ')
    const blanks = clozeBlanks(item.romaji, item.cloze)
    if (blanks.length === 0) {
      diags.error('cloze-no-candidate', 'no cloze candidate token could be found in the romaji', {
        id: item.id,
        field: 'romaji',
      })
      continue
    }
    for (const [position, blank] of blanks.entries()) {
      const variant = position + 1
      const id = `q.${item.id}.cloze.${variant}`
      const answer = normaliseToken(tokens[blank] ?? '')
      const distractors = pickClozeDistractors(item, dojoKun, answer, variant, distractorCount, diags)
      if (distractors.length < distractorCount) continue
      const placed = placeAnswer(id, answer, distractors)
      add({
        id,
        type: 'cloze',
        item: item.id,
        gradedItem: item.id,
        blank,
        optionKind: 'text',
        options: placed.options,
        answer: placed.answer,
      })
    }
  }

  // --- dojo-kun ordering ---------------------------------------------------
  if (dojoKun.length >= 2) {
    const answer = dojoKun.map((item) => item.id)
    const ids: string[] = []
    for (let variant = 1; variant <= DOJO_KUN_ORDERING_SHUFFLES; variant++) {
      const id = `q.dojo-kun.ordering.${variant}`
      const steps = distinctShuffle(answer, `${id}`, variant)
      ids.push(id)
      add({ id, type: 'ordering', scope: 'dojo-kun', gradedItem: null, steps, answer })
    }
    orderingBy.set('dojo-kun', ids)
  }

  // --- kata ----------------------------------------------------------------
  for (const [kataId, { steps: stepIds }] of input.kata) {
    const steps = stepIds
      .map((id) => input.items.get(id))
      .filter((item): item is KataStepItem => item?.kind === 'kata-step')
      .sort((a, b) => a.index - b.index)
    if (steps.length === 0) continue

    // "What is move N?" — options are step item references.
    for (const step of steps) {
      for (let variant = 1; variant <= MOVE_N_VARIANTS; variant++) {
        const id = `q.${step.id}.move-n.${variant}`
        const others = steps.filter((other) => other.id !== step.id).map((other) => other.id)
        const distractors = hashOrder(others, (candidate) => `${step.id}:move-n:${variant}:${candidate}`).slice(
          0,
          distractorCount,
        )
        if (distractors.length < distractorCount) {
          diags.warn('few-distractors', `kata ${kataId} is too short to build ${input.optionCount} options`, {
            id: step.id,
          })
          continue
        }
        const placed = placeAnswer(id, step.id, distractors)
        add({
          id,
          type: 'move-n',
          item: step.id,
          gradedItem: step.id,
          moveIndex: step.index,
          optionKind: 'item',
          options: placed.options,
          answer: placed.answer,
        })
      }
    }

    // Ordering: the whole kata, then one window per length and start.
    const orderingIds: string[] = []
    const all = steps.map((step) => step.id)
    if (all.length >= 2) {
      const id = `q.${kataId}.ordering.full`
      orderingIds.push(id)
      add({
        id,
        type: 'ordering',
        scope: 'kata',
        gradedItem: null,
        steps: distinctShuffle(all, id, 1),
        answer: all,
        windowStart: steps[0]!.index,
      })
    }
    for (const length of KATA_WINDOW_LENGTHS) {
      if (length > all.length) continue
      for (let start = 0; start + length <= all.length; start++) {
        const window = all.slice(start, start + length)
        const id = `q.${kataId}.window.${String(start).padStart(2, '0')}.${length}`
        orderingIds.push(id)
        add({
          id,
          type: 'ordering',
          scope: 'kata',
          gradedItem: null,
          steps: distinctShuffle(window, id, 1),
          answer: window,
          windowStart: steps[start]!.index,
        })
      }
    }
    orderingBy.set(kataId, orderingIds)
  }

  // Stable order for the per-item question lists, so review variant selection
  // (reviewCount mod variants) is reproducible.
  for (const [itemId, list] of byItem) {
    byItem.set(itemId, [...list].sort())
  }

  void kataSteps
  return { bank, byItem, orderingBy }
}

/**
 * A deterministic non-identity shuffle, retried with a salted seed so that the
 * four dojo-kun shuffles differ from each other as well as from the identity.
 */
function distinctShuffle(values: readonly string[], seed: string, variant: number): string[] {
  return shuffleNonIdentity(values, `${seed}:v${variant}`)
}

/**
 * Vocabulary distractors: same category first, because a distractor from
 * another category (a number against a stance) is not a real test. Falls back
 * to any other entry, then to an author-supplied list.
 */
function pickVocabDistractors(
  item: VocabItem,
  all: readonly VocabItem[],
  type: QuestionType,
  variant: number,
  count: number,
  diags: Diagnostics,
): string[] {
  const key = (candidate: string) => `${item.id}:${type}:${variant}:${candidate}`
  const explicit = item.distractors ?? []
  if (explicit.length >= count) {
    return hashOrder(explicit, key).slice(0, count)
  }
  const sameCategory = all
    .filter((other) => other.id !== item.id && other.category === item.category)
    .map((other) => other.id)
  const otherCategory = all
    .filter((other) => other.id !== item.id && other.category !== item.category)
    .map((other) => other.id)

  const chosen = [
    ...explicit,
    ...hashOrder(sameCategory, key),
    ...hashOrder(otherCategory, key),
  ]
  const unique = [...new Set(chosen)].slice(0, count)
  if (unique.length < count) {
    diags.error(
      'few-distractors',
      `only ${unique.length} distractor(s) available but ${count} are needed; add more entries or a distractors list`,
      { id: item.id },
    )
  }
  return unique
}

/**
 * Cloze distractors are literal romaji tokens from the other lines
 * (architecture 5.6), never item references.
 */
function pickClozeDistractors(
  item: DojoKunItem,
  all: readonly DojoKunItem[],
  answer: string,
  variant: number,
  count: number,
  diags: Diagnostics,
): string[] {
  const key = (candidate: string) => `${item.id}:cloze:${variant}:${candidate}`
  const explicit = (item.distractors ?? []).map(normaliseToken)
  const fromOtherLines = all
    .filter((other) => other.id !== item.id)
    .flatMap((other) => other.romaji.split(' ').map(normaliseToken))
    .filter((token) => token !== '' && token !== answer)

  const candidates = [...new Set([...explicit, ...fromOtherLines])].filter((token) => token !== answer)
  const chosen = hashOrder(candidates, key).slice(0, count)
  if (chosen.length < count) {
    diags.error(
      'few-distractors',
      `cloze needs ${count} distinct distractor tokens but only ${chosen.length} exist; add a distractors list`,
      { id: item.id, field: 'distractors' },
    )
  }
  return chosen
}

/** The review variant rule (architecture 6.3): reviewCount mod variants. */
export function reviewQuestionFor(questionIds: readonly string[], reviewCount: number): string | undefined {
  if (questionIds.length === 0) return undefined
  return questionIds[reviewCount % questionIds.length]
}

export { fnv1a }
