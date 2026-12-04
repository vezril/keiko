/**
 * The progress document (architecture 6.4, ADR-0006).
 *
 * One JSON document, identical to the export format, holding everything the
 * app knows about a student. It never contains an identifier, a timestamp
 * finer than a date, or anything about the device (NFR-020): there are no
 * accounts and nothing leaves the device.
 *
 * Module completion is *derived*, never stored, so correcting content cannot
 * leave a module wrongly marked complete.
 */

import { isDateOnly, type DateOnly } from './dates.ts'
import type { ContentPackage } from './content.ts'

export const PROGRESS_SCHEMA_VERSION = 1

/** One item's scheduling state. Exactly the six fields FSRS needs. */
export interface FsrsState {
  /** difficulty */
  d: number
  /** stability */
  s: number
  reps: number
  lapses: number
  /** date of the last review */
  last: DateOnly
  /** date the item is next due */
  due: DateOnly
}

export interface ItemProgress {
  fsrs: FsrsState
  right: number
  wrong: number
  /** The date the lesson containing this item finished. */
  learned: DateOnly
}

export interface ExamProgress {
  attempts: number
  best: number | null
  /** Item IDs (never question IDs) missed in the last failed attempt. */
  needsMissedReview: string[]
  passed: boolean | null
}

/**
 * A session saved mid-way, so closing the app does not throw the work away
 * (FR-015, NFR-050).
 *
 * Written only at a stable point, between questions with no feedback on
 * screen, so a restored session never has an answer half-given. It records
 * enough to rebuild the session exactly: where the presentation got to, what
 * is left to ask, and what has already been answered, which is what keeps the
 * recap score and the requeue-once rule honest across a restart.
 *
 * `contentVersion` is the guard. Question IDs only mean anything within one
 * compiled package, so a snapshot from a different one is discarded rather
 * than misread (architecture 6.4). Nothing is lost by that: answers are saved
 * as they are given, and only the position in the session goes.
 */
export interface SessionSnapshot {
  kind: 'lesson' | 'review' | 'missed-review'
  /** The lesson being studied, or null for a review. */
  lessonId: string | null
  contentVersion: string
  /** How many new items have been presented (FR-011). */
  presented: number
  /** Remaining question IDs, in order. */
  queue: string[]
  /** Questions already asked once, so a requeue is not counted as a first try. */
  seen: string[]
  /** Questions already requeued, so each requeues at most once. */
  requeued: string[]
  answers: SnapshotAnswer[]
}

export interface SnapshotAnswer {
  questionId: string
  gradedItem: string | null
  correct: boolean
  first: boolean
}

/** @deprecated Use {@link SessionSnapshot}. Kept so the field names read clearly. */
export type LessonSnapshot = SessionSnapshot
export type ReviewSnapshot = SessionSnapshot

export interface Progress {
  format: 'keiko-progress'
  schemaVersion: number
  contentVersion: string
  currentBelt: string
  /** Belt ID -> the date it was graduated, or null. */
  graduated: Record<string, DateOnly | null>
  items: Record<string, ItemProgress>
  exam: Record<string, ExamProgress>
  inProgress: { lesson: LessonSnapshot | null; review: ReviewSnapshot | null }
  settings: { streak: boolean; sessionSize: number }
}

export const DEFAULT_SESSION_SIZE = 20

export function emptyProgress(pkg: ContentPackage): Progress {
  const firstBelt = Object.values(pkg.belts).sort((a, b) => a.order - b.order)[0]
  return {
    format: 'keiko-progress',
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    contentVersion: pkg.contentVersion,
    currentBelt: firstBelt?.id ?? 'belt.white',
    graduated: {},
    items: {},
    exam: {},
    inProgress: { lesson: null, review: null },
    settings: { streak: false, sessionSize: DEFAULT_SESSION_SIZE },
  }
}

// ---------------------------------------------------------------------------
// Parsing and migration
// ---------------------------------------------------------------------------

export class ProgressTooNewError extends Error {
  constructor(readonly found: number) {
    super(
      `This progress was written by a newer version of Keiko (schema ${found}, this app reads ${PROGRESS_SCHEMA_VERSION}). ` +
        'It was left untouched. Update the app to open it.',
    )
    this.name = 'ProgressTooNewError'
  }
}

export class ProgressInvalidError extends Error {
  constructor(reason: string) {
    super(`This file is not Keiko progress: ${reason}`)
    this.name = 'ProgressInvalidError'
  }
}

/**
 * Migrate a document through the `N` to `N+1` chain. There is only one schema
 * version so far, so the chain is empty; the structure is here because adding
 * version 2 must be a one-entry change, not a refactor.
 */
const MIGRATIONS: Record<number, (document: Record<string, unknown>) => Record<string, unknown>> = {}

/**
 * Read a progress document from untrusted JSON: a localStorage value that may
 * predate the current app, or a file the student picked for import.
 *
 * Refuses a document newer than the app rather than downgrading it, so a
 * rollback can never corrupt progress (architecture 6.5).
 */
export function parseProgress(value: unknown): Progress {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ProgressInvalidError('not a JSON object')
  }
  let document = { ...(value as Record<string, unknown>) }

  if (document.format !== 'keiko-progress') {
    throw new ProgressInvalidError('the "format" field is not "keiko-progress"')
  }
  const version = document.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new ProgressInvalidError('the "schemaVersion" field is missing or not a whole number')
  }
  if (version > PROGRESS_SCHEMA_VERSION) throw new ProgressTooNewError(version)

  for (let from = version; from < PROGRESS_SCHEMA_VERSION; from++) {
    const migrate = MIGRATIONS[from]
    if (migrate === undefined) throw new ProgressInvalidError(`no migration from schema ${from} to ${from + 1}`)
    document = migrate(document)
    document.schemaVersion = from + 1
  }

  return normalise(document)
}

/**
 * Read a saved session, or nothing if it is not one.
 *
 * A snapshot is a convenience, never a source of truth: every answer it
 * describes has already been applied to `items`. So anything malformed is
 * dropped silently rather than repaired, and the student simply starts the
 * session again.
 */
function parseSnapshot(value: unknown): SessionSnapshot | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Partial<SessionSnapshot>
  if (record.kind !== 'lesson' && record.kind !== 'review' && record.kind !== 'missed-review') return null
  if (typeof record.contentVersion !== 'string') return null
  if (!Array.isArray(record.queue) || !record.queue.every((id) => typeof id === 'string')) return null
  if (record.kind === 'lesson' && typeof record.lessonId !== 'string') return null

  const answers: SnapshotAnswer[] = Array.isArray(record.answers)
    ? record.answers.filter(
        (answer): answer is SnapshotAnswer =>
          answer !== null &&
          typeof answer === 'object' &&
          typeof (answer as SnapshotAnswer).questionId === 'string' &&
          typeof (answer as SnapshotAnswer).correct === 'boolean',
      )
    : []

  const strings = (input: unknown): string[] =>
    Array.isArray(input) ? input.filter((entry): entry is string => typeof entry === 'string') : []

  return {
    kind: record.kind,
    lessonId: typeof record.lessonId === 'string' ? record.lessonId : null,
    contentVersion: record.contentVersion,
    presented: typeof record.presented === 'number' && record.presented >= 0 ? Math.floor(record.presented) : 0,
    queue: record.queue,
    seen: strings(record.seen),
    requeued: strings(record.requeued),
    answers,
  }
}

/**
 * Fill in anything missing and drop anything malformed, so the rest of the app
 * can treat a Progress as total. A corrupt item record is dropped rather than
 * crashing the app: losing one item's history beats losing the whole document.
 */
function normalise(document: Record<string, unknown>): Progress {
  const items: Record<string, ItemProgress> = {}
  for (const [id, value] of Object.entries((document.items as Record<string, unknown>) ?? {})) {
    const record = value as Partial<ItemProgress>
    const fsrs = record.fsrs as Partial<FsrsState> | undefined
    if (
      fsrs === undefined ||
      typeof fsrs.d !== 'number' ||
      typeof fsrs.s !== 'number' ||
      !isDateOnly(fsrs.last) ||
      !isDateOnly(fsrs.due) ||
      !isDateOnly(record.learned)
    ) {
      continue
    }
    items[id] = {
      fsrs: {
        d: fsrs.d,
        s: fsrs.s,
        reps: typeof fsrs.reps === 'number' ? fsrs.reps : 0,
        lapses: typeof fsrs.lapses === 'number' ? fsrs.lapses : 0,
        last: fsrs.last,
        due: fsrs.due,
      },
      right: typeof record.right === 'number' ? record.right : 0,
      wrong: typeof record.wrong === 'number' ? record.wrong : 0,
      learned: record.learned,
    }
  }

  const exam: Record<string, ExamProgress> = {}
  for (const [id, value] of Object.entries((document.exam as Record<string, unknown>) ?? {})) {
    const record = value as Partial<ExamProgress>
    exam[id] = {
      attempts: typeof record.attempts === 'number' ? record.attempts : 0,
      best: typeof record.best === 'number' ? record.best : null,
      needsMissedReview: Array.isArray(record.needsMissedReview)
        ? record.needsMissedReview.filter((entry): entry is string => typeof entry === 'string')
        : [],
      passed: typeof record.passed === 'boolean' ? record.passed : null,
    }
  }

  const graduated: Record<string, DateOnly | null> = {}
  for (const [id, value] of Object.entries((document.graduated as Record<string, unknown>) ?? {})) {
    graduated[id] = isDateOnly(value) ? value : null
  }

  const settings = (document.settings as Record<string, unknown>) ?? {}
  const inProgress = (document.inProgress as Record<string, unknown>) ?? {}

  return {
    format: 'keiko-progress',
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    contentVersion: typeof document.contentVersion === 'string' ? document.contentVersion : '',
    currentBelt: typeof document.currentBelt === 'string' ? document.currentBelt : 'belt.white',
    graduated,
    items,
    exam,
    inProgress: {
      lesson: parseSnapshot(inProgress.lesson),
      review: parseSnapshot(inProgress.review),
    },
    settings: {
      streak: settings.streak === true,
      sessionSize:
        typeof settings.sessionSize === 'number' && settings.sessionSize > 0
          ? Math.floor(settings.sessionSize)
          : DEFAULT_SESSION_SIZE,
    },
  }
}

// ---------------------------------------------------------------------------
// Content migration
// ---------------------------------------------------------------------------

export interface ContentMigrationReport {
  moved: Array<{ from: string; to: string }>
  dropped: string[]
  discardedSnapshots: boolean
}

/**
 * Reconcile progress with a changed content package (architecture 6.5, FR-062).
 *
 * An unknown item ID is looked up in the retired map: with a `replacedBy` the
 * record moves, otherwise it is dropped from review without error. New items
 * simply start unlearned, which makes their module incomplete again, but
 * graduation is never reversed (FR-047).
 */
export function migrateToContent(progress: Progress, pkg: ContentPackage): {
  progress: Progress
  report: ContentMigrationReport
} {
  const report: ContentMigrationReport = { moved: [], dropped: [], discardedSnapshots: false }
  if (progress.contentVersion === pkg.contentVersion) return { progress, report }

  const items: Record<string, ItemProgress> = {}
  const resolve = (id: string): string | null => {
    if (pkg.items[id] !== undefined) return id
    const retired = pkg.retired[id]
    if (retired?.replacedBy !== undefined && pkg.items[retired.replacedBy] !== undefined) return retired.replacedBy
    return null
  }

  for (const [id, record] of Object.entries(progress.items)) {
    const target = resolve(id)
    if (target === null) {
      report.dropped.push(id)
      continue
    }
    if (target !== id) report.moved.push({ from: id, to: target })
    const existing = items[target]
    // On a merge keep the record with the higher stability: it represents the
    // better-learned history of the two.
    items[target] = existing === undefined || record.fsrs.s > existing.fsrs.s ? record : existing
  }

  const exam: Record<string, ExamProgress> = {}
  for (const [beltId, record] of Object.entries(progress.exam)) {
    const mapped: string[] = []
    for (const id of record.needsMissedReview) {
      const target = resolve(id)
      if (target !== null && !mapped.includes(target)) mapped.push(target)
    }
    exam[beltId] = { ...record, needsMissedReview: mapped }
  }

  // Snapshots record question IDs for one content version only.
  const hadSnapshot = progress.inProgress.lesson !== null || progress.inProgress.review !== null
  if (hadSnapshot) report.discardedSnapshots = true

  return {
    progress: {
      ...progress,
      contentVersion: pkg.contentVersion,
      items,
      exam,
      inProgress: { lesson: null, review: null },
    },
    report,
  }
}

// ---------------------------------------------------------------------------
// Derived views
// ---------------------------------------------------------------------------

export function isLearned(progress: Progress, itemId: string): boolean {
  return progress.items[itemId] !== undefined
}

/** A module is complete when every item in it is learned (never stored). */
export function isModuleComplete(progress: Progress, pkg: ContentPackage, moduleId: string): boolean {
  const module = pkg.modules[moduleId]
  if (module === undefined || module.items.length === 0) return false
  return module.items.every((itemId) => isLearned(progress, itemId))
}

export function moduleLearnedCount(progress: Progress, pkg: ContentPackage, moduleId: string): number {
  const module = pkg.modules[moduleId]
  if (module === undefined) return 0
  return module.items.filter((itemId) => isLearned(progress, itemId)).length
}

/**
 * Modules unlock in order (FR-016): the first module is always open, and each
 * later one opens when the one before it is complete.
 */
export function isModuleUnlocked(progress: Progress, pkg: ContentPackage, moduleId: string): boolean {
  const belt = pkg.modules[moduleId]?.belt
  if (belt === undefined) return false
  const ordered = (pkg.belts[belt]?.modules ?? [])
    .map((id) => pkg.modules[id])
    .filter((module) => module !== undefined)
    .sort((a, b) => a!.position - b!.position)
  const position = ordered.findIndex((module) => module!.id === moduleId)
  if (position <= 0) return position === 0
  return isModuleComplete(progress, pkg, ordered[position - 1]!.id)
}

/** The next lesson to study in a module, or null when the module is done. */
export function nextLessonOf(progress: Progress, pkg: ContentPackage, moduleId: string): string | null {
  const module = pkg.modules[moduleId]
  if (module === undefined) return null
  const lessons = module.lessons
    .map((id) => pkg.lessons[id])
    .filter((lesson) => lesson !== undefined)
    .sort((a, b) => a!.index - b!.index)
  for (const lesson of lessons) {
    if (!lesson!.items.every((itemId) => isLearned(progress, itemId))) return lesson!.id
  }
  return null
}

export function beltComplete(progress: Progress, pkg: ContentPackage, beltId: string): boolean {
  const modules = pkg.belts[beltId]?.modules ?? []
  if (modules.length === 0) return false
  return modules.every((moduleId) => isModuleComplete(progress, pkg, moduleId))
}

export interface BeltProgressSummary
{
  beltId: string
  learned: number
  total: number
  modulesComplete: number
  modulesTotal: number
}

export function beltSummary(progress: Progress, pkg: ContentPackage, beltId: string): BeltProgressSummary {
  const moduleIds = pkg.belts[beltId]?.modules ?? []
  const itemIds = moduleIds.flatMap((id) => pkg.modules[id]?.items ?? [])
  return {
    beltId,
    learned: itemIds.filter((itemId) => isLearned(progress, itemId)).length,
    total: itemIds.length,
    modulesComplete: moduleIds.filter((id) => isModuleComplete(progress, pkg, id)).length,
    modulesTotal: moduleIds.length,
  }
}
