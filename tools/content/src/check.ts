/**
 * The content check (FR-071): bad data never reaches a build.
 *
 * Two modes:
 *  - authoring (default): structural and referential errors fail; an
 *    unverified entry is only a warning, so the owner can work in progress.
 *  - release (`--release`): an unverified entry without an explicit waiver is
 *    an error (FR-004). This is the gate a release build must pass.
 */

import type { Diagnostics } from './diagnostics.ts'
import type { RawContent } from './load.ts'
import type { AuthoredVocab, SrsSettings } from './types.ts'

/** Architecture 6.1. Assigned once, opaque to meaning, never reused. */
export const ID_GRAMMAR = /^[a-z0-9]+(\.[a-z0-9-]+)+$/

/** PRD FR-001: the belt order is fixed, whatever release 1 ships. */
export const CANONICAL_BELT_ORDER = [
  'belt.white',
  'belt.orange',
  'belt.blue',
  'belt.yellow',
  'belt.green',
  'belt.brown',
  'belt.shodan',
]

const REQUIRED_VOCAB_TEXT: Array<keyof AuthoredVocab> = ['kanji', 'romaji', 'en', 'fr', 'category']
const REQUIRED_DOJO_KUN_TEXT = ['japanese', 'romaji', 'en', 'fr'] as const

export interface CheckOptions {
  release: boolean
}

/**
 * A non-empty string. Also the guard against the YAML boolean trap: if a bare
 * `no` or `on` were ever read as a boolean, it arrives here as a non-string
 * and fails loudly rather than silently becoming "false" in the UI.
 */
function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function checkId(id: string, raw: RawContent, diags: Diagnostics, file: string): void {
  if (!ID_GRAMMAR.test(id)) {
    diags.error('id-grammar', `id does not match ${ID_GRAMMAR}`, { id, file })
  }
}

export function checkContent(raw: RawContent, diags: Diagnostics, options: CheckOptions): void {
  checkSrs(raw.srs, diags)
  checkBeltOrder(raw, diags)
  checkVocab(raw, diags, options)
  checkDojoKun(raw, diags, options)
  checkKata(raw, diags, options)
  checkModules(raw, diags)
  checkBelts(raw, diags)
  checkLedger(raw, diags, options)
}

// ---------------------------------------------------------------------------

function checkSrs(srs: SrsSettings | null, diags: Diagnostics): void {
  if (!srs) return
  const file = 'srs.yaml'
  if (srs.algorithm !== 'fsrs-6') {
    diags.error('srs-algorithm', `algorithm must be "fsrs-6", found ${JSON.stringify(srs.algorithm)}`, {
      file,
      field: 'algorithm',
    })
  }
  if (!Array.isArray(srs.weights) || srs.weights.length !== 21) {
    diags.error('srs-weights', `FSRS-6 needs exactly 21 weights, found ${srs.weights?.length ?? 0}`, {
      file,
      field: 'weights',
    })
  } else if (!srs.weights.every((weight) => typeof weight === 'number' && Number.isFinite(weight))) {
    diags.error('srs-weights', 'every weight must be a finite number', { file, field: 'weights' })
  }
  // These four are pinned because a library default would break whole-day
  // scheduling (architecture 7.1, verified against ts-fsrs 6.0.1 whose
  // enableShortTerm default is true).
  if (srs.enableShortTerm !== false) {
    diags.error('srs-short-term', 'enableShortTerm must be false (whole-day intervals)', {
      file,
      field: 'enableShortTerm',
    })
  }
  if (srs.enableFuzz !== false) {
    diags.error('srs-fuzz', 'enableFuzz must be false (scheduling must be deterministic)', { file, field: 'enableFuzz' })
  }
  for (const field of ['learningSteps', 'relearningSteps'] as const) {
    const steps = srs[field]
    if (!Array.isArray(steps) || steps.length !== 0) {
      diags.error('srs-steps', `${field} must be an empty list (whole-day intervals)`, { file, field })
    }
  }
  if (typeof srs.requestRetention !== 'number' || srs.requestRetention <= 0 || srs.requestRetention >= 1) {
    diags.error('srs-retention', 'requestRetention must be between 0 and 1', { file, field: 'requestRetention' })
  }
  if (typeof srs.maximumInterval !== 'number' || !Number.isInteger(srs.maximumInterval) || srs.maximumInterval < 1) {
    diags.error('srs-max-interval', 'maximumInterval must be a positive whole number of days', {
      file,
      field: 'maximumInterval',
    })
  }
}

function checkBeltOrder(raw: RawContent, diags: Diagnostics): void {
  const file = 'belts.yaml'
  const ids = raw.beltOrder.map((belt) => belt.id)
  for (const belt of raw.beltOrder) {
    checkId(belt.id, raw, diags, file)
    if (!isText(belt.name?.en) || !isText(belt.name?.fr)) {
      diags.error('belt-name', 'a belt needs a name in English and French', { id: belt.id, file, field: 'name' })
    }
    if (!CANONICAL_BELT_ORDER.includes(belt.id)) {
      diags.error('belt-unknown', `${belt.id} is not one of the seven belts in the fixed order`, { id: belt.id, file })
    }
  }
  // FR-001 AC1: present belts must appear in the canonical relative order.
  const expected = CANONICAL_BELT_ORDER.filter((id) => ids.includes(id))
  if (ids.join(',') !== expected.join(',')) {
    diags.error('belt-order', `belts must be listed in the fixed order: ${expected.join(', ')}`, { file })
  }
  const orders = raw.beltOrder.map((belt) => belt.order)
  if (new Set(orders).size !== orders.length) {
    diags.error('belt-order-unique', 'belt order values must be unique', { file, field: 'order' })
  }
  if ([...orders].sort((a, b) => a - b).join(',') !== orders.join(',')) {
    diags.error('belt-order-sorted', 'belt order values must increase down the list', { file, field: 'order' })
  }
}

function verificationOf(entry: { verification?: string; waiver?: string }): string {
  return entry.verification ?? 'unverified'
}

/** FR-004: an unverified entry does not ship in a release build without a waiver. */
function checkVerification(
  entry: { id: string; verification?: string; waiver?: string },
  file: string,
  diags: Diagnostics,
  options: CheckOptions,
): void {
  const status = verificationOf(entry)
  if (status !== 'verified' && status !== 'unverified') {
    diags.error('verification-value', `verification must be "verified" or "unverified", found ${JSON.stringify(status)}`, {
      id: entry.id,
      file,
      field: 'verification',
    })
    return
  }
  if (status === 'verified') return
  if (isText(entry.waiver)) {
    diags.warn('waived', `unverified but shipping under a waiver: ${entry.waiver}`, { id: entry.id, file })
    return
  }
  if (options.release) {
    diags.error('unverified', 'unverified entries do not ship in a release build (FR-004)', { id: entry.id, file })
  } else {
    diags.warn('unverified', 'unverified: needs the owner to confirm before release', { id: entry.id, file })
  }
}

function checkVocab(raw: RawContent, diags: Diagnostics, options: CheckOptions): void {
  for (const [id, { entry, file }] of raw.vocab) {
    checkId(id, raw, diags, file)
    if (!id.startsWith('voc.')) {
      diags.error('id-prefix', 'a vocabulary id must start with "voc."', { id, file })
    }
    for (const field of REQUIRED_VOCAB_TEXT) {
      if (!isText(entry[field])) {
        diags.error('vocab-field', `missing or non-text required field "${String(field)}"`, {
          id,
          file,
          field: String(field),
        })
      }
    }
    if (entry.hiragana !== undefined && !isText(entry.hiragana)) {
      diags.error('vocab-field', 'hiragana, when present, must be text', { id, file, field: 'hiragana' })
    }
    for (const [key, value] of Object.entries(entry.notes ?? {})) {
      if (value !== undefined && typeof value !== 'string') {
        diags.error('vocab-field', `notes.${key} must be text`, { id, file, field: `notes.${key}` })
      }
    }
    for (const distractor of entry.distractors ?? []) {
      if (!raw.vocab.has(distractor)) {
        diags.error('bad-reference', `distractor ${distractor} is not a known vocabulary id`, {
          id,
          file,
          field: 'distractors',
        })
      }
    }
    checkVerification(entry, file, diags, options)
  }
}

function checkDojoKun(raw: RawContent, diags: Diagnostics, options: CheckOptions): void {
  const lines = [...raw.dojoKun.values()]
  for (const { entry, file } of lines) {
    checkId(entry.id, raw, diags, file)
    if (!entry.id.startsWith('dk.')) {
      diags.error('id-prefix', 'a dojo-kun id must start with "dk."', { id: entry.id, file })
    }
    for (const field of REQUIRED_DOJO_KUN_TEXT) {
      if (!isText(entry[field])) {
        diags.error('dojo-kun-field', `missing or non-text required field "${field}"`, { id: entry.id, file, field })
      }
    }
    if (typeof entry.line !== 'number' || !Number.isInteger(entry.line)) {
      diags.error('dojo-kun-line', 'line must be a whole number', { id: entry.id, file, field: 'line' })
    }
    if (entry.variant !== undefined && !isText(entry.variant)) {
      diags.error('dojo-kun-field', 'variant, when present, must be text', { id: entry.id, file, field: 'variant' })
    }
    checkVerification(entry, file, diags, options)
  }

  if (lines.length === 0) return
  // FR-005 AC1: exactly 7 lines, numbered 1 to 7.
  const numbers = lines.map((line) => line.entry.line).filter((n) => Number.isInteger(n)).sort((a, b) => a - b)
  const file = lines[0]!.file
  if (lines.length !== 7) {
    diags.error('dojo-kun-count', `the dojo-kun must have exactly 7 lines, found ${lines.length}`, { file })
  }
  const expected = Array.from({ length: numbers.length }, (_, index) => index + 1)
  if (numbers.join(',') !== expected.join(',')) {
    diags.error('dojo-kun-numbering', `lines must be numbered 1 to ${numbers.length} with no gaps or duplicates`, {
      file,
      field: 'line',
    })
  }
}

function checkKata(raw: RawContent, diags: Diagnostics, options: CheckOptions): void {
  for (const [id, { kata, file }] of raw.kata) {
    checkId(id, raw, diags, file)
    if (!id.startsWith('kata.')) {
      diags.error('id-prefix', 'a kata id must start with "kata."', { id, file })
    }
    if (!isText(kata.name?.en) || !isText(kata.name?.fr)) {
      diags.error('kata-name', 'a kata needs a name in English and French', { id, file, field: 'name' })
    }
    const steps = kata.steps ?? []
    if (steps.length === 0) {
      diags.error('kata-empty', 'a kata needs at least one step', { id, file, field: 'steps' })
      continue
    }
    const seen = new Set<string>()
    for (const step of steps) {
      if (!isText(step.id)) {
        diags.error('kata-step-id', `step at index ${step.index} has no id`, { id, file, field: 'steps' })
        continue
      }
      checkId(step.id, raw, diags, file)
      if (!step.id.startsWith(`ks.${id.slice('kata.'.length)}.`)) {
        diags.error('id-prefix', `a step of ${id} must have an id starting with "ks.${id.slice(5)}."`, {
          id: step.id,
          file,
        })
      }
      if (seen.has(step.id)) {
        diags.error('duplicate-id', 'duplicate kata step id', { id: step.id, file })
      }
      seen.add(step.id)
      for (const field of ['en', 'fr'] as const) {
        if (!isText(step[field])) {
          diags.error('kata-step-field', `missing or non-text required field "${field}"`, { id: step.id, file, field })
        }
      }
      if (step.kiai !== undefined && typeof step.kiai !== 'boolean') {
        diags.error('kata-step-field', 'kiai, when present, must be true or false', { id: step.id, file, field: 'kiai' })
      }
      checkVerification(step, file, diags, options)
    }
    // FR-006 AC1: indexes in order with no gaps or duplicates.
    const indexes = steps.map((step) => step.index)
    const sorted = [...indexes].sort((a, b) => a - b)
    const contiguous = sorted.every((value, position) => value === sorted[0]! + position)
    if (indexes.join(',') !== sorted.join(',') || !contiguous) {
      diags.error('kata-index', 'kata steps must be authored in index order with no gaps or duplicates', {
        id,
        file,
        field: 'index',
      })
    }
  }
}

function checkModules(raw: RawContent, diags: Diagnostics): void {
  for (const [id, { module, belt, file }] of raw.modules) {
    checkId(id, raw, diags, file)
    if (!id.startsWith('mod.')) {
      diags.error('id-prefix', 'a module id must start with "mod."', { id, file })
    }
    if (!isText(module.title?.en) || !isText(module.title?.fr)) {
      diags.error('module-title', 'a module needs a title in English and French', { id, file, field: 'title' })
    }
    if (!['vocabulary', 'dojo-kun', 'kata'].includes(module.type)) {
      diags.error('module-type', `type must be vocabulary, dojo-kun or kata, found ${JSON.stringify(module.type)}`, {
        id,
        file,
        field: 'type',
      })
    }
    if (typeof module.position !== 'number' || !Number.isInteger(module.position)) {
      diags.error('module-position', 'position must be a whole number', { id, file, field: 'position' })
    }
    const items = module.items ?? []
    if (items.length === 0) {
      diags.error('module-empty', 'a module needs at least one item', { id, file, field: 'items' })
    }
    if (new Set(items).size !== items.length) {
      diags.error('module-duplicate-item', 'a module lists the same item more than once', { id, file, field: 'items' })
    }
    // Items must exist and must match the module type.
    for (const itemId of items) {
      const inVocab = raw.vocab.has(itemId)
      const inDojoKun = raw.dojoKun.has(itemId)
      const inKata = raw.kata.has(itemId)
      if (!inVocab && !inDojoKun && !inKata) {
        diags.error('bad-reference', `item ${itemId} is not a known entry, dojo-kun line or kata`, {
          id,
          file,
          field: 'items',
        })
        continue
      }
      const expected =
        module.type === 'vocabulary' ? inVocab : module.type === 'dojo-kun' ? inDojoKun : inKata
      if (!expected) {
        diags.error('module-item-type', `item ${itemId} does not match module type ${module.type}`, {
          id,
          file,
          field: 'items',
        })
      }
    }
    if (module.type === 'kata' && items.length !== 1) {
      diags.error('kata-module-items', 'a kata module lists exactly one kata', { id, file, field: 'items' })
    }
    if (!raw.belts.has(belt)) {
      diags.error('module-orphan', `module belongs to unknown belt ${belt}`, { id, file })
    }
  }
}

function checkBelts(raw: RawContent, diags: Diagnostics): void {
  const claimed = new Map<string, string>()

  for (const [beltId, { belt, file }] of raw.belts) {
    const moduleIds = belt.modules ?? []
    for (const moduleId of moduleIds) {
      const entry = raw.modules.get(moduleId)
      if (!entry) {
        diags.error('bad-reference', `module ${moduleId} is listed by the belt but no module file defines it`, {
          id: beltId,
          file,
          field: 'modules',
        })
        continue
      }
      if (entry.belt !== beltId) {
        diags.error('module-belt', `module ${moduleId} lives under belt ${entry.belt} but is listed by ${beltId}`, {
          id: beltId,
          file,
          field: 'modules',
        })
      }
    }
    // Every module file under the belt must be listed by the belt.
    for (const [moduleId, entry] of raw.modules) {
      if (entry.belt === beltId && !moduleIds.includes(moduleId)) {
        diags.error('module-unlisted', `module ${moduleId} is not listed in ${beltId}'s modules`, {
          id: moduleId,
          file: entry.file,
        })
      }
    }

    const modules = moduleIds.map((moduleId) => raw.modules.get(moduleId)).filter((entry) => entry !== undefined)

    // FR-002 AC2: positions unique and contiguous, and matching the listed order.
    const positions = modules.map((entry) => entry!.module.position)
    const expected = Array.from({ length: positions.length }, (_, index) => index + 1)
    if (positions.join(',') !== expected.join(',')) {
      diags.error(
        'module-positions',
        `module positions must be 1 to ${positions.length} in the belt's listed order, found ${positions.join(', ')}`,
        { id: beltId, file, field: 'modules' },
      )
    }

    // FR-017 AC1: every vocabulary and dojo-kun module precedes every kata module.
    const firstKata = modules.findIndex((entry) => entry!.module.type === 'kata')
    if (firstKata >= 0) {
      const lateNonKata = modules.findIndex(
        (entry, index) => index > firstKata && entry!.module.type !== 'kata',
      )
      if (lateNonKata >= 0) {
        diags.error('module-release-order', 'vocabulary and dojo-kun modules must come before every kata module', {
          id: beltId,
          file,
          field: 'modules',
        })
      }
    }

    // An item belongs to exactly one module, across all belts: two modules
    // teaching the same item would make module completion ambiguous.
    for (const entry of modules) {
      for (const itemId of entry!.module.items) {
        const owner = claimed.get(itemId)
        if (owner !== undefined && owner !== entry!.module.id) {
          diags.error('item-two-modules', `item ${itemId} is taught by both ${owner} and ${entry!.module.id}`, {
            id: entry!.module.id,
            file: entry!.file,
            field: 'items',
          })
        }
        claimed.set(itemId, entry!.module.id)
      }
    }

    checkRequirements(raw, diags, beltId, file)
    checkExamDefinition(raw, diags, beltId, file)
  }

  // Unreferenced entries are a warning: authored but not taught by any module.
  for (const [id, { file }] of raw.vocab) {
    if (!claimed.has(id)) {
      diags.warn('orphan-item', 'authored but no module teaches it', { id, file })
    }
  }
  for (const { entry, file } of raw.dojoKun.values()) {
    if (!claimed.has(entry.id)) {
      diags.warn('orphan-item', 'authored but no module teaches it', { id: entry.id, file })
    }
  }
  for (const [id, { file }] of raw.kata) {
    if (!claimed.has(id)) {
      diags.warn('orphan-item', 'authored but no module teaches it', { id, file })
    }
  }
}

function checkRequirements(raw: RawContent, diags: Diagnostics, beltId: string, file: string): void {
  const belt = raw.belts.get(beltId)!.belt
  for (const requirement of belt.requirements ?? []) {
    if (!isText(requirement.id)) {
      diags.error('requirement-id', 'a requirement needs an id', { id: beltId, file, field: 'requirements' })
      continue
    }
    checkId(requirement.id, raw, diags, file)
    if (!requirement.id.startsWith('req.')) {
      diags.error('id-prefix', 'a requirement id must start with "req."', { id: requirement.id, file })
    }
    if (!isText(requirement.category)) {
      diags.error('requirement-category', 'a requirement needs a category', {
        id: requirement.id,
        file,
        field: 'category',
      })
    }
    for (const itemId of requirement.items ?? []) {
      if (!raw.vocab.has(itemId) && !raw.dojoKun.has(itemId) && !raw.kata.has(itemId)) {
        diags.error('bad-reference', `requirement item ${itemId} is not a known item`, {
          id: requirement.id,
          file,
          field: 'items',
        })
      }
    }
  }
}

function checkExamDefinition(raw: RawContent, diags: Diagnostics, beltId: string, file: string): void {
  const exam = raw.belts.get(beltId)!.belt.exam
  if (!exam) {
    diags.error('no-exam', 'a belt needs an exam block (it may be disabled)', { id: beltId, file, field: 'exam' })
    return
  }
  if (typeof exam.enabled !== 'boolean') {
    diags.error('exam-enabled', 'exam.enabled must be true or false', { id: beltId, file, field: 'exam.enabled' })
  }
  if (typeof exam.passPct !== 'number' || exam.passPct <= 0 || exam.passPct > 100) {
    diags.error('exam-pass', 'exam.passPct must be a percentage above 0', { id: beltId, file, field: 'exam.passPct' })
  }
  const sections = exam.sections ?? []
  if (exam.enabled && sections.length === 0) {
    diags.error('exam-sections', 'an enabled exam needs at least one section', { id: beltId, file, field: 'exam' })
  }
  const seen = new Set<string>()
  for (const section of sections) {
    const field = `exam.sections.${section.id}`
    if (!isText(section.id)) {
      diags.error('exam-section-id', 'a section needs an id', { id: beltId, file, field: 'exam.sections' })
      continue
    }
    if (seen.has(section.id)) {
      diags.error('exam-section-duplicate', `duplicate section id ${section.id}`, { id: beltId, file, field })
    }
    seen.add(section.id)
    if (!['vocab', 'dojo-kun', 'kata'].includes(section.source)) {
      diags.error('exam-source', `source must be vocab, dojo-kun or kata, found ${JSON.stringify(section.source)}`, {
        id: beltId,
        file,
        field: `${field}.source`,
      })
    }
    if (!Number.isInteger(section.questions) || section.questions < 1) {
      diags.error('exam-questions', 'questions must be a positive whole number', {
        id: beltId,
        file,
        field: `${field}.questions`,
      })
    }
    if (!Number.isInteger(section.options) || section.options < 2) {
      diags.error('exam-options', 'options must be at least 2', { id: beltId, file, field: `${field}.options` })
    }
    if (typeof section.minPct !== 'number' || section.minPct < 0 || section.minPct > 100) {
      diags.error('exam-min', 'minPct must be a percentage', { id: beltId, file, field: `${field}.minPct` })
    }
    if (section.minSteps !== undefined && (!Number.isInteger(section.minSteps) || section.minSteps < 2)) {
      diags.error('exam-min-steps', 'minSteps must be a whole number of at least 2', {
        id: beltId,
        file,
        field: `${field}.minSteps`,
      })
    }
    // Architecture 5.6: the per-type counts must sum to the section total.
    if (section.types !== undefined) {
      const counts = Object.values(section.types)
      if (!counts.every((count) => Number.isInteger(count) && count >= 0)) {
        diags.error('exam-types', 'every type count must be a whole number', {
          id: beltId,
          file,
          field: `${field}.types`,
        })
      } else {
        const total = counts.reduce((sum, count) => sum + count, 0)
        if (total !== section.questions) {
          diags.error(
            'exam-types-sum',
            `type counts sum to ${total} but the section asks ${section.questions} questions`,
            { id: beltId, file, field: `${field}.types` },
          )
        }
      }
    }
  }
}

function checkLedger(raw: RawContent, diags: Diagnostics, options: CheckOptions): void {
  const file = 'id-ledger.yaml'
  // Every ID the content uses right now.
  const live = new Set<string>()
  for (const id of raw.vocab.keys()) live.add(id)
  for (const id of raw.dojoKun.keys()) live.add(id)
  for (const id of raw.modules.keys()) live.add(id)
  for (const id of raw.belts.keys()) live.add(id)
  for (const [id, { kata }] of raw.kata) {
    live.add(id)
    for (const step of kata.steps ?? []) if (isText(step.id)) live.add(step.id)
  }
  for (const { belt } of raw.belts.values()) {
    for (const requirement of belt.requirements ?? []) if (isText(requirement.id)) live.add(requirement.id)
  }

  if (!raw.ledger) {
    // Without a ledger FR-008 cannot be enforced; in release that is fatal.
    const message = 'content/id-ledger.yaml is missing, so stable IDs cannot be enforced (FR-008)'
    if (options.release) diags.error('no-ledger', message, { file })
    else diags.warn('no-ledger', message, { file })
    return
  }

  const known = new Set(raw.ledger.ids)
  const retired = raw.ledger.retired ?? {}

  for (const id of [...live].sort()) {
    if (!known.has(id)) {
      diags.error('ledger-missing', `id is used by content but not recorded in the ledger; add it`, { id, file })
    }
    if (retired[id] !== undefined) {
      diags.error('ledger-retired-reuse', 'id is retired and must never be reused', { id, file })
    }
  }
  for (const [id, record] of Object.entries(retired)) {
    if (!known.has(id)) {
      diags.error('ledger-retired-unknown', 'retired id was never recorded in ids', { id, file })
    }
    const replacedBy = record?.replacedBy
    if (replacedBy !== undefined) {
      if (!ID_GRAMMAR.test(replacedBy)) {
        diags.error('ledger-replaced-grammar', `replacedBy ${replacedBy} is not a valid id`, { id, file })
      } else if (!live.has(replacedBy) && retired[replacedBy] === undefined) {
        diags.error('ledger-replaced-missing', `replacedBy ${replacedBy} is neither live content nor retired`, {
          id,
          file,
        })
      }
    }
  }
  // An ID in the ledger that content no longer uses must be retired, otherwise
  // a removal silently orphans progress (architecture risk: ID rename).
  for (const id of raw.ledger.ids) {
    if (!live.has(id) && retired[id] === undefined) {
      diags.error('ledger-dropped', 'id is in the ledger but no longer used by content; retire it', { id, file })
    }
  }
}
