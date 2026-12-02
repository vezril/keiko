/**
 * The compiled content package, as the app reads it.
 *
 * These types mirror what `tools/content` emits. The app never parses YAML
 * and never computes a question: everything was precomputed at build time
 * (ADR-0004), so this module only validates the shape and builds indexes.
 */

export interface Bilingual {
  en: string
  fr: string
}

export type ModuleType = 'vocabulary' | 'dojo-kun' | 'kata'
export type Verification = 'verified' | 'unverified'

export interface VocabItem {
  kind: 'vocab'
  id: string
  kanji: string
  romaji: string
  en: string
  fr: string
  category: string
  hiragana?: string
  notes?: Partial<Bilingual>
  verification: Verification
  module: string
  belt: string
}

export interface DojoKunItem {
  kind: 'dojo-kun'
  id: string
  line: number
  japanese: string
  romaji: string
  en: string
  fr: string
  variant?: string
  notes?: Partial<Bilingual>
  verification: Verification
  module: string
  belt: string
}

export interface KataStepItem {
  kind: 'kata-step'
  id: string
  index: number
  en: string
  fr: string
  stance?: string
  technique?: string
  direction?: string
  kiai?: boolean
  verification: Verification
  kata: string
  module: string
  belt: string
}

export type Item = VocabItem | DojoKunItem | KataStepItem

export type ItemQuestionType =
  | 'kanji-to-meaning'
  | 'romaji-to-meaning'
  | 'meaning-to-romaji'
  | 'cloze'
  | 'move-n'

export interface ItemQuestion {
  id: string
  type: ItemQuestionType
  item: string
  gradedItem: string
  optionKind: 'item' | 'text'
  options: string[]
  answer: number
  blank?: number
  moveIndex?: number
  promptField?: 'kanji' | 'romaji' | 'meaning'
}

export interface OrderingQuestion {
  id: string
  type: 'ordering'
  scope: 'kata' | 'dojo-kun'
  gradedItem: null
  steps: string[]
  answer: string[]
  windowStart?: number
}

export type Question = ItemQuestion | OrderingQuestion

export function isOrdering(question: Question): question is OrderingQuestion {
  return question.type === 'ordering'
}

export interface Lesson {
  id: string
  module: string
  belt: string
  index: number
  items: string[]
  questions: string[]
}

export interface ContentModule {
  id: string
  belt: string
  type: ModuleType
  position: number
  title: Bilingual
  items: string[]
  lessons: string[]
  kata?: string
}

export interface Requirement {
  id: string
  category: string
  title?: Bilingual
  items: string[]
}

export interface ExamSectionPools {
  id: string
  source: 'vocab' | 'dojo-kun' | 'kata'
  questions: number
  options: number
  minPct: number
  minSteps: number
  types: Record<string, number>
  pools: Record<string, string[]>
}

export interface ExamDefinition {
  enabled: boolean
  passPct: number
  retake: { requireMissedReview: boolean; cooldownHours: number }
  sections: Array<{
    id: string
    source: 'vocab' | 'dojo-kun' | 'kata'
    questions: number
    options: number
    minPct: number
    minSteps?: number
    types?: Record<string, number>
  }>
}

export interface Belt {
  id: string
  name: Bilingual
  order: number
  modules: string[]
  requirements: Requirement[]
  exam: ExamDefinition
}

export interface Kata {
  id: string
  name: Bilingual
  module: string
  belt: string
  steps: string[]
}

export interface SrsSettings {
  algorithm: 'fsrs-6'
  requestRetention: number
  maximumInterval: number
  enableFuzz: boolean
  enableShortTerm: boolean
  learningSteps: string[]
  relearningSteps: string[]
  weights: number[]
}

export interface ContentPackage {
  format: 'keiko-content'
  schemaVersion: 1
  contentVersion: string
  srs: SrsSettings
  belts: Record<string, Belt>
  modules: Record<string, ContentModule>
  items: Record<string, Item>
  kata: Record<string, Kata>
  lessons: Record<string, Lesson>
  bank: Record<string, Question>
  exam: Record<string, { belt: string; sections: ExamSectionPools[] }>
  retired: Record<string, { replacedBy?: string }>
}

/**
 * Validate enough of the shape to fail loudly on a truncated or stale file
 * rather than rendering a broken screen. The content check already guarantees
 * the semantics; this guards against a bad fetch or a cache mix-up.
 */
export function parsePackage(value: unknown): ContentPackage {
  if (value === null || typeof value !== 'object') throw new Error('content package is not an object')
  const pkg = value as Partial<ContentPackage>
  if (pkg.format !== 'keiko-content') throw new Error('not a Keiko content package')
  if (pkg.schemaVersion !== 1) throw new Error(`unsupported content schemaVersion ${String(pkg.schemaVersion)}`)
  for (const key of ['contentVersion', 'srs', 'belts', 'modules', 'items', 'lessons', 'bank'] as const) {
    if (pkg[key] === undefined) throw new Error(`content package is missing "${key}"`)
  }
  if (pkg.srs!.algorithm !== 'fsrs-6') throw new Error(`unsupported SRS algorithm ${String(pkg.srs!.algorithm)}`)
  if (pkg.srs!.weights.length !== 21) throw new Error('FSRS-6 needs 21 weights')
  return pkg as ContentPackage
}

/** Belts in study order, so the home screen never depends on key order. */
export function beltsInOrder(pkg: ContentPackage): Belt[] {
  return Object.values(pkg.belts).sort((a, b) => a.order - b.order)
}

/** A belt's modules in study order (FR-016 unlocks follow this order). */
export function modulesInOrder(pkg: ContentPackage, beltId: string): ContentModule[] {
  const belt = pkg.belts[beltId]
  if (belt === undefined) return []
  return belt.modules
    .map((id) => pkg.modules[id])
    .filter((module): module is ContentModule => module !== undefined)
    .sort((a, b) => a.position - b.position)
}

export function lessonsOf(pkg: ContentPackage, moduleId: string): Lesson[] {
  const module = pkg.modules[moduleId]
  if (module === undefined) return []
  return module.lessons
    .map((id) => pkg.lessons[id])
    .filter((lesson): lesson is Lesson => lesson !== undefined)
    .sort((a, b) => a.index - b.index)
}

/** Questions that grade a given item, in a stable order (review variants). */
export function questionsForItem(pkg: ContentPackage, itemId: string): Question[] {
  return Object.values(pkg.bank)
    .filter((question) => question.gradedItem === itemId)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** The display name of an item, used by option lists and recaps. */
export function itemLabel(item: Item): string {
  if (item.kind === 'vocab') return item.romaji
  if (item.kind === 'dojo-kun') return `Line ${item.line}`
  return `Move ${item.index + 1}`
}

export function itemMeaning(item: Item, language: 'en' | 'fr' = 'en'): string {
  return language === 'fr' ? item.fr : item.en
}
