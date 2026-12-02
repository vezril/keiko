/**
 * The synthetic fixture family (epics.md, ADR-0007).
 *
 * Tests never use the real syllabus. A test asserting on `voc.mae-geri` would
 * break the moment the owner corrects the content, and worse, would quietly
 * enshrine unverified draft data as expected behaviour.
 *
 * These trees are also how the exam and kata are built and tested before the
 * owner supplies the real kata: `exam` is a complete, enabled, guess-proof
 * exam over synthetic content, so every rule in ADR-0008 is exercised now.
 *
 *   base      1 belt, 6 vocabulary entries, 7 dojo-kun lines, exam disabled
 *   two-belt  base plus an Orange vocabulary module, for cross-belt review
 *   kata      base plus a 21-step kata module
 *   exam      kata with the exam enabled and White-shaped sections
 */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stringify } from 'yaml'

export interface FixtureSpec {
  belts?: unknown
  srs?: unknown
  ledger?: unknown | null
  vocab?: Record<string, unknown[]>
  dojoKun?: unknown[] | null
  kata?: Record<string, unknown>
  beltFiles?: Record<string, unknown>
  modules?: Record<string, Record<string, unknown>>
}

export const SRS_OK = {
  algorithm: 'fsrs-6',
  requestRetention: 0.9,
  maximumInterval: 365,
  enableFuzz: false,
  enableShortTerm: false,
  learningSteps: [],
  relearningSteps: [],
  weights: [
    0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629,
    1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
  ],
}

export function vocab(n: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: `voc.t${n}`,
    kanji: `漢${n}`,
    romaji: `romaji${n}`,
    en: `english ${n}`,
    fr: `francais ${n}`,
    category: 'test',
    verification: 'verified',
    ...overrides,
  }
}

/** A dojo-kun line whose romaji has five distinct candidate tokens. */
export function dojoKunLine(line: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const words = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf']
  const base = words[(line - 1) % words.length]!
  return {
    id: `dk.${line}`,
    line,
    japanese: `日本語${line}`,
    romaji: `${base}one${line} ${base}two${line} ${base}three${line} ${base}four${line} ${base}five${line}`,
    en: `line ${line}`,
    fr: `ligne ${line}`,
    verification: 'verified',
    ...overrides,
  }
}

export function kataStep(kata: string, index: number): Record<string, unknown> {
  return {
    id: `ks.${kata}.${String(index + 1).padStart(3, '0')}`,
    index,
    en: `step ${index + 1}`,
    fr: `pas ${index + 1}`,
    verification: 'verified',
  }
}

export const DISABLED_EXAM = {
  enabled: false,
  passPct: 80,
  retake: { requireMissedReview: true, cooldownHours: 0 },
  sections: [],
}

/** The White-shaped exam of ADR-0008, over synthetic content. */
export const ENABLED_EXAM = {
  enabled: true,
  passPct: 80,
  retake: { requireMissedReview: true, cooldownHours: 0 },
  sections: [
    {
      id: 'vocab',
      source: 'vocab',
      questions: 20,
      options: 4,
      minPct: 70,
      types: { 'kanji-to-meaning': 7, 'romaji-to-meaning': 7, 'meaning-to-romaji': 6 },
    },
    {
      id: 'dojo-kun',
      source: 'dojo-kun',
      questions: 8,
      options: 4,
      minPct: 75,
      types: { cloze: 7, ordering: 1 },
    },
    {
      id: 'kata',
      source: 'kata',
      questions: 10,
      options: 4,
      minPct: 70,
      minSteps: 5,
      types: { 'move-n': 6, ordering: 4 },
    },
  ],
}

const WHITE = { id: 'belt.white', dir: 'white', order: 1, name: { en: 'White', fr: 'Blanche' } }
const ORANGE = { id: 'belt.orange', dir: 'orange', order: 2, name: { en: 'Orange', fr: 'Orange' } }

/**
 * `base`: one belt, a 6-entry vocabulary module and the 7-line dojo-kun.
 * Small on purpose, so a failing assertion points at the rule under test.
 */
export function baseFixture(): FixtureSpec {
  const entries = Array.from({ length: 6 }, (_, index) => vocab(index + 1))
  const lines = Array.from({ length: 7 }, (_, index) => dojoKunLine(index + 1))
  return {
    belts: [WHITE],
    srs: SRS_OK,
    vocab: { test: entries },
    dojoKun: lines,
    beltFiles: {
      white: {
        id: 'belt.white',
        name: { en: 'White', fr: 'Blanche' },
        modules: ['mod.white.v1', 'mod.white.dk'],
        requirements: [{ id: 'req.white.v1', category: 'test', items: entries.map((entry) => entry.id) }],
        exam: DISABLED_EXAM,
      },
    },
    modules: {
      white: {
        '01-v1': {
          id: 'mod.white.v1',
          type: 'vocabulary',
          position: 1,
          title: { en: 'Vocab', fr: 'Vocabulaire' },
          items: entries.map((entry) => entry.id),
        },
        '02-dk': {
          id: 'mod.white.dk',
          type: 'dojo-kun',
          position: 2,
          title: { en: 'Dojo kun', fr: 'Dojo kun' },
          items: lines.map((line) => line.id),
        },
      },
    },
  }
}

/** `two-belt`: adds an Orange vocabulary module, so review can cross belts. */
export function twoBeltFixture(): FixtureSpec {
  const spec = baseFixture()
  const orange = Array.from({ length: 6 }, (_, index) => vocab(index + 101))
  spec.belts = [WHITE, ORANGE]
  spec.vocab = { ...spec.vocab, orange }
  spec.beltFiles = {
    ...spec.beltFiles,
    orange: {
      id: 'belt.orange',
      name: { en: 'Orange', fr: 'Orange' },
      modules: ['mod.orange.v1'],
      requirements: [{ id: 'req.orange.v1', category: 'test', items: orange.map((entry) => entry.id) }],
      exam: DISABLED_EXAM,
    },
  }
  spec.modules = {
    ...spec.modules,
    orange: {
      '01-v1': {
        id: 'mod.orange.v1',
        type: 'vocabulary',
        position: 1,
        title: { en: 'Orange vocab', fr: 'Vocabulaire orange' },
        lessons: [3, 3],
        items: orange.map((entry) => entry.id),
      },
    },
  }
  return spec
}

/**
 * `kata`: adds a 21-step kata module after the dojo-kun, which is where
 * FR-017 requires it (every vocabulary and dojo-kun module comes first).
 */
export function kataFixture(): FixtureSpec {
  const spec = baseFixture()
  const steps = Array.from({ length: 21 }, (_, index) => kataStep('t1', index))
  spec.kata = {
    t1: { id: 'kata.t1', name: { en: 'Test kata', fr: 'Kata test' }, steps },
  }
  spec.modules!.white!['03-kata'] = {
    id: 'mod.white.kata',
    type: 'kata',
    position: 3,
    title: { en: 'Test kata', fr: 'Kata test' },
    items: ['kata.t1'],
  }
  const white = spec.beltFiles!.white as { modules: string[]; requirements: unknown[] }
  white.modules = [...white.modules, 'mod.white.kata']
  white.requirements = [
    ...white.requirements,
    { id: 'req.white.kata', category: 'kata', items: ['kata.t1'] },
  ]
  return spec
}

/**
 * `exam`: the kata tree with a real enabled exam.
 *
 * The vocabulary module is widened to 24 entries because the vocabulary
 * section draws 20 questions and at most one question per item applies per
 * section, so 6 entries could never fill it. That constraint is exactly what
 * the check enforces, and the fixture has to satisfy it like real content.
 */
export function examFixture(): FixtureSpec {
  const spec = kataFixture()
  const entries = Array.from({ length: 24 }, (_, index) => vocab(index + 1))
  spec.vocab = { test: entries }

  // Orange, with no modules: the belt a White belt graduates into, exactly as
  // release 1's real content has it. Without a next belt there is nothing for
  // graduation to promote to, and FR-046's "content coming" state has nothing
  // to show.
  spec.belts = [WHITE, ORANGE]
  spec.beltFiles = {
    ...spec.beltFiles,
    orange: {
      id: 'belt.orange',
      name: { en: 'Orange', fr: 'Orange' },
      modules: [],
      requirements: [],
      exam: DISABLED_EXAM,
    },
  }
  const module = spec.modules!.white!['01-v1'] as Record<string, unknown>
  module.items = entries.map((entry) => entry.id)
  module.lessons = [6, 6, 6, 6]
  const white = spec.beltFiles!.white as { requirements: Array<{ id: string; items: string[] }>; exam: unknown }
  white.requirements[0]!.items = entries.map((entry) => entry.id as string)
  white.exam = ENABLED_EXAM
  return spec
}

export const FIXTURES: Record<string, () => FixtureSpec> = {
  base: baseFixture,
  'two-belt': twoBeltFixture,
  kata: kataFixture,
  exam: examFixture,
}

/** Write a fixture to a fresh temp directory and return its path. */
export function writeFixture(spec: FixtureSpec, root = mkdtempSync(join(tmpdir(), 'keiko-fixture-'))): string {
  const write = (relativePath: string, value: unknown): void => {
    const target = join(root, relativePath)
    mkdirSync(join(target, '..'), { recursive: true })
    writeFileSync(target, stringify(value), 'utf8')
  }

  if (spec.belts !== undefined) write('belts.yaml', spec.belts)
  if (spec.srs !== undefined) write('srs.yaml', spec.srs)
  for (const [name, entries] of Object.entries(spec.vocab ?? {})) {
    write(join('entries', 'vocab', `${name}.yaml`), entries)
  }
  if (spec.dojoKun !== undefined && spec.dojoKun !== null) write(join('entries', 'dojo-kun.yaml'), spec.dojoKun)
  for (const [id, document] of Object.entries(spec.kata ?? {})) write(join('kata', `${id}.yaml`), document)
  for (const [dir, document] of Object.entries(spec.beltFiles ?? {})) write(join('belts', dir, 'belt.yaml'), document)
  for (const [dir, files] of Object.entries(spec.modules ?? {})) {
    for (const [name, document] of Object.entries(files)) {
      write(join('belts', dir, 'modules', `${name}.yaml`), document)
    }
  }

  if (spec.ledger === undefined) write('id-ledger.yaml', { ids: collectIds(spec), retired: {} })
  else if (spec.ledger !== null) write('id-ledger.yaml', spec.ledger)

  return root
}

export function collectIds(spec: FixtureSpec): string[] {
  const ids = new Set<string>()
  const push = (value: unknown): void => {
    if (typeof value === 'string' && value !== '') ids.add(value)
  }
  for (const entries of Object.values(spec.vocab ?? {})) {
    for (const entry of entries) push((entry as { id?: unknown }).id)
  }
  for (const line of spec.dojoKun ?? []) push((line as { id?: unknown }).id)
  for (const document of Object.values(spec.kata ?? {})) {
    const kata = document as { id?: unknown; steps?: Array<{ id?: unknown }> }
    push(kata.id)
    for (const step of kata.steps ?? []) push(step.id)
  }
  for (const document of Object.values(spec.beltFiles ?? {})) {
    const belt = document as { id?: unknown; requirements?: Array<{ id?: unknown }> }
    push(belt.id)
    for (const requirement of belt.requirements ?? []) push(requirement.id)
  }
  for (const files of Object.values(spec.modules ?? {})) {
    for (const document of Object.values(files)) push((document as { id?: unknown }).id)
  }
  return [...ids].sort()
}
