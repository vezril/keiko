import { describe, expect, it } from 'vitest'
import { lessonSizes, MAX_LESSON_ITEMS, MIN_LESSON_ITEMS } from '../src/lessons.ts'
import { clozeBlanks, clozeCandidates, normaliseToken, reviewQuestionFor, VOCAB_TYPES } from '../src/bank.ts'
import { Diagnostics } from '../src/diagnostics.ts'
import { loadContent } from '../src/load.ts'
import { checkContent } from '../src/check.ts'
import { compile } from '../src/compile.ts'
import { baseFixture, writeFixture, vocab, type FixtureSpec } from './fixtures.ts'

describe('lessonSizes (FR-010)', () => {
  it('keeps every lesson within 3 to 10 items for realistic module sizes', () => {
    for (let count = MIN_LESSON_ITEMS; count <= 60; count++) {
      const sizes = lessonSizes(count)
      expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(count)
      for (const size of sizes) {
        expect(size).toBeLessThanOrEqual(MAX_LESSON_ITEMS)
        expect(size).toBeGreaterThanOrEqual(MIN_LESSON_ITEMS)
      }
    }
  })

  it.each([
    [10, [5, 5]],
    [9, [5, 4]],
    [6, [6]],
    [4, [4]],
    [7, [7]],
    [60, [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]],
  ])('splits %i items into %j', (count, expected) => {
    expect(lessonSizes(count)).toEqual(expected)
  })

  it('puts the remainder at the end, never at the front', () => {
    const sizes = lessonSizes(13)
    expect(sizes[0]).toBeGreaterThanOrEqual(sizes[sizes.length - 1]!)
  })

  it('returns nothing for an empty module', () => {
    expect(lessonSizes(0)).toEqual([])
  })
})

describe('explicit lesson sizes', () => {
  function compileWith(sizes: number[], itemCount: number) {
    const spec: FixtureSpec = baseFixture()
    const entries = Array.from({ length: itemCount }, (_, index) => vocab(index + 1))
    spec.vocab = { test: entries }
    ;(spec.modules!.white!['01-v1'] as Record<string, unknown>).items = entries.map((entry) => entry.id)
    ;(spec.modules!.white!['01-v1'] as Record<string, unknown>).lessons = sizes
    ;(spec.beltFiles!.white as { requirements: Array<{ items: unknown }> }).requirements[0]!.items = entries.map(
      (entry) => entry.id,
    )
    const diags = new Diagnostics()
    const raw = loadContent(writeFixture(spec), diags)
    checkContent(raw, diags, { release: false })
    const pkg = diags.ok ? compile(raw, diags) : null
    return { diags, pkg }
  }

  it('honours the author-stated split, which is how parts-first is expressed', () => {
    const { diags, pkg } = compileWith([5, 4], 9)
    expect(diags.ok).toBe(true)
    const lessons = pkg!.modules['mod.white.v1']!.lessons.map((id) => pkg!.lessons[id]!)
    expect(lessons.map((lesson) => lesson.items.length)).toEqual([5, 4])
    // The first five authored items land in lesson 1, in authored order.
    expect(lessons[0]!.items).toEqual(['voc.t1', 'voc.t2', 'voc.t3', 'voc.t4', 'voc.t5'])
    expect(lessons[1]!.items).toEqual(['voc.t6', 'voc.t7', 'voc.t8', 'voc.t9'])
  })

  it('rejects sizes that do not add up to the module', () => {
    const { diags } = compileWith([5, 5], 9)
    expect(diags.errors.map((entry) => entry.code)).toContain('lesson-sizes-sum')
  })

  it('rejects a lesson larger than the maximum', () => {
    const { diags } = compileWith([11, 1], 12)
    expect(diags.errors.map((entry) => entry.code)).toContain('lesson-size')
  })
})

// FR-012: at least three vocabulary exercise types, all answerable without a
// keyboard. FR-013: the dojo-kun has both cloze and ordering exercises.
describe('practice sequence (story 1.5)', () => {
  const diags = new Diagnostics()
  const raw = loadContent(writeFixture(baseFixture()), diags)
  checkContent(raw, diags, { release: false })
  const pkg = compile(raw, diags)!

  it('asks two questions per new vocabulary item', () => {
    const lesson = pkg.lessons[pkg.modules['mod.white.v1']!.lessons[0]!]!
    expect(lesson.questions).toHaveLength(lesson.items.length * 2)
  })

  it('covers all three vocabulary types in any lesson of two or more items', () => {
    const lesson = pkg.lessons[pkg.modules['mod.white.v1']!.lessons[0]!]!
    const types = new Set(lesson.questions.map((id) => pkg.bank[id]!.type))
    expect([...types].sort()).toEqual([...VOCAB_TYPES].sort())
  })

  it('does not ask the same item twice in a row', () => {
    const lesson = pkg.lessons[pkg.modules['mod.white.v1']!.lessons[0]!]!
    const items = lesson.questions.map((id) => (pkg.bank[id] as { item?: string }).item)
    for (let index = 1; index < items.length; index++) {
      expect(items[index]).not.toBe(items[index - 1])
    }
  })

  it('only tests items the lesson has introduced', () => {
    for (const lesson of Object.values(pkg.lessons)) {
      for (const questionId of lesson.questions) {
        const question = pkg.bank[questionId]!
        if (question.type === 'ordering') continue
        expect(lesson.items).toContain(question.item)
      }
    }
  })

  it('ends the dojo-kun lesson with the ordering question', () => {
    const lesson = pkg.lessons[pkg.modules['mod.white.dk']!.lessons[0]!]!
    const last = pkg.bank[lesson.questions[lesson.questions.length - 1]!]!
    expect(last.type).toBe('ordering')
    expect(last.gradedItem).toBeNull()
  })
})

// FR-021: kata exercises work on windows of consecutive steps, not only the
// whole kata.
describe('the bank (architecture 5.6)', () => {
  const diags = new Diagnostics()
  const raw = loadContent(writeFixture(baseFixture()), diags)
  checkContent(raw, diags, { release: false })
  const pkg = compile(raw, diags)!

  it('gives every question the right number of options with the answer inside', () => {
    for (const question of Object.values(pkg.bank)) {
      if (question.type === 'ordering') continue
      expect(question.options).toHaveLength(4)
      expect(new Set(question.options).size).toBe(4)
      expect(question.options[question.answer]).toBeDefined()
    }
  })

  it('never offers the answer twice in one question', () => {
    for (const question of Object.values(pkg.bank)) {
      if (question.type === 'ordering') continue
      const answer = question.options[question.answer]
      expect(question.options.filter((option) => option === answer)).toHaveLength(1)
    }
  })

  it('gives ordering questions a null gradedItem, so they never move SRS state', () => {
    const ordering = Object.values(pkg.bank).filter((question) => question.type === 'ordering')
    expect(ordering.length).toBeGreaterThan(0)
    for (const question of ordering) expect(question.gradedItem).toBeNull()
  })

  it('shuffles every ordering question away from the identity (FR-020)', () => {
    for (const question of Object.values(pkg.bank)) {
      if (question.type !== 'ordering') continue
      expect(question.steps).not.toEqual(question.answer)
      expect([...question.steps].sort()).toEqual([...question.answer].sort())
    }
  })

  it('builds four distinct dojo-kun ordering shuffles', () => {
    const shuffles = Object.values(pkg.bank)
      .filter((question) => question.type === 'ordering' && question.scope === 'dojo-kun')
      .map((question) => (question as { steps: string[] }).steps.join(','))
    expect(shuffles).toHaveLength(4)
    expect(new Set(shuffles).size).toBe(4)
  })

  it('gives each vocabulary item 3 types with 2 variants each', () => {
    const forItem = Object.values(pkg.bank).filter(
      (question) => question.type !== 'ordering' && question.item === 'voc.t1',
    )
    expect(forItem).toHaveLength(6)
  })

  it('is reproducible: compiling the same content twice gives the same version', () => {
    const second = new Diagnostics()
    const rawAgain = loadContent(writeFixture(baseFixture()), second)
    checkContent(rawAgain, second, { release: false })
    const again = compile(rawAgain, second)!
    expect(again.contentVersion).toBe(pkg.contentVersion)
    expect(again.bank).toEqual(pkg.bank)
  })
})

describe('cloze rules (architecture 5.6)', () => {
  it('normalises a token by stripping punctuation and case', () => {
    expect(normaliseToken('Fortem,')).toBe('fortem')
    expect(normaliseToken('"habere."')).toBe('habere')
  })

  it('treats tokens of at least three letters as candidates', () => {
    expect(clozeCandidates('a bc def ghij')).toEqual([2, 3])
  })

  it('falls back to every token when no token reaches three letters', () => {
    expect(clozeCandidates('a bc de')).toEqual([0, 1, 2])
  })

  it('blanks the longest candidate first, then the second longest distinct', () => {
    // lengths: 5, 8, 6, 7, 6 -> longest "virtutem" (index 1), then "maximam" (3)
    expect(clozeBlanks('short virtutem cordis maximam habere')).toEqual([1, 3])
  })

  it('breaks a length tie on first occurrence', () => {
    expect(clozeBlanks('alpha bravo')).toEqual([0, 1])
  })

  it('skips a repeat of the same word when choosing the second variant', () => {
    expect(clozeBlanks('longest middle longest short')).toEqual([0, 1])
  })

  it('honours an author override', () => {
    expect(clozeBlanks('alpha bravo charlie', [2])).toEqual([2])
  })

  it('builds cloze options as literal text, not item references', () => {
    const diags = new Diagnostics()
    const raw = loadContent(writeFixture(baseFixture()), diags)
    checkContent(raw, diags, { release: false })
    const pkg = compile(raw, diags)!
    const cloze = Object.values(pkg.bank).find((question) => question.type === 'cloze')
    // Narrowed properly rather than cast: a cloze is an item question, and
    // asserting that is part of what this test is for.
    expect(cloze).toBeDefined()
    if (cloze === undefined || cloze.type === 'ordering') throw new Error('expected a cloze question')

    expect(cloze.optionKind).toBe('text')
    for (const option of cloze.options) expect(pkg.items[option]).toBeUndefined()

    // The blanked token is the answer.
    const line = pkg.items[cloze.item]
    expect(line?.kind).toBe('dojo-kun')
    if (line === undefined || line.kind !== 'dojo-kun') throw new Error('expected a dojo-kun line')
    const blanked = normaliseToken(line.romaji.split(' ')[cloze.blank ?? 0]!)
    expect(cloze.options[cloze.answer]).toBe(blanked)
  })
})

describe('review variant rule (architecture 6.3)', () => {
  it('cycles through an item s questions by review count', () => {
    const questions = ['q.a', 'q.b', 'q.c']
    expect(reviewQuestionFor(questions, 0)).toBe('q.a')
    expect(reviewQuestionFor(questions, 1)).toBe('q.b')
    expect(reviewQuestionFor(questions, 2)).toBe('q.c')
    expect(reviewQuestionFor(questions, 3)).toBe('q.a')
  })

  it('returns nothing for an item with no questions', () => {
    expect(reviewQuestionFor([], 0)).toBeUndefined()
  })
})
