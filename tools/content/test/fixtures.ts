/**
 * Synthetic content trees for the tool's own tests.
 *
 * Tests never use the real syllabus (ADR-0007): a test that asserted on
 * `voc.mae-geri` would break the moment the owner corrects the content, and
 * would quietly encode unverified draft data as expected behaviour.
 *
 * `writeFixture` builds a tree in a temp directory, so a test can seed a
 * specific error and assert that the check catches it.
 */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stringify } from 'yaml'

export interface FixtureSpec {
  belts?: unknown
  srs?: unknown
  ledger?: unknown | null
  /** file name (without .yaml) -> list of vocab entries */
  vocab?: Record<string, unknown[]>
  dojoKun?: unknown[] | null
  /** kata id -> kata document */
  kata?: Record<string, unknown>
  /** belt dir -> belt document */
  beltFiles?: Record<string, unknown>
  /** belt dir -> (module file name -> module document) */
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

/** A synthetic vocabulary entry. `n` keeps ids and text distinct. */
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

/** A synthetic dojo-kun line. Romaji has five distinct 3+ letter tokens. */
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

export const DISABLED_EXAM = {
  enabled: false,
  passPct: 80,
  retake: { requireMissedReview: true, cooldownHours: 0 },
  sections: [],
}

/**
 * The default healthy tree: one belt, one vocabulary module of 6 entries and
 * one 7-line dojo-kun module. Small on purpose, so a failing assertion points
 * at the rule under test rather than at fixture noise.
 */
export function baseFixture(): FixtureSpec {
  const entries = Array.from({ length: 6 }, (_, index) => vocab(index + 1))
  const lines = Array.from({ length: 7 }, (_, index) => dojoKunLine(index + 1))
  return {
    belts: [{ id: 'belt.white', dir: 'white', order: 1, name: { en: 'White', fr: 'Blanche' } }],
    srs: SRS_OK,
    vocab: { test: entries },
    dojoKun: lines,
    beltFiles: {
      white: {
        id: 'belt.white',
        name: { en: 'White', fr: 'Blanche' },
        modules: ['mod.white.v1', 'mod.white.dk'],
        requirements: [{ id: 'req.white.v1', category: 'test', items: entries.map((e) => e.id) }],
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
          items: entries.map((e) => e.id),
        },
        '02-dk': {
          id: 'mod.white.dk',
          type: 'dojo-kun',
          position: 2,
          title: { en: 'Dojo kun', fr: 'Dojo kun' },
          items: lines.map((l) => l.id),
        },
      },
    },
  }
}

/** Write a fixture to a fresh temp directory and return its path. */
export function writeFixture(spec: FixtureSpec): string {
  const root = mkdtempSync(join(tmpdir(), 'keiko-fixture-'))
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
  for (const [id, document] of Object.entries(spec.kata ?? {})) {
    write(join('kata', `${id}.yaml`), document)
  }
  for (const [dir, document] of Object.entries(spec.beltFiles ?? {})) {
    write(join('belts', dir, 'belt.yaml'), document)
  }
  for (const [dir, files] of Object.entries(spec.modules ?? {})) {
    for (const [name, document] of Object.entries(files)) {
      write(join('belts', dir, 'modules', `${name}.yaml`), document)
    }
  }

  // The ledger defaults to exactly the ids the tree uses, so a test only sees
  // ledger diagnostics when it is testing the ledger.
  if (spec.ledger === undefined) {
    write('id-ledger.yaml', { ids: collectIds(spec), retired: {} })
  } else if (spec.ledger !== null) {
    write('id-ledger.yaml', spec.ledger)
  }

  return root
}

function collectIds(spec: FixtureSpec): string[] {
  const ids = new Set<string>()
  const push = (value: unknown): void => {
    if (typeof value === 'string' && value !== '') ids.add(value)
  }
  for (const entries of Object.values(spec.vocab ?? {})) {
    for (const entry of entries) push((entry as { id?: unknown }).id)
  }
  for (const line of spec.dojoKun ?? []) push((line as { id?: unknown }).id)
  for (const [, document] of Object.entries(spec.kata ?? {})) {
    const kata = document as { id?: unknown; steps?: Array<{ id?: unknown }> }
    push(kata.id)
    for (const step of kata.steps ?? []) push(step.id)
  }
  for (const [, document] of Object.entries(spec.beltFiles ?? {})) {
    const belt = document as { id?: unknown; requirements?: Array<{ id?: unknown }> }
    push(belt.id)
    for (const requirement of belt.requirements ?? []) push(requirement.id)
  }
  for (const files of Object.values(spec.modules ?? {})) {
    for (const document of Object.values(files)) push((document as { id?: unknown }).id)
  }
  return [...ids].sort()
}
