/**
 * Keiko content model.
 *
 * Two layers:
 *  - Authoring types (`Authored*`): the shape of the YAML under `content/`.
 *  - Package types (`Package`, and the entities it keys): the compiled
 *    `build/keiko-content.json` that both apps read. The apps never parse YAML.
 *
 * Traces: PRD FR-001 to FR-008, architecture sections 6.1 and 6.2.
 */

/** Every user-visible string carries both languages (FR-001, FR-002). */
export interface Bilingual {
  en: string
  fr: string
}

export type Verification = 'verified' | 'unverified'

export type ModuleType = 'vocabulary' | 'dojo-kun' | 'kata'

/** FR-003: a vocabulary entry. */
export interface AuthoredVocab {
  id: string
  kanji: string
  romaji: string
  en: string
  fr: string
  category: string
  hiragana?: string
  notes?: Partial<Bilingual>
  verification?: Verification
  /** Optional waiver text that lets an unverified entry ship (FR-004). */
  waiver?: string
  /** Explicit distractor item IDs, when the automatic rule cannot find enough. */
  distractors?: string[]
}

/** FR-005: a dojo-kun line. */
export interface AuthoredDojoKun {
  id: string
  line: number
  japanese: string
  romaji: string
  en: string
  fr: string
  /** A recorded dojo variant, when this dojo recites the line differently. */
  variant?: string
  verification?: Verification
  waiver?: string
  /** Author override of which romaji token indexes may be blanked (architecture 5.6). */
  cloze?: number[]
  /** Literal romaji distractor tokens, when the automatic rule finds fewer than 3. */
  distractors?: string[]
}

/** FR-006: one step of a kata. */
export interface AuthoredKataStep {
  id: string
  index: number
  en: string
  fr: string
  stance?: string
  technique?: string
  direction?: string
  kiai?: boolean
  verification?: Verification
  waiver?: string
}

export interface AuthoredKata {
  id: string
  name: Bilingual
  steps: AuthoredKataStep[]
}

export interface AuthoredModule {
  id: string
  type: ModuleType
  position: number
  title: Bilingual
  /** Item IDs in authored order. For a kata module, the single kata ID. */
  items: string[]
  /**
   * Explicit lesson sizes. Optional; when absent the build balances the module
   * into lessons of 3 to 10. Setting it is how the owner's "learn the word
   * parts before the compound technique" rule is made visible in the content:
   * `lessons: [5, 4]` teaches the five parts first, then the four techniques.
   */
  lessons?: number[]
}

/** FR-007: a requirement links a belt to items, grouped by syllabus category. */
export interface AuthoredRequirement {
  id: string
  category: string
  title?: Bilingual
  items: string[]
}

export interface ExamSection {
  id: string
  source: 'vocab' | 'dojo-kun' | 'kata'
  questions: number
  options: number
  minPct: number
  /** Smallest ordering window the exam may draw (architecture 5.6). */
  minSteps?: number
  /** Question count per type; must sum to `questions`. */
  types?: Record<string, number>
}

export interface ExamDefinition {
  enabled: boolean
  passPct: number
  retake: { requireMissedReview: boolean; cooldownHours: number }
  sections: ExamSection[]
}

export interface AuthoredBelt {
  id: string
  name: Bilingual
  order: number
  /** Module IDs in study order. */
  modules: string[]
  requirements: AuthoredRequirement[]
  exam: ExamDefinition
}

/** `content/srs.yaml`: pinned so no library default can ever be used (ADR-0005). */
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

/** `content/id-ledger.yaml`: makes FR-008 enforceable in CI. */
export interface IdLedger {
  /** Every ID ever assigned. An ID is never reused for a different thing. */
  ids: string[]
  /** Retired IDs, optionally pointing at the ID that replaced them. */
  retired: Record<string, { replacedBy?: string; note?: string }>
}

// ---------------------------------------------------------------------------
// Compiled package
// ---------------------------------------------------------------------------

export type ItemKind = 'vocab' | 'dojo-kun' | 'kata-step'

export interface VocabItem extends AuthoredVocab {
  kind: 'vocab'
  module: string
  belt: string
}

export interface DojoKunItem extends AuthoredDojoKun {
  kind: 'dojo-kun'
  module: string
  belt: string
}

export interface KataStepItem extends AuthoredKataStep {
  kind: 'kata-step'
  kata: string
  module: string
  belt: string
}

export type Item = VocabItem | DojoKunItem | KataStepItem

/** Question types, as used by `bank` and by exam section `types` keys. */
export type QuestionType =
  | 'kanji-to-meaning'
  | 'romaji-to-meaning'
  | 'meaning-to-romaji'
  | 'cloze'
  | 'move-n'
  | 'ordering'

/** An item-based question: pick one of `options` (architecture 5.6). */
export interface ItemQuestion {
  id: string
  type: Exclude<QuestionType, 'ordering'>
  item: string
  /** The item whose SRS state this answer updates. Never null for item questions. */
  gradedItem: string
  optionKind: 'item' | 'text'
  options: string[]
  answer: number
  /** Cloze only: which romaji token index is blanked. */
  blank?: number
  /** `move-n` only: which step index is asked. */
  moveIndex?: number
  /** Prompt language hint for meaning-based types; the app renders the field. */
  promptField?: 'kanji' | 'romaji' | 'meaning'
}

/** An ordering question. Scores all or nothing and never grades SRS (finding 7). */
export interface OrderingQuestion {
  id: string
  type: 'ordering'
  scope: 'kata' | 'dojo-kun'
  gradedItem: null
  /** Shown in this precomputed order, which is never the identity (FR-020, FR-021). */
  steps: string[]
  answer: string[]
  /** Kata windows record where the window starts, so the exam can keep starts distinct. */
  windowStart?: number
}

export type Question = ItemQuestion | OrderingQuestion

export interface Lesson {
  id: string
  module: string
  belt: string
  index: number
  /** New items this lesson introduces, in authored order. */
  items: string[]
  /** The practice sequence: question IDs into `bank`. */
  questions: string[]
}

export interface PackageModule {
  id: string
  belt: string
  type: ModuleType
  position: number
  title: Bilingual
  items: string[]
  lessons: string[]
  /** Kata modules only. */
  kata?: string
}

export interface PackageBelt {
  id: string
  name: Bilingual
  order: number
  modules: string[]
  requirements: AuthoredRequirement[]
  exam: ExamDefinition
}

export interface PackageKata {
  id: string
  name: Bilingual
  module: string
  belt: string
  /** Step item IDs in index order. */
  steps: string[]
}

/** Per-belt precomputed exam pools. Selection per attempt happens at runtime. */
export interface ExamPools {
  belt: string
  sections: Array<{
    id: string
    source: ExamSection['source']
    questions: number
    options: number
    minPct: number
    minSteps: number
    types: Record<string, number>
    /** Eligible question IDs per type, after the `minSteps` exclusion. */
    pools: Record<string, string[]>
  }>
}

export interface Package {
  format: 'keiko-content'
  schemaVersion: 1
  contentVersion: string
  srs: SrsSettings
  belts: Record<string, PackageBelt>
  modules: Record<string, PackageModule>
  items: Record<string, Item>
  kata: Record<string, PackageKata>
  lessons: Record<string, Lesson>
  bank: Record<string, Question>
  exam: Record<string, ExamPools>
  /** Retired ID map, used by content migration (architecture 6.5). */
  retired: Record<string, { replacedBy?: string }>
}
