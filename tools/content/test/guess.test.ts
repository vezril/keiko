/**
 * The guess-pass computation (FR-045, story 7.1).
 *
 * The valuable part of this file is the cross-check against architecture
 * section 8: those section probabilities were derived independently (by a
 * readiness review, then re-derived by hand), so agreeing with them is real
 * evidence the DP is right rather than merely self-consistent.
 */

import { describe, expect, it } from 'vitest'
import {
  correctDistribution,
  guessPassProbability,
  guessProbability,
  requiredCorrect,
  GUESS_PASS_LIMIT,
} from '../src/guess.ts'
import type { ExamPools } from '../src/types.ts'

// Traces: FR-045 (passing by guessing is at most 1%), FR-041 (the pass mark
// comes from content).
describe('requiredCorrect', () => {
  it.each([
    [20, 70, 14],
    [8, 75, 6],
    [10, 70, 7],
    [38, 80, 31], // 30.4 rounds up: 30 of 38 is 78.9%, which must fail
    [38, 100, 38],
  ])('needs %i questions at %i%% to be %i correct', (questions, percent, expected) => {
    expect(requiredCorrect(questions, percent)).toBe(expected)
  })

  it('is not fooled by floating point, where 0.7 * 10 is 6.999999999999999', () => {
    expect(requiredCorrect(10, 70)).toBe(7)
    expect(requiredCorrect(20, 35)).toBe(7)
  })
})

describe('correctDistribution', () => {
  it('is a probability distribution', () => {
    const distribution = correctDistribution([0.25, 0.25, 0.5, 1 / 120])
    expect(distribution).toHaveLength(5)
    expect(distribution.reduce((sum, mass) => sum + mass, 0)).toBeCloseTo(1, 12)
  })

  it('matches the binomial for equal probabilities', () => {
    // Binomial(4, 0.25): P(X = 2) = C(4,2) * 0.25^2 * 0.75^2 = 0.2109375
    const distribution = correctDistribution([0.25, 0.25, 0.25, 0.25])
    expect(distribution[2]).toBeCloseTo(0.2109375, 12)
    expect(distribution[0]).toBeCloseTo(0.75 ** 4, 12)
    expect(distribution[4]).toBeCloseTo(0.25 ** 4, 12)
  })

  it('handles a certainty and an impossibility', () => {
    expect(correctDistribution([1, 1])).toEqual([0, 0, 1])
    expect(correctDistribution([0, 0])).toEqual([1, 0, 0])
  })
})

describe('guessProbability', () => {
  const section = (options: number, minSteps: number, pools: Record<string, string[]>) => ({
    options,
    minSteps,
    pools,
  })

  it('is one over the option count for a multiple-choice question', () => {
    expect(guessProbability('kanji-to-meaning', section(4, 5, {}), () => 0)).toBe(0.25)
    expect(guessProbability('cloze', section(5, 5, {}), () => 0)).toBe(0.2)
  })

  it('is one over k factorial for ordering k steps', () => {
    // The seven dojo-kun lines: 7! = 5040.
    expect(guessProbability('ordering', section(4, 5, { ordering: ['q1'] }), () => 7)).toBeCloseTo(1 / 5040, 15)
    // A five-step kata window: 5! = 120.
    expect(guessProbability('ordering', section(4, 5, { ordering: ['q1'] }), () => 5)).toBeCloseTo(1 / 120, 15)
  })

  it('takes the worst case in the pool, not the best', () => {
    // A pool mixing 5-step and 8-step windows is as guessable as its easiest.
    const counts: Record<string, number> = { short: 5, long: 8 }
    const probability = guessProbability(
      'ordering',
      section(4, 5, { ordering: ['long', 'short'] }),
      (id) => counts[id] ?? 0,
    )
    expect(probability).toBeCloseTo(1 / 120, 15)
  })

  it('falls back to minSteps when the pool is empty', () => {
    expect(guessProbability('ordering', section(4, 6, { ordering: [] }), () => 0)).toBeCloseTo(1 / 720, 15)
  })
})

// ---------------------------------------------------------------------------

/** The default White definition from ADR-0008 and architecture section 8. */
function whiteDefaults(): { pools: ExamPools; stepCountOf: (id: string) => number } {
  const stepCounts: Record<string, number> = {
    'dk.ordering': 7,
    'kata.w5': 5,
    'kata.w6': 6,
    'kata.w7': 7,
    'kata.w8': 8,
  }
  return {
    stepCountOf: (id) => stepCounts[id] ?? 0,
    pools: {
      belt: 'belt.white',
      sections: [
        {
          id: 'vocab',
          source: 'vocab',
          questions: 20,
          options: 4,
          minPct: 70,
          minSteps: 5,
          types: { 'kanji-to-meaning': 7, 'romaji-to-meaning': 7, 'meaning-to-romaji': 6 },
          pools: {},
        },
        {
          id: 'dojo-kun',
          source: 'dojo-kun',
          questions: 8,
          options: 4,
          minPct: 75,
          minSteps: 5,
          types: { cloze: 7, ordering: 1 },
          pools: { ordering: ['dk.ordering'] },
        },
        {
          id: 'kata',
          source: 'kata',
          questions: 10,
          options: 4,
          minPct: 70,
          minSteps: 5,
          types: { 'move-n': 6, ordering: 4 },
          pools: { ordering: ['kata.w5', 'kata.w6', 'kata.w7', 'kata.w8'] },
        },
      ],
    },
  }
}

describe('the default White exam, against architecture section 8', () => {
  const { pools, stepCountOf } = whiteDefaults()
  const result = guessPassProbability(pools, 80, stepCountOf)

  it('needs 31 of 38 overall', () => {
    expect(result.totalQuestions).toBe(38)
    expect(result.requiredOverall).toBe(31)
  })

  it('agrees with the documented section minimums', () => {
    expect(result.sections.map((section) => [section.id, section.minimum])).toEqual([
      ['vocab', 14],
      ['dojo-kun', 6],
      ['kata', 7],
    ])
  })

  it('reproduces the vocabulary figure of 2.951e-5', () => {
    // Binomial(20, 0.25), P(X >= 14). Architecture 8 states 2.951e-5.
    const vocab = result.sections.find((section) => section.id === 'vocab')!
    expect(vocab.probability).toBeCloseTo(2.951e-5, 8)
  })

  it('reproduces the dojo-kun figure of about 1.3e-3', () => {
    // 7 cloze at 1/4 plus 1 ordering of 7 lines at 1/5040, P(X >= 6).
    const dojoKun = result.sections.find((section) => section.id === 'dojo-kun')!
    expect(dojoKun.probability).toBeGreaterThan(1.2e-3)
    expect(dojoKun.probability).toBeLessThan(1.4e-3)
  })

  it('reproduces the kata figure of about 9.9e-6', () => {
    // 6 move-n at 1/4 plus 4 orderings at 1/120, P(X >= 7).
    const kata = result.sections.find((section) => section.id === 'kata')!
    expect(kata.probability).toBeGreaterThan(9.0e-6)
    expect(kata.probability).toBeLessThan(1.1e-5)
  })

  it('reproduces the section product of about 3.8e-13', () => {
    expect(result.sectionProduct).toBeGreaterThan(3.0e-13)
    expect(result.sectionProduct).toBeLessThan(4.5e-13)
  })

  it('reproduces the exact joint value of about 4.5e-17', () => {
    // The joint value is far smaller than the product of the marginals,
    // because the 31-of-38 overall mark is a much harder constraint than any
    // single section minimum. This is the figure the check treats as
    // authoritative; the architecture's hand bound of 4e-10 is not a test
    // expectation and is roughly seven orders of magnitude too generous.
    expect(result.probability).toBeGreaterThan(1e-17)
    expect(result.probability).toBeLessThan(1e-16)
  })

  it('is far below the 1% limit', () => {
    expect(result.probability).toBeLessThan(GUESS_PASS_LIMIT)
    expect(result.probability).toBeLessThan(GUESS_PASS_LIMIT / 1e12)
  })

  it('is at most the weakest section, which is the bound the architecture claims', () => {
    const weakest = Math.min(...result.sections.map((section) => section.probability))
    expect(result.probability).toBeLessThanOrEqual(weakest)
  })
})

describe('catching a weak exam', () => {
  it('flags a short exam with a low pass mark', () => {
    const pools: ExamPools = {
      belt: 'belt.weak',
      sections: [
        {
          id: 'vocab',
          source: 'vocab',
          questions: 4,
          options: 4,
          minPct: 25,
          minSteps: 5,
          types: { 'kanji-to-meaning': 4 },
          pools: {},
        },
      ],
    }
    // 4 questions at 1/4, needing just 1 right: P = 1 - 0.75^4 = 68%.
    const result = guessPassProbability(pools, 25, () => 0)
    expect(result.probability).toBeCloseTo(1 - 0.75 ** 4, 10)
    expect(result.probability).toBeGreaterThan(GUESS_PASS_LIMIT)
  })

  it('flags two options and a half pass mark', () => {
    const pools: ExamPools = {
      belt: 'belt.weak',
      sections: [
        {
          id: 'vocab',
          source: 'vocab',
          questions: 10,
          options: 2,
          minPct: 50,
          minSteps: 5,
          types: { 'kanji-to-meaning': 10 },
          pools: {},
        },
      ],
    }
    // Binomial(10, 0.5), P(X >= 5) is about 62%: a coin-flip exam.
    expect(guessPassProbability(pools, 50, () => 0).probability).toBeGreaterThan(0.5)
  })

  it('a demanding single section is already safe', () => {
    const pools: ExamPools = {
      belt: 'belt.ok',
      sections: [
        {
          id: 'vocab',
          source: 'vocab',
          questions: 20,
          options: 4,
          minPct: 70,
          minSteps: 5,
          types: { 'kanji-to-meaning': 20 },
          pools: {},
        },
      ],
    }
    expect(guessPassProbability(pools, 70, () => 0).probability).toBeLessThan(GUESS_PASS_LIMIT)
  })
})
