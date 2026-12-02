/**
 * The FSRS wrapper (ADR-0005, architecture 7.2).
 *
 * The rest of the app only ever sees `schedule(state | null, grade, today)`.
 * Every library-specific name lives here, so a library rename, a version bump
 * or a swap to SM-2 is a one-file change.
 *
 * Three things this file exists to guarantee, all verified against
 * ts-fsrs 6.0.1 and all of which the library gets wrong by default:
 *
 *  1. FSRS-6, not the library default of FSRS-7. Under FSRS-7 a first `Again`
 *     is scheduled three seconds out, which cannot be stored as a date.
 *  2. Whole-day intervals: short-term scheduling off and both step lists
 *     empty. The library defaults `enableShortTerm` to true with 1m/10m steps.
 *  3. Nothing from the library's card is persisted except the six fields of
 *     `FsrsState`. Its `cardId` is a random UUID: storing it would put a
 *     random identifier in the progress document (NFR-020) and make results
 *     irreproducible.
 */

import { DefaultScheduler, Rating, State } from 'ts-fsrs'
import { fromScheduler, toUtcMidnight, type DateOnly } from './dates.ts'
import type { FsrsState } from './progress.ts'
import type { SrsSettings } from './content.ts'

export type Grade = 'again' | 'good'

/** The pure scheduling function the app depends on. */
export interface Scheduler {
  schedule(state: FsrsState | null, grade: Grade, on: DateOnly): FsrsState
}

/**
 * The slice of the library's surface Keiko actually uses.
 *
 * Declared here rather than imported because the library's own card types are
 * deeply generic over a scheduler "env", and differ between the `newCard`
 * output and the `review` input (the latter requires `stabilityFast`, an
 * FSRS-7 field the former does not produce). Describing the two calls we make
 * is clearer than threading those generics, and `scheduler.test.ts` pins the
 * real runtime behaviour so this description cannot drift unnoticed.
 */
interface LibraryCard {
  stability: number
  difficulty: number
  reps: number
  lapses: number
  state: number
  dueAt: Date
  lastReviewAt: Date | null
  scheduledDays: number
  learningStep: number
  scheduleStatus: string
  cardId: string | number
  /** FSRS-7 only. FSRS-6 neither reads nor emits it. */
  stabilityFast?: number
}

interface LibrarySchedulerShape {
  newCard(input: { now: Date }): LibraryCard
  review(input: { card: LibraryCard; grade: number; now: Date }): { card: LibraryCard }
}

/**
 * Build the scheduler from the package's pinned settings.
 *
 * Asynchronous because `DefaultScheduler()` is; the shell awaits this once at
 * startup and injects the result, so every later call is synchronous.
 */
export async function createScheduler(srs: SrsSettings): Promise<Scheduler> {
  if (srs.algorithm !== 'fsrs-6') {
    throw new Error(`unsupported SRS algorithm "${srs.algorithm}"`)
  }
  if (srs.enableShortTerm !== false || srs.learningSteps.length > 0 || srs.relearningSteps.length > 0) {
    // Refuse rather than silently schedule in minutes: the progress document
    // stores dates, so a sub-day due date would round into nonsense.
    throw new Error('Keiko requires whole-day scheduling: enableShortTerm false and no learning steps')
  }
  if (srs.enableFuzz !== false) {
    throw new Error('Keiko requires enableFuzz false, so scheduling is reproducible')
  }

  const library = (await DefaultScheduler({
    version: 'FSRS-6',
    weights: srs.weights,
    desiredRetention: srs.requestRetention,
    maximumInterval: srs.maximumInterval,
    enableShortTerm: false,
    learningSteps: [],
    relearningSteps: [],
    enableFuzz: false,
  })) as unknown as LibrarySchedulerShape

  return new FsrsScheduler(library)
}

class FsrsScheduler implements Scheduler {
  constructor(private readonly library: LibrarySchedulerShape) {}

  schedule(state: FsrsState | null, grade: Grade, on: DateOnly): FsrsState {
    const now = toUtcMidnight(on)
    const card = state === null ? this.library.newCard({ now }) : toCard(state)
    const result = this.library.review({
      card,
      grade: grade === 'again' ? Rating.Again : Rating.Good,
      now,
    })
    return fromCard(result.card, on)
  }
}

/**
 * Rebuild a library card from the six stored fields.
 *
 * Verified exact: replaying a grade sequence from these six fields alone gives
 * identical stability, difficulty and due dates to carrying the library's own
 * card object through, which is what lets the progress document stay as small
 * as ADR-0006 specifies.
 *
 * `state` is always Review once an item has been answered, because empty
 * relearning steps mean a lapse never enters a Relearning state.
 */
function toCard(state: FsrsState): LibraryCard {
  const scheduledDays = Math.max(
    0,
    Math.round((toUtcMidnight(state.due).getTime() - toUtcMidnight(state.last).getTime()) / 86_400_000),
  )
  return {
    stability: state.s,
    difficulty: state.d,
    reps: state.reps,
    lapses: state.lapses,
    state: state.reps === 0 ? State.New : State.Review,
    dueAt: toUtcMidnight(state.due),
    lastReviewAt: toUtcMidnight(state.last),
    scheduledDays,
    learningStep: 0,
    scheduleStatus: state.reps === 0 ? 'new' : 'review',
    // Ignored by FSRS-6: verified that every value from 0 to 999 gives
    // identical results. Present only to satisfy the review input shape.
    stabilityFast: 0,
    cardId: 'keiko',
  }
}

function fromCard(card: LibraryCard, on: DateOnly): FsrsState {
  return {
    d: card.difficulty,
    s: card.stability,
    reps: card.reps,
    lapses: card.lapses,
    last: on,
    due: fromScheduler(card.dueAt),
  }
}

/**
 * The initial state of a newly learned item (architecture 7.3): a new card
 * graded Good on its learned date. How the student answered during the lesson
 * is deliberately ignored, because lesson practice requeues until right and so
 * carries almost no signal.
 */
export function initialState(scheduler: Scheduler, learnedOn: DateOnly): FsrsState {
  return scheduler.schedule(null, 'good', learnedOn)
}
