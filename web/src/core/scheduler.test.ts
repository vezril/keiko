/**
 * The scheduler's contract, run against the real pinned library.
 *
 * These are the conformance properties of ADR-0005 and architecture 7.3. They
 * exist because the library's defaults are wrong for Keiko in ways that are
 * silent: FSRS-7 schedules in seconds, short-term scheduling schedules in
 * minutes, and the progress document can only hold dates. A failure here
 * means the configuration is wrong, and the wrapper deliberately does not
 * clamp or repair.
 */

import { beforeAll, describe, expect, it } from 'vitest'
import { createScheduler, initialState, type Scheduler } from './scheduler.ts'
import { daysBetween } from './dates.ts'
import type { SrsSettings } from './content.ts'
import type { FsrsState } from './progress.ts'

const SRS: SrsSettings = {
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

let scheduler: Scheduler

beforeAll(async () => {
  scheduler = await createScheduler(SRS)
})

// Traces: FR-031 (the scheduling rules), FR-030 (items enter the pool with an
// initial state).
describe('whole-day intervals (architecture 7.1)', () => {
  it('schedules a new card graded Good at least one day out', () => {
    const state = scheduler.schedule(null, 'good', '2026-01-01')
    expect(daysBetween(state.last, state.due)).toBeGreaterThanOrEqual(1)
  })

  it('schedules a new card graded Again at least one day out', () => {
    // This is the case FSRS-7 gets wrong, scheduling three seconds out.
    const state = scheduler.schedule(null, 'again', '2026-01-01')
    expect(daysBetween(state.last, state.due)).toBeGreaterThanOrEqual(1)
  })

  it('only ever produces whole-day due dates', () => {
    let state = scheduler.schedule(null, 'good', '2026-01-01')
    const grades: Array<'again' | 'good'> = ['good', 'again', 'good', 'good', 'again', 'again', 'good', 'good']
    for (const grade of grades) {
      state = scheduler.schedule(state, grade, state.due)
      expect(state.due).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(daysBetween(state.last, state.due)).toBeGreaterThanOrEqual(1)
    }
  })

  it('never exceeds the configured maximum interval', () => {
    let state = scheduler.schedule(null, 'good', '2026-01-01')
    for (let index = 0; index < 20; index++) {
      state = scheduler.schedule(state, 'good', state.due)
      expect(daysBetween(state.last, state.due)).toBeLessThanOrEqual(SRS.maximumInterval)
    }
  })
})

describe('the wrong-answer rule (FR-031 AC2, architecture 7.3)', () => {
  it('never gives a longer interval than the previous one, and shorter above a day', () => {
    let state = scheduler.schedule(null, 'good', '2026-01-01')
    for (let index = 0; index < 8; index++) {
      const previousInterval = daysBetween(state.last, state.due)
      const wrong = scheduler.schedule(state, 'again', state.due)
      const wrongInterval = daysBetween(wrong.last, wrong.due)

      expect(wrongInterval).toBeLessThanOrEqual(previousInterval)
      if (previousInterval > 1) {
        // Equality is only allowed at a 1-day interval, where "shorter"
        // cannot exist in whole days.
        expect(wrongInterval).toBeLessThan(previousInterval)
      }
      state = scheduler.schedule(state, 'good', state.due)
    }
  })

  it('never gives a longer interval than a correct answer from the same state', () => {
    let state = scheduler.schedule(null, 'good', '2026-01-01')
    for (let index = 0; index < 8; index++) {
      const right = scheduler.schedule(state, 'good', state.due)
      const wrong = scheduler.schedule(state, 'again', state.due)
      expect(daysBetween(wrong.last, wrong.due)).toBeLessThanOrEqual(daysBetween(right.last, right.due))
      state = right
    }
  })

  it('counts a lapse', () => {
    const first = scheduler.schedule(null, 'good', '2026-01-01')
    expect(first.lapses).toBe(0)
    const lapsed = scheduler.schedule(first, 'again', first.due)
    expect(lapsed.lapses).toBe(1)
  })
})

describe('determinism (NFR, ADR-0007)', () => {
  it('gives identical results for identical inputs', () => {
    const a = scheduler.schedule(null, 'good', '2026-03-01')
    const b = scheduler.schedule(null, 'good', '2026-03-01')
    expect(b).toEqual(a)
  })

  it('replays a whole sequence identically', () => {
    const run = (): FsrsState[] => {
      const trail: FsrsState[] = []
      let state = scheduler.schedule(null, 'good', '2026-01-01')
      trail.push(state)
      for (const grade of ['good', 'again', 'good', 'good', 'again'] as const) {
        state = scheduler.schedule(state, grade, state.due)
        trail.push(state)
      }
      return trail
    }
    expect(run()).toEqual(run())
  })

  it('stores nothing but the six fields, so no identifier can leak in', () => {
    const state = scheduler.schedule(null, 'good', '2026-01-01')
    expect(Object.keys(state).sort()).toEqual(['d', 'due', 'last', 'lapses', 'reps', 's'].sort())
  })
})

describe('round-tripping through stored state (ADR-0006)', () => {
  it('reproduces the same schedule from the six stored fields alone', () => {
    // Replaying from a JSON round-trip must match replaying in memory: this is
    // what proves the minimal progress schema is sufficient.
    const grades = ['good', 'again', 'good', 'good', 'again', 'again', 'good'] as const

    let live = scheduler.schedule(null, 'good', '2026-01-01')
    let stored: FsrsState = JSON.parse(JSON.stringify(live)) as FsrsState

    for (const grade of grades) {
      live = scheduler.schedule(live, grade, live.due)
      stored = scheduler.schedule(JSON.parse(JSON.stringify(stored)) as FsrsState, grade, stored.due)
      expect(stored.due).toBe(live.due)
      expect(stored.s).toBeCloseTo(live.s, 9)
      expect(stored.d).toBeCloseTo(live.d, 9)
      expect(stored.reps).toBe(live.reps)
      expect(stored.lapses).toBe(live.lapses)
    }
  })
})

describe('initial state (architecture 7.3)', () => {
  it('is a new card graded Good on the learned date', () => {
    expect(initialState(scheduler, '2026-01-01')).toEqual(scheduler.schedule(null, 'good', '2026-01-01'))
  })

  it('records the learned date as the last review', () => {
    expect(initialState(scheduler, '2026-02-14').last).toBe('2026-02-14')
  })
})

describe('refusing a misconfiguration', () => {
  it('refuses short-term scheduling, which would schedule in minutes', async () => {
    await expect(createScheduler({ ...SRS, enableShortTerm: true })).rejects.toThrow(/whole-day/)
  })

  it('refuses learning steps', async () => {
    await expect(createScheduler({ ...SRS, learningSteps: ['1m'] })).rejects.toThrow(/whole-day/)
  })

  it('refuses fuzz, which would break reproducibility', async () => {
    await expect(createScheduler({ ...SRS, enableFuzz: true })).rejects.toThrow(/reproducible/)
  })

  it('refuses another algorithm', async () => {
    await expect(
      createScheduler({ ...SRS, algorithm: 'fsrs-5' as SrsSettings['algorithm'] }),
    ).rejects.toThrow(/unsupported/)
  })
})
