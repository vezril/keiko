/**
 * The seeded-error corpus (story 1.2): for each rule the check enforces, a
 * tree that breaks exactly that rule, asserting the check fails with the right
 * code. A check that passes everything is worth nothing, so these tests are
 * the real specification of the gate.
 */

import { describe, expect, it } from 'vitest'
import { Diagnostics } from '../src/diagnostics.ts'
import { loadContent } from '../src/load.ts'
import { checkContent } from '../src/check.ts'
import { compile } from '../src/compile.ts'
import { baseFixture, dojoKunLine, DISABLED_EXAM, SRS_OK, vocab, writeFixture, type FixtureSpec } from './fixtures.ts'

function check(spec: FixtureSpec, options = { release: false }) {
  const diags = new Diagnostics()
  const raw = loadContent(writeFixture(spec), diags)
  checkContent(raw, diags, options)
  if (diags.ok) compile(raw, diags)
  return diags
}

const codes = (diags: Diagnostics) => diags.errors.map((entry) => entry.code)

// Traces: FR-071 (the content check), FR-001 to FR-008 (the content model),
// FR-017 (release ordering), FR-070 (belts as data).
describe('a healthy tree', () => {
  it('passes with no errors', () => {
    const diags = check(baseFixture())
    expect(diags.format()).not.toMatch(/error/)
    expect(diags.ok).toBe(true)
  })

  it('compiles to a package with lessons and questions', () => {
    const diags = new Diagnostics()
    const raw = loadContent(writeFixture(baseFixture()), diags)
    checkContent(raw, diags, { release: false })
    const pkg = compile(raw, diags)
    expect(pkg).not.toBeNull()
    expect(Object.keys(pkg!.items)).toHaveLength(13) // 6 vocab + 7 dojo-kun
    expect(Object.keys(pkg!.lessons).length).toBeGreaterThan(0)
    expect(Object.keys(pkg!.bank).length).toBeGreaterThan(0)
  })
})

describe('identifiers', () => {
  it('rejects an id that breaks the grammar', () => {
    const spec = baseFixture()
    spec.vocab = { test: [vocab(1, { id: 'voc.Has_Capitals' }), ...Array.from({ length: 5 }, (_, i) => vocab(i + 2))] }
    spec.beltFiles!.white = {
      ...(spec.beltFiles!.white as object),
      modules: ['mod.white.v1', 'mod.white.dk'],
      requirements: [{ id: 'req.white.v1', category: 'test', items: ['voc.Has_Capitals'] }],
    }
    ;(spec.modules!.white!['01-v1'] as { items: string[] }).items = [
      'voc.Has_Capitals',
      'voc.t2',
      'voc.t3',
      'voc.t4',
      'voc.t5',
      'voc.t6',
    ]
    expect(codes(check(spec))).toContain('id-grammar')
  })

  it('rejects a vocabulary id without the voc. prefix', () => {
    const spec = baseFixture()
    const entries = [vocab(1, { id: 'item.t1' }), ...Array.from({ length: 5 }, (_, i) => vocab(i + 2))]
    spec.vocab = { test: entries }
    ;(spec.modules!.white!['01-v1'] as { items: string[] }).items = entries.map((e) => e.id as string)
    expect(codes(check(spec))).toContain('id-prefix')
  })

  it('rejects the same id used twice', () => {
    const spec = baseFixture()
    spec.vocab = { a: [vocab(1)], b: [vocab(1)] }
    expect(codes(check(spec))).toContain('duplicate-id')
  })
})

// FR-003: a vocabulary entry carries kanji, romaji, English, French and a
// category, and the check names the entry and field when one is missing.
describe('required fields', () => {
  it.each(['kanji', 'romaji', 'en', 'fr', 'category'])('rejects a missing %s', (field) => {
    const spec = baseFixture()
    const broken = vocab(1)
    delete broken[field]
    spec.vocab = { test: [broken, ...Array.from({ length: 5 }, (_, i) => vocab(i + 2))] }
    const diags = check(spec)
    expect(codes(diags)).toContain('vocab-field')
    expect(diags.errors.some((entry) => entry.field === field && entry.id === 'voc.t1')).toBe(true)
  })

  it('rejects a text field that parsed as something other than text', () => {
    // The YAML 1.1 boolean trap: romaji words like "no" and "on". YAML 1.2
    // keeps them as strings, and this guard catches it if that ever changes.
    const spec = baseFixture()
    spec.vocab = { test: [vocab(1, { romaji: false }), ...Array.from({ length: 5 }, (_, i) => vocab(i + 2))] }
    expect(codes(check(spec))).toContain('vocab-field')
  })

  it('keeps the romaji word "no" as text', () => {
    const spec = baseFixture()
    spec.vocab = { test: [vocab(1, { romaji: 'no' }), ...Array.from({ length: 5 }, (_, i) => vocab(i + 2))] }
    expect(check(spec).ok).toBe(true)
  })
})

describe('verification (FR-004)', () => {
  it('warns in authoring mode and fails in release mode', () => {
    const spec = baseFixture()
    spec.vocab = { test: [vocab(1, { verification: 'unverified' }), ...Array.from({ length: 5 }, (_, i) => vocab(i + 2))] }
    expect(check(spec, { release: false }).ok).toBe(true)
    expect(codes(check(spec, { release: true }))).toContain('unverified')
  })

  it('lets an explicit waiver ship an unverified entry', () => {
    const spec = baseFixture()
    spec.vocab = {
      test: [
        vocab(1, { verification: 'unverified', waiver: 'owner approved by email 2026-12-02' }),
        ...Array.from({ length: 5 }, (_, i) => vocab(i + 2)),
      ],
    }
    const diags = check(spec, { release: true })
    expect(diags.ok).toBe(true)
    expect(diags.warnings.map((entry) => entry.code)).toContain('waived')
  })

  it('rejects an unknown verification value', () => {
    const spec = baseFixture()
    spec.vocab = { test: [vocab(1, { verification: 'probably' }), ...Array.from({ length: 5 }, (_, i) => vocab(i + 2))] }
    expect(codes(check(spec))).toContain('verification-value')
  })
})

describe('dojo-kun (FR-005)', () => {
  it('rejects a count other than seven', () => {
    const spec = baseFixture()
    const lines = Array.from({ length: 6 }, (_, index) => dojoKunLine(index + 1))
    spec.dojoKun = lines
    ;(spec.modules!.white!['02-dk'] as { items: string[] }).items = lines.map((l) => l.id as string)
    expect(codes(check(spec))).toContain('dojo-kun-count')
  })

  it('rejects a gap in the line numbering', () => {
    const spec = baseFixture()
    const lines = Array.from({ length: 7 }, (_, index) => dojoKunLine(index + 1))
    ;(lines[3] as { line: number }).line = 9
    spec.dojoKun = lines
    expect(codes(check(spec))).toContain('dojo-kun-numbering')
  })

  it.each(['japanese', 'romaji', 'en', 'fr'])('rejects a missing %s', (field) => {
    const spec = baseFixture()
    const lines = Array.from({ length: 7 }, (_, index) => dojoKunLine(index + 1))
    delete (lines[0] as Record<string, unknown>)[field]
    spec.dojoKun = lines
    expect(codes(check(spec))).toContain('dojo-kun-field')
  })
})

// FR-007: a requirement links a belt to its items by category, and a broken
// reference fails the check.
describe('modules and belts', () => {
  it('rejects a module item that does not exist', () => {
    const spec = baseFixture()
    ;(spec.modules!.white!['01-v1'] as { items: string[] }).items.push('voc.missing')
    expect(codes(check(spec))).toContain('bad-reference')
  })

  it('rejects an item whose type does not match the module type', () => {
    const spec = baseFixture()
    ;(spec.modules!.white!['01-v1'] as { items: string[] }).items.push('dk.1')
    expect(codes(check(spec))).toContain('module-item-type')
  })

  it('rejects non-contiguous module positions (FR-002)', () => {
    const spec = baseFixture()
    ;(spec.modules!.white!['02-dk'] as { position: number }).position = 5
    expect(codes(check(spec))).toContain('module-positions')
  })

  it('rejects a module the belt does not list', () => {
    const spec = baseFixture()
    ;(spec.beltFiles!.white as { modules: string[] }).modules = ['mod.white.v1']
    expect(codes(check(spec))).toContain('module-unlisted')
  })

  it('rejects an item taught by two modules', () => {
    const spec = baseFixture()
    spec.modules!.white!['03-v2'] = {
      id: 'mod.white.v2',
      type: 'vocabulary',
      position: 3,
      title: { en: 'Again', fr: 'Encore' },
      items: ['voc.t1', 'voc.t2', 'voc.t3'],
    }
    ;(spec.beltFiles!.white as { modules: string[] }).modules.push('mod.white.v2')
    expect(codes(check(spec))).toContain('item-two-modules')
  })

  it('rejects a kata module placed before a vocabulary module (FR-017)', () => {
    const spec = baseFixture()
    spec.kata = {
      't1': {
        id: 'kata.t1',
        name: { en: 'Test kata', fr: 'Kata test' },
        steps: Array.from({ length: 6 }, (_, index) => ({
          id: `ks.t1.${String(index + 1).padStart(3, '0')}`,
          index,
          en: `step ${index}`,
          fr: `pas ${index}`,
          verification: 'verified',
        })),
      },
    }
    spec.modules!.white!['00-kata'] = {
      id: 'mod.white.kata',
      type: 'kata',
      position: 1,
      title: { en: 'Kata', fr: 'Kata' },
      items: ['kata.t1'],
    }
    ;(spec.modules!.white!['01-v1'] as { position: number }).position = 2
    ;(spec.modules!.white!['02-dk'] as { position: number }).position = 3
    ;(spec.beltFiles!.white as { modules: string[] }).modules = ['mod.white.kata', 'mod.white.v1', 'mod.white.dk']
    expect(codes(check(spec))).toContain('module-release-order')
  })

  it('rejects belts listed out of the fixed order (FR-001)', () => {
    const spec = baseFixture()
    spec.belts = [
      { id: 'belt.orange', dir: 'orange', order: 1, name: { en: 'Orange', fr: 'Orange' } },
      { id: 'belt.white', dir: 'white', order: 2, name: { en: 'White', fr: 'Blanche' } },
    ]
    spec.beltFiles!.orange = {
      id: 'belt.orange',
      name: { en: 'Orange', fr: 'Orange' },
      modules: [],
      requirements: [],
      exam: DISABLED_EXAM,
    }
    expect(codes(check(spec))).toContain('belt-order')
  })
})

describe('kata (FR-006)', () => {
  it('rejects duplicated or gapped step indexes', () => {
    const spec = baseFixture()
    spec.kata = {
      't1': {
        id: 'kata.t1',
        name: { en: 'Test kata', fr: 'Kata test' },
        steps: [
          { id: 'ks.t1.001', index: 0, en: 'a', fr: 'a', verification: 'verified' },
          { id: 'ks.t1.002', index: 0, en: 'b', fr: 'b', verification: 'verified' },
          { id: 'ks.t1.003', index: 5, en: 'c', fr: 'c', verification: 'verified' },
        ],
      },
    }
    spec.modules!.white!['03-kata'] = {
      id: 'mod.white.kata',
      type: 'kata',
      position: 3,
      title: { en: 'Kata', fr: 'Kata' },
      items: ['kata.t1'],
    }
    ;(spec.beltFiles!.white as { modules: string[] }).modules.push('mod.white.kata')
    expect(codes(check(spec))).toContain('kata-index')
  })
})

describe('srs.yaml (ADR-0005)', () => {
  it('rejects anything but 21 weights', () => {
    const spec = baseFixture()
    spec.srs = { ...SRS_OK, weights: SRS_OK.weights.slice(0, 19) }
    expect(codes(check(spec))).toContain('srs-weights')
  })

  it.each([
    ['enableShortTerm', true, 'srs-short-term'],
    ['enableFuzz', true, 'srs-fuzz'],
  ])('rejects %s set to %s', (field, value, code) => {
    const spec = baseFixture()
    spec.srs = { ...SRS_OK, [field]: value }
    expect(codes(check(spec))).toContain(code)
  })

  it('rejects non-empty learning steps, which would schedule in minutes', () => {
    const spec = baseFixture()
    spec.srs = { ...SRS_OK, learningSteps: ['1m', '10m'] }
    expect(codes(check(spec))).toContain('srs-steps')
  })

  it('rejects a different algorithm', () => {
    const spec = baseFixture()
    spec.srs = { ...SRS_OK, algorithm: 'fsrs-7' }
    expect(codes(check(spec))).toContain('srs-algorithm')
  })
})

describe('the id ledger (FR-008)', () => {
  it('rejects content using an id the ledger does not record', () => {
    const spec = baseFixture()
    spec.ledger = { ids: ['belt.white'], retired: {} }
    expect(codes(check(spec))).toContain('ledger-missing')
  })

  it('rejects content reusing a retired id', () => {
    const spec = baseFixture()
    spec.ledger = { ids: ['voc.t1'], retired: { 'voc.t1': {} } }
    expect(codes(check(spec))).toContain('ledger-retired-reuse')
  })

  it('rejects dropping an id without retiring it', () => {
    const spec = baseFixture()
    spec.ledger = { ids: [...collectBaseIds(), 'voc.gone'], retired: {} }
    expect(codes(check(spec))).toContain('ledger-dropped')
  })

  it('accepts a dropped id that was retired', () => {
    const spec = baseFixture()
    spec.ledger = { ids: [...collectBaseIds(), 'voc.gone'], retired: { 'voc.gone': {} } }
    expect(check(spec).ok).toBe(true)
  })

  it('rejects a replacedBy pointing nowhere', () => {
    const spec = baseFixture()
    spec.ledger = {
      ids: [...collectBaseIds(), 'voc.gone'],
      retired: { 'voc.gone': { replacedBy: 'voc.nonexistent' } },
    }
    expect(codes(check(spec))).toContain('ledger-replaced-missing')
  })

  it('fails a release build with no ledger at all', () => {
    const spec = baseFixture()
    spec.ledger = null
    expect(codes(check(spec, { release: true }))).toContain('no-ledger')
  })
})

function collectBaseIds(): string[] {
  return [
    'belt.white',
    'mod.white.v1',
    'mod.white.dk',
    'req.white.v1',
    ...Array.from({ length: 6 }, (_, index) => `voc.t${index + 1}`),
    ...Array.from({ length: 7 }, (_, index) => `dk.${index + 1}`),
  ]
}

describe('exam definition (ADR-0008)', () => {
  it('rejects type counts that do not sum to the section total', () => {
    const spec = baseFixture()
    ;(spec.beltFiles!.white as { exam: unknown }).exam = {
      enabled: false,
      passPct: 80,
      retake: { requireMissedReview: true, cooldownHours: 0 },
      sections: [
        { id: 'vocab', source: 'vocab', questions: 10, options: 4, minPct: 70, types: { 'kanji-to-meaning': 3 } },
      ],
    }
    expect(codes(check(spec))).toContain('exam-types-sum')
  })

  it('rejects an enabled exam whose pool is smaller than its question count', () => {
    const spec = baseFixture()
    ;(spec.beltFiles!.white as { exam: unknown }).exam = {
      enabled: true,
      passPct: 80,
      retake: { requireMissedReview: true, cooldownHours: 0 },
      sections: [
        // The belt teaches 6 vocabulary items, so 20 item-based questions
        // cannot be drawn one per item.
        {
          id: 'vocab',
          source: 'vocab',
          questions: 20,
          options: 4,
          minPct: 70,
          types: { 'kanji-to-meaning': 20 },
        },
      ],
    }
    expect(codes(check(spec))).toContain('exam-items-short')
  })
})
