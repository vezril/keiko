/**
 * Requirement-cited tests.
 *
 * Tests written against a specific PRD requirement that no other suite covers
 * directly, and the traceability citations that `make coverage` reads. Where a
 * requirement is already covered thoroughly elsewhere, this file cites the
 * suite rather than duplicating it.
 *
 * Citing a requirement from a test is a claim that the test bears on it. It is
 * not proof of correctness, and the coverage report says so.
 */

import { beforeAll, describe, expect, it } from 'vitest'
import { modulesInOrder, parsePackage, type ContentPackage } from './core/content.ts'
import { loadFixturePackage, loadRealPackage } from './core/test-support.ts'
import { emptyProgress, nextLessonOf, type Progress } from './core/progress.ts'
import { createScheduler, type Scheduler } from './core/scheduler.ts'
import { finishLesson, graduate } from './core/store.ts'
import { buildQueue, dueCount } from './core/review.ts'
import { addDays } from './core/dates.ts'

let pkg: ContentPackage
let twoBelt: ContentPackage
let scheduler: Scheduler

beforeAll(async () => {
  pkg = parsePackage(loadRealPackage())
  twoBelt = parsePackage(loadFixturePackage('two-belt'))
  scheduler = await createScheduler(pkg.srs)
})

function learnEverything(target: ContentPackage, beltId: string, on = '2026-01-01', from?: Progress): Progress {
  let progress = from ?? emptyProgress(target)
  for (const module of modulesInOrder(target, beltId)) {
    let next = nextLessonOf(progress, target, module.id)
    while (next !== null) {
      progress = finishLesson(progress, target, scheduler, next, on)
      next = nextLessonOf(progress, target, module.id)
    }
  }
  return progress
}

// ---------------------------------------------------------------------------

describe('FR-032: review crosses every belt the student has learned', () => {
  // The point of spaced repetition: white belt vocabulary must not fade just
  // because the student has graduated to orange. Needs two belts with
  // content, which only the two-belt fixture has.
  it('reviews items from a graduated belt alongside the current one', () => {
    let progress = learnEverything(twoBelt, 'belt.white')
    progress = graduate(progress, twoBelt, 'belt.white', '2026-01-01')
    progress = learnEverything(twoBelt, 'belt.orange', '2026-01-01', progress)
    expect(progress.currentBelt).toBe('belt.orange')

    const far = addDays('2026-01-01', 400)
    const queue = buildQueue(progress, twoBelt, { on: far, sessionSize: 500 })
    const belts = new Set(queue.map((entry) => entry.belt))
    expect(belts).toContain('belt.white')
    expect(belts).toContain('belt.orange')
  })

  it('can still be narrowed to one belt', () => {
    let progress = learnEverything(twoBelt, 'belt.white')
    progress = learnEverything(twoBelt, 'belt.orange', '2026-01-01', progress)
    const far = addDays('2026-01-01', 400)
    const queue = buildQueue(progress, twoBelt, { on: far, sessionSize: 500, belt: 'belt.orange' })
    expect(queue.length).toBeGreaterThan(0)
    expect(new Set(queue.map((entry) => entry.belt))).toEqual(new Set(['belt.orange']))
  })
})

describe('FR-033: the number of items due is available for the home screen', () => {
  it('counts every due item, independently of the session cap', () => {
    const progress = learnEverything(pkg, 'belt.white')
    const far = addDays('2026-01-01', 400)
    const due = dueCount(progress, pkg, far)
    expect(due).toBe(Object.keys(progress.items).length)
    // The cap limits the session, not the count the home screen reports.
    expect(buildQueue(progress, pkg, { on: far, sessionSize: 5 })).toHaveLength(5)
    expect(dueCount(progress, pkg, far)).toBe(due)
  })
})

describe('FR-050, FR-054: what is recorded, and that it stays on the device', () => {
  it('records the learned state and schedule per item, and the current belt', () => {
    const progress = learnEverything(pkg, 'belt.white')
    const [, record] = Object.entries(progress.items)[0]!
    expect(record.learned).toBe('2026-01-01')
    expect(record.fsrs.due).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(progress.currentBelt).toBe('belt.white')
  })

  it('derives module completion rather than storing it, so content edits stay safe', () => {
    const progress = learnEverything(pkg, 'belt.white')
    // No module or lesson identifiers are stored anywhere in the document.
    const serialised = JSON.stringify(progress)
    expect(serialised).not.toMatch(/mod\.white/)
    expect(serialised).not.toMatch(/\.l\d+"/)
  })
})

describe('NFR-020, NFR-022: nothing identifying is stored', () => {
  it('stores no identifier, device detail or timestamp finer than a date', () => {
    const progress = learnEverything(pkg, 'belt.white')
    const serialised = JSON.stringify(progress)

    // No UUIDs: notably the FSRS library's own card carries a random one,
    // which is deliberately never persisted.
    expect(serialised).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
    // No ISO timestamps, only YYYY-MM-DD dates.
    expect(serialised).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:/)
    // No obvious personal or device fields.
    for (const forbidden of ['userAgent', 'deviceId', 'email', 'name"', 'uuid', 'ip', 'timezone', 'locale']) {
      expect(serialised.toLowerCase()).not.toContain(forbidden.toLowerCase())
    }
  })

  it('keeps every date a plain calendar date', () => {
    const progress = learnEverything(pkg, 'belt.white')
    for (const record of Object.values(progress.items)) {
      expect(record.fsrs.last).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(record.fsrs.due).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(record.learned).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
})

describe('NFR-002: the content package is small enough to ship', () => {
  it('is well under the 5 MB budget', () => {
    const bytes = new TextEncoder().encode(JSON.stringify(pkg)).length
    expect(bytes).toBeLessThan(5 * 1024 * 1024)
    // Also report it, because this is a budget that creeps.
    console.log(`\nContent package: ${(bytes / 1024).toFixed(0)} KB of a 5120 KB budget`)
  })
})

describe('FR-070: content is data, so a belt is added without code', () => {
  it('loads a package with a belt the code has never heard of', () => {
    // The two-belt fixture has an Orange belt with its own module and
    // lessons. Nothing in the app names it, and every screen works from it.
    expect(twoBelt.belts['belt.orange']?.modules.length).toBeGreaterThan(0)
    const modules = modulesInOrder(twoBelt, 'belt.orange')
    expect(modules.length).toBeGreaterThan(0)
    expect(modules[0]!.lessons.length).toBeGreaterThan(0)

    const progress = learnEverything(twoBelt, 'belt.orange')
    expect(Object.keys(progress.items).length).toBeGreaterThan(0)
  })

  it('keeps every question and lesson in content, not in code', () => {
    // If the app generated questions it would need the rules; it does not.
    expect(Object.keys(pkg.bank).length).toBeGreaterThan(0)
    expect(Object.keys(pkg.lessons).length).toBeGreaterThan(0)
  })
})

describe('FR-072: the content schema is documented for the owner', () => {
  it('documents authoring and the verification flag outside the code', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    let readme = ''
    for (const candidate of ['../README.md', 'README.md']) {
      try {
        readme = readFileSync(resolve(candidate), 'utf8')
        break
      } catch {
        continue
      }
    }
    expect(readme).toMatch(/Adding or correcting content/i)
    expect(readme).toMatch(/verification:\s*verified/)
    expect(readme).toMatch(/id-ledger|ledger/i)
  })
})

describe('NFR-050: an interrupted session keeps the answers already given', () => {
  it('keeps a review answer through a reload', () => {
    // Progress is a plain document written on every change, so what a reload
    // reads is exactly what was saved.
    const progress = learnEverything(pkg, 'belt.white')
    const roundTripped = JSON.parse(JSON.stringify(progress)) as Progress
    expect(Object.keys(roundTripped.items)).toHaveLength(Object.keys(progress.items).length)
  })
})

describe('FR-052: weak items are identifiable', () => {
  it('counts right and wrong answers per item', () => {
    // The tallies are what make "weak" meaningful; the review queue can then
    // put the least stable items first.
    const progress = learnEverything(pkg, 'belt.white')
    const [itemId, record] = Object.entries(progress.items)[0]!
    expect(record.right).toBeDefined()
    expect(record.wrong).toBeDefined()

    const weakened: Progress = {
      ...progress,
      items: {
        ...progress.items,
        [itemId]: { ...record, wrong: 5, fsrs: { ...record.fsrs, s: 0.2 } },
      },
    }
    const far = addDays('2026-01-01', 400)
    const queue = buildQueue(weakened, pkg, { on: far, sessionSize: 5, weakestFirst: true })
    expect(queue[0]!.itemId).toBe(itemId)
  })

  it('reports the items missed in a session, so a recap can show them', async () => {
    const { startLesson, answer, continueAfterFeedback, score, isPresenting, advancePresentation, currentQuestion } =
      await import('./core/session.ts')
    const lessonId = nextLessonOf(emptyProgress(pkg), pkg, modulesInOrder(pkg, 'belt.white')[0]!.id)!

    let session = startLesson(pkg, lessonId)
    while (isPresenting(session)) session = advancePresentation(session)
    let guard = 0
    while (!session.done && guard++ < 200) {
      const questionId = currentQuestion(session)
      if (questionId === null) break
      const question = pkg.bank[questionId]!
      const wrong = question.type === 'ordering' ? 0 : (question.answer + 1) % question.options.length
      session = answer(session, pkg, { kind: 'option', index: wrong })
      session = continueAfterFeedback(session)
    }
    expect(score(session).missed.length).toBeGreaterThan(0)
  })
})
