/**
 * Compile the authored tree into `build/keiko-content.json` (architecture 5.3).
 *
 * One implementation, run once at build time; both apps only ever read the
 * compiled JSON. The exam pools are precomputed here, but the per-attempt
 * selection happens at runtime from the attempt number (architecture 5.6), so
 * retakes differ without the build knowing anything about a student.
 */

import { buildBank, type BankResult } from './bank.ts'
import { buildLessons } from './lessons.ts'
import { canonicalJson, contentVersionOf } from './hash.ts'
import { formatGuessResult, guessPassProbability, GUESS_PASS_LIMIT } from './guess.ts'
import type { Diagnostics } from './diagnostics.ts'
import type { RawContent } from './load.ts'
import type {
  ExamPools,
  ExamSection,
  Item,
  Lesson,
  Package,
  PackageBelt,
  PackageKata,
  PackageModule,
  Question,
  SrsSettings,
} from './types.ts'

const DEFAULT_MIN_STEPS = 5
const DEFAULT_OPTIONS = 4

export function compile(raw: RawContent, diags: Diagnostics): Package | null {
  if (raw.srs === null) return null

  const items = new Map<string, Item>()
  const modules: Record<string, PackageModule> = {}
  const belts: Record<string, PackageBelt> = {}
  const kata: Record<string, PackageKata> = {}

  // --- items, modules, belts ------------------------------------------------
  for (const beltId of raw.beltOrder.map((belt) => belt.id)) {
    const beltEntry = raw.belts.get(beltId)
    if (beltEntry === undefined) continue
    const belt = beltEntry.belt

    const moduleIds: string[] = []
    for (const moduleId of belt.modules ?? []) {
      const moduleEntry = raw.modules.get(moduleId)
      if (moduleEntry === undefined) continue
      const authored = moduleEntry.module
      moduleIds.push(moduleId)

      let itemIds: string[] = []
      let kataId: string | undefined

      if (authored.type === 'kata') {
        kataId = authored.items[0]
        const kataEntry = kataId !== undefined ? raw.kata.get(kataId) : undefined
        if (kataEntry !== undefined && kataId !== undefined) {
          const steps = [...kataEntry.kata.steps].sort((a, b) => a.index - b.index)
          itemIds = steps.map((step) => step.id)
          for (const step of steps) {
            items.set(step.id, {
              ...step,
              kind: 'kata-step',
              kata: kataId,
              module: moduleId,
              belt: beltId,
              verification: step.verification ?? 'unverified',
            })
          }
          kata[kataId] = {
            id: kataId,
            name: kataEntry.kata.name,
            module: moduleId,
            belt: beltId,
            steps: itemIds,
          }
        }
      } else {
        itemIds = [...authored.items]
        for (const itemId of itemIds) {
          const vocab = raw.vocab.get(itemId)
          if (vocab !== undefined) {
            items.set(itemId, {
              ...vocab.entry,
              kind: 'vocab',
              module: moduleId,
              belt: beltId,
              verification: vocab.entry.verification ?? 'unverified',
            })
            continue
          }
          const line = raw.dojoKun.get(itemId)
          if (line !== undefined) {
            items.set(itemId, {
              ...line.entry,
              kind: 'dojo-kun',
              module: moduleId,
              belt: beltId,
              verification: line.entry.verification ?? 'unverified',
            })
          }
        }
      }

      modules[moduleId] = {
        id: moduleId,
        belt: beltId,
        type: authored.type,
        position: authored.position,
        title: authored.title,
        items: itemIds,
        lessons: [],
        ...(kataId !== undefined ? { kata: kataId } : {}),
      }
    }

    belts[beltId] = {
      id: beltId,
      name: belt.name,
      order: belt.order,
      modules: moduleIds,
      requirements: belt.requirements ?? [],
      exam: belt.exam,
    }
  }

  // --- bank -----------------------------------------------------------------
  const optionCount = resolveOptionCount(belts)
  const bank = buildBank(
    {
      items,
      kata: new Map(Object.entries(kata).map(([id, entry]) => [id, { steps: entry.steps }])),
      optionCount,
    },
    diags,
  )

  // --- lessons --------------------------------------------------------------
  const lessons: Record<string, Lesson> = {}
  for (const moduleEntry of Object.values(modules)) {
    const authored = raw.modules.get(moduleEntry.id)?.module
    const built = buildLessons(
      {
        moduleId: moduleEntry.id,
        belt: moduleEntry.belt,
        type: moduleEntry.type,
        itemIds: moduleEntry.items,
        ...(authored?.lessons !== undefined ? { explicitSizes: authored.lessons } : {}),
        items,
        bank,
      },
      diags,
    )
    moduleEntry.lessons = built.map((lesson) => lesson.id)
    for (const lesson of built) {
      lessons[lesson.id] = lesson
      if (lesson.questions.length === 0) {
        diags.error('lesson-no-questions', 'lesson has no practice questions', { id: lesson.id })
      }
    }
  }

  // --- exam pools -----------------------------------------------------------
  const exam: Record<string, ExamPools> = {}
  for (const belt of Object.values(belts)) {
    exam[belt.id] = buildExamPools(belt, modules, items, bank, diags)
  }

  const retired: Record<string, { replacedBy?: string }> = {}
  for (const [id, record] of Object.entries(raw.ledger?.retired ?? {})) {
    retired[id] = record?.replacedBy !== undefined ? { replacedBy: record.replacedBy } : {}
  }

  const body = {
    format: 'keiko-content' as const,
    schemaVersion: 1 as const,
    srs: normaliseSrs(raw.srs),
    belts,
    modules,
    items: Object.fromEntries([...items.entries()]),
    kata,
    lessons,
    bank: bank.bank,
    exam,
    retired,
  }

  return {
    ...body,
    contentVersion: contentVersionOf(canonicalJson(body)),
  }
}

function normaliseSrs(srs: SrsSettings): SrsSettings {
  return {
    algorithm: srs.algorithm,
    requestRetention: srs.requestRetention,
    maximumInterval: srs.maximumInterval,
    enableFuzz: srs.enableFuzz,
    enableShortTerm: srs.enableShortTerm,
    learningSteps: srs.learningSteps ?? [],
    relearningSteps: srs.relearningSteps ?? [],
    weights: srs.weights,
  }
}

/**
 * Questions carry their options precomputed, so the bank needs one option
 * count. Take it from the exam sections; they must agree, since an exam
 * question is drawn from the same bank a lesson uses.
 */
function resolveOptionCount(belts: Record<string, PackageBelt>): number {
  const counts = new Set<number>()
  for (const belt of Object.values(belts)) {
    for (const section of belt.exam?.sections ?? []) {
      if (Number.isInteger(section.options)) counts.add(section.options)
    }
  }
  if (counts.size === 0) return DEFAULT_OPTIONS
  return Math.max(...counts)
}

/**
 * Per-section eligible pools (architecture 5.6).
 *
 * The `minSteps` exclusion happens here: ordering questions with fewer steps
 * stay in the bank for lessons but never enter an exam pool.
 */
function buildExamPools(
  belt: PackageBelt,
  modules: Record<string, PackageModule>,
  items: Map<string, Item>,
  bank: BankResult,
  diags: Diagnostics,
): ExamPools {
  const sections: ExamPools['sections'] = []
  const beltModules = belt.modules.map((id) => modules[id]).filter((entry) => entry !== undefined)

  for (const section of belt.exam?.sections ?? []) {
    const minSteps = section.minSteps ?? DEFAULT_MIN_STEPS
    const types = resolveTypes(section)
    const sourceItemIds = new Set(
      beltModules
        .filter((entry) => matchesSource(entry!.type, section.source))
        .flatMap((entry) => entry!.items),
    )

    const pools: Record<string, string[]> = {}
    for (const type of Object.keys(types)) {
      pools[type] = eligible(type, section, sourceItemIds, minSteps, bank, belt, modules)
    }

    if (belt.exam?.enabled === true) {
      checkPools(belt, section, types, pools, sourceItemIds, items, diags)
    }

    sections.push({
      id: section.id,
      source: section.source,
      questions: section.questions,
      options: section.options,
      minPct: section.minPct,
      minSteps,
      types,
      pools,
    })
  }

  const pools: ExamPools = { belt: belt.id, sections }

  // The guess-pass gate (FR-045). Only for an enabled exam: a disabled one
  // has empty pools, which would compute a meaningless probability.
  if (belt.exam?.enabled === true && sections.length > 0) {
    const stepCountOf = (questionId: string): number => {
      const question = bank.bank[questionId]
      return question !== undefined && question.type === 'ordering' ? question.answer.length : 0
    }
    const result = guessPassProbability(pools, belt.exam.passPct, stepCountOf)
    if (result.probability > GUESS_PASS_LIMIT) {
      diags.error(
        'guess-pass',
        `a student could pass this exam by random guessing with probability ` +
          `${(result.probability * 100).toFixed(3)}%, above the 1% limit (FR-045).\n` +
          formatGuessResult(result),
        { id: belt.id, field: 'exam' },
      )
    } else {
      diags.info('guess-pass', `guess-pass probability ${result.probability.toExponential(3)} (limit 1%)`, {
        id: belt.id,
      })
    }
  }

  return pools
}

function matchesSource(moduleType: PackageModule['type'], source: ExamSection['source']): boolean {
  if (source === 'vocab') return moduleType === 'vocabulary'
  if (source === 'dojo-kun') return moduleType === 'dojo-kun'
  return moduleType === 'kata'
}

/** An omitted `types` gets an even spread, remainder to the first types. */
function resolveTypes(section: ExamSection): Record<string, number> {
  if (section.types !== undefined && Object.keys(section.types).length > 0) return { ...section.types }
  const defaults: Record<ExamSection['source'], string[]> = {
    vocab: ['kanji-to-meaning', 'romaji-to-meaning', 'meaning-to-romaji'],
    'dojo-kun': ['cloze', 'ordering'],
    kata: ['move-n', 'ordering'],
  }
  const typeNames = defaults[section.source]
  const base = Math.floor(section.questions / typeNames.length)
  const extra = section.questions % typeNames.length
  return Object.fromEntries(typeNames.map((name, index) => [name, base + (index < extra ? 1 : 0)]))
}

function eligible(
  type: string,
  section: ExamSection,
  sourceItemIds: Set<string>,
  minSteps: number,
  bank: BankResult,
  belt: PackageBelt,
  modules: Record<string, PackageModule>,
): string[] {
  const result: string[] = []
  for (const [questionId, question] of Object.entries(bank.bank)) {
    if (question.type !== type) continue
    if (question.type === 'ordering') {
      // The exam draws only windows of at least minSteps (architecture 5.6).
      if (question.answer.length < minSteps) continue
      if (section.source === 'dojo-kun' && question.scope !== 'dojo-kun') continue
      if (section.source === 'kata' && question.scope !== 'kata') continue
      const owner = question.answer[0]
      if (section.source === 'kata' && (owner === undefined || !sourceItemIds.has(owner))) continue
      if (section.source === 'dojo-kun' && (owner === undefined || !sourceItemIds.has(owner))) continue
      result.push(questionId)
      continue
    }
    if (!sourceItemIds.has(question.item)) continue
    result.push(questionId)
  }
  void belt
  void modules
  return result.sort()
}

/**
 * Pool rules (architecture 5.6): a pool smaller than its question count is an
 * error; under twice the count is a warning. Also: a section cannot ask more
 * item-based questions than it has distinct items, because at most one
 * question per item applies per section.
 */
function checkPools(
  belt: PackageBelt,
  section: ExamSection,
  types: Record<string, number>,
  pools: Record<string, string[]>,
  sourceItemIds: Set<string>,
  items: Map<string, Item>,
  diags: Diagnostics,
): void {
  const field = `exam.sections.${section.id}`
  let itemBasedQuestions = 0

  for (const [type, count] of Object.entries(types)) {
    if (count === 0) continue
    const pool = pools[type] ?? []
    if (type !== 'ordering') itemBasedQuestions += count

    if (pool.length < count) {
      diags.error(
        'exam-pool-short',
        `section "${section.id}" asks ${count} ${type} question(s) but only ${pool.length} are eligible`,
        { id: belt.id, field: `${field}.types.${type}` },
      )
      continue
    }
    const wanted = count === 1 ? 2 : count * 2
    if (pool.length < wanted) {
      diags.warn(
        'exam-pool-thin',
        `section "${section.id}" has ${pool.length} eligible ${type} question(s) for ${count}; ${wanted} would keep retakes varied`,
        { id: belt.id, field: `${field}.types.${type}` },
      )
    }
  }

  const distinctItems = [...sourceItemIds].filter((id) => items.has(id)).length
  if (itemBasedQuestions > distinctItems) {
    diags.error(
      'exam-items-short',
      `section "${section.id}" asks ${itemBasedQuestions} item-based question(s) but the belt teaches only ${distinctItems} matching item(s); at most one question per item applies per section`,
      { id: belt.id, field },
    )
  }
}

/** Serialise the package for `build/keiko-content.json`. */
export function serialise(pkg: Package): string {
  return JSON.stringify(pkg, null, 2) + '\n'
}

export type { Question }
