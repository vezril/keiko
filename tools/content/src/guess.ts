/**
 * The guess-pass check (FR-045, architecture 8.4).
 *
 * An exam a student can pass by tapping at random is not an exam. This
 * computes the exact probability of passing by uniform random guessing and
 * fails any belt above 1%.
 *
 * Exact, by dynamic programming, not a bound: per-question probabilities are
 * heterogeneous (a four-option question is 1/4, ordering seven dojo-kun lines
 * is 1/5040), and passing requires *every* section minimum **and** the overall
 * mark. The architecture records a loose hand bound of about 4e-10 for the
 * white defaults and an exact joint value of about 4.5e-17; this computation
 * is the authority, and the hand figure is never a test expectation.
 *
 * Model caveat, worth keeping in view: real students eliminate implausible
 * distractors, so 1% is a bound on a model, not on a person. What keeps the
 * model honest is the distractor rules (same-category vocabulary, tokens drawn
 * from the other dojo-kun lines).
 */

import type { ExamPools } from './types.ts'

/** The ceiling of a percentage of a count: 70% of 20 is 14, 80% of 38 is 31. */
export function requiredCorrect(questions: number, percent: number): number {
  // Rounded to 9 places first, so 0.7 * 10 = 6.999999999999999 does not
  // become 7 questions of slack.
  return Math.ceil(Number((questions * percent / 100).toFixed(9)))
}

function factorial(n: number): number {
  let result = 1
  for (let index = 2; index <= n; index++) result *= index
  return result
}

/**
 * The chance of guessing one question right.
 *
 * For ordering, the worst case in the section's eligible pool: the fewest
 * steps any drawable ordering question has. After the `minSteps` exclusion
 * that is at least `minSteps`, so a section cannot be weakened by leaving
 * short windows in the bank for lesson practice.
 */
export function guessProbability(
  type: string,
  section: Pick<ExamPools['sections'][number], 'options' | 'minSteps' | 'pools'>,
  stepCountOf: (questionId: string) => number,
): number {
  if (type !== 'ordering') return 1 / Math.max(2, section.options)

  const pool = section.pools['ordering'] ?? []
  const stepCounts = pool.map(stepCountOf).filter((count) => count >= 2)
  const fewest = stepCounts.length > 0 ? Math.min(...stepCounts) : section.minSteps
  return 1 / factorial(Math.max(2, fewest))
}

/**
 * The distribution of "number correct" over `probabilities`, as a
 * Poisson-binomial by DP. `result[k]` is the probability of exactly k right.
 */
export function correctDistribution(probabilities: readonly number[]): number[] {
  let distribution = [1]
  for (const probability of probabilities) {
    const next = new Array<number>(distribution.length + 1).fill(0)
    for (const [correct, mass] of distribution.entries()) {
      next[correct] = (next[correct] ?? 0) + mass * (1 - probability)
      next[correct + 1] = (next[correct + 1] ?? 0) + mass * probability
    }
    distribution = next
  }
  return distribution
}

export interface SectionGuess {
  id: string
  questions: number
  /** Correct answers needed to meet this section's minimum. */
  minimum: number
  /** P(this section alone reaches its minimum). */
  probability: number
  /** The per-question guess probabilities, for the report. */
  perQuestion: Record<string, number>
}

export interface GuessResult {
  belt: string
  sections: SectionGuess[]
  /** Correct answers needed overall. */
  requiredOverall: number
  totalQuestions: number
  /** The exact joint probability: every section minimum AND the overall mark. */
  probability: number
  /** The product of the section probabilities, ignoring the overall mark. */
  sectionProduct: number
}

/**
 * The exact joint guess-pass probability.
 *
 * Sections are independent, so each section's distribution is computed
 * separately, truncated to outcomes that meet its minimum, and the truncated
 * distributions are then convolved while tracking the running total. Anything
 * below a section minimum is dropped rather than carried, which is what makes
 * this the joint probability rather than a product of marginals.
 */
export function guessPassProbability(
  pools: ExamPools,
  passPct: number,
  stepCountOf: (questionId: string) => number,
): GuessResult {
  const sections: SectionGuess[] = []
  // Outcomes that are still alive, keyed by total correct so far.
  let joint = [1]
  let totalQuestions = 0

  for (const section of pools.sections) {
    const probabilities: number[] = []
    const perQuestion: Record<string, number> = {}
    for (const [type, count] of Object.entries(section.types)) {
      if (count <= 0) continue
      const probability = guessProbability(type, section, stepCountOf)
      perQuestion[type] = probability
      for (let index = 0; index < count; index++) probabilities.push(probability)
    }

    const minimum = requiredCorrect(section.questions, section.minPct)
    const distribution = correctDistribution(probabilities)
    const probability = distribution.slice(minimum).reduce((sum, mass) => sum + mass, 0)

    sections.push({ id: section.id, questions: section.questions, minimum, probability, perQuestion })
    totalQuestions += probabilities.length

    // Convolve, keeping only outcomes at or above this section's minimum.
    const next = new Array<number>(joint.length + distribution.length).fill(0)
    for (const [runningTotal, mass] of joint.entries()) {
      if (mass === 0) continue
      for (let correct = minimum; correct < distribution.length; correct++) {
        next[runningTotal + correct] = (next[runningTotal + correct] ?? 0) + mass * (distribution[correct] ?? 0)
      }
    }
    joint = next
  }

  const requiredOverall = requiredCorrect(totalQuestions, passPct)
  const probability = joint.slice(requiredOverall).reduce((sum, mass) => sum + mass, 0)

  return {
    belt: pools.belt,
    sections,
    requiredOverall,
    totalQuestions,
    probability,
    sectionProduct: sections.reduce((product, section) => product * section.probability, 1),
  }
}

/** FR-045: at most 1%. */
export const GUESS_PASS_LIMIT = 0.01

export function formatGuessResult(result: GuessResult): string {
  const lines = [
    `  guess-pass for ${result.belt}: ${result.probability.toExponential(3)} ` +
      `(needs ${result.requiredOverall} of ${result.totalQuestions} and every section minimum)`,
  ]
  for (const section of result.sections) {
    const types = Object.entries(section.perQuestion)
      .map(([type, probability]) => `${type} 1/${Math.round(1 / probability)}`)
      .join(', ')
    lines.push(
      `    ${section.id}: ${section.probability.toExponential(3)} ` +
        `(needs ${section.minimum} of ${section.questions}; ${types})`,
    )
  }
  return lines.join('\n')
}
