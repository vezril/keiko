/**
 * The home screen: where you stand, what is due, what to study next
 * (FR-050 to FR-052).
 */

import type { ContentPackage } from '../core/content.ts'
import { modulesInOrder } from '../core/content.ts'
import type { Progress, SessionSnapshot } from '../core/progress.ts'
import { snapshotRemaining } from '../core/session.ts'
import {
  beltSummary,
  isModuleComplete,
  isModuleUnlocked,
  moduleLearnedCount,
  nextLessonOf,
} from '../core/progress.ts'
import { dueCount, learnedCount, nextDueDate } from '../core/review.ts'
import { daysBetween, type DateOnly } from '../core/dates.ts'
import { examAvailability } from '../core/exam.ts'

interface Props {
  pkg: ContentPackage
  progress: Progress
  today: DateOnly
  onStartLesson(lessonId: string): void
  onStartReview(options: { belt?: string; includeNotDue?: boolean }): void
  onStartExam(attempt: number): void
  onStartMissedReview(): void
  onResume(slot: 'lesson' | 'review'): void
  onOpenSettings(): void
}

export function Home({
  pkg,
  progress,
  today,
  onStartLesson,
  onStartReview,
  onStartExam,
  onStartMissedReview,
  onResume,
  onOpenSettings,
}: Props) {
  const beltId = progress.currentBelt
  const belt = pkg.belts[beltId]
  const summary = beltSummary(progress, pkg, beltId)
  const due = dueCount(progress, pkg, today)
  const learned = learnedCount(progress, pkg)
  const nextDue = nextDueDate(progress, pkg)
  const modules = modulesInOrder(pkg, beltId)

  return (
    <main className="home">
      <header className="home-header">
        <div>
          <p className="eyebrow">Keiko</p>
          <h1>{belt?.name.en ?? 'Your belt'}</h1>
        </div>
        <button type="button" className="quiet" onClick={onOpenSettings} data-testid="open-settings">
          Settings
        </button>
      </header>

      <ResumeCard pkg={pkg} progress={progress} onResume={onResume} />

      <section className="card belt-progress" aria-labelledby="belt-progress-heading">
        <h2 id="belt-progress-heading" className="card-label">
          Progress
        </h2>
        <p className="big">
          {summary.learned} <span className="of">of {summary.total} learned</span>
        </p>
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={summary.total}
          aria-valuenow={summary.learned}
          aria-label={`${summary.learned} of ${summary.total} items learned`}
        >
          <div
            className="progress-fill"
            style={{ width: `${summary.total === 0 ? 0 : (summary.learned / summary.total) * 100}%` }}
          />
        </div>
        <p className="muted">
          {summary.modulesComplete} of {summary.modulesTotal} modules complete
        </p>
      </section>

      <section className="card review-card" aria-labelledby="review-heading">
        <h2 id="review-heading" className="card-label">
          Review
        </h2>
        {due > 0 ? (
          <>
            <p className="big">
              {due} <span className="of">due now</span>
            </p>
            <button
              type="button"
              className="primary"
              onClick={() => onStartReview({})}
              data-testid="start-review"
            >
              Review {Math.min(due, progress.settings.sessionSize)} item
              {Math.min(due, progress.settings.sessionSize) === 1 ? '' : 's'}
            </button>
          </>
        ) : learned === 0 ? (
          <p className="muted">Finish a lesson and your reviews start here.</p>
        ) : (
          <>
            <p className="muted" data-testid="nothing-due">
              Nothing due today.
              {nextDue !== null && ` Next up ${describeDue(nextDue, today)}.`}
            </p>
            <button
              type="button"
              className="quiet"
              onClick={() => onStartReview({ includeNotDue: true })}
              data-testid="practise-anyway"
            >
              Practise anyway
            </button>
          </>
        )}
      </section>

      {modules.length === 0 && (
        <section className="card" aria-labelledby="no-content-heading" data-testid="belt-no-content">
          <h2 id="no-content-heading" className="card-label">
            No content yet
          </h2>
          <p className="muted">
            The {belt?.name.en.toLowerCase() ?? 'this belt'} syllabus is not in Keiko yet. Your earlier belts stay in
            review, so what you have learned does not fade while you wait.
          </p>
        </section>
      )}

      {modules.length > 0 && (
      <section aria-labelledby="modules-heading">
        <h2 id="modules-heading" className="section-heading">
          Modules
        </h2>
        <ol className="modules">
          {modules.map((module) => {
            const unlocked = isModuleUnlocked(progress, pkg, module.id)
            const complete = isModuleComplete(progress, pkg, module.id)
            const done = moduleLearnedCount(progress, pkg, module.id)
            const nextLesson = nextLessonOf(progress, pkg, module.id)

            return (
              <li key={module.id} className={`module ${unlocked ? '' : 'module-locked'}`}>
                <div className="module-main">
                  <p className="module-title">
                    {module.title.en}
                    {complete && (
                      <span className="badge badge-done">
                        <span aria-hidden="true">✓</span> done
                      </span>
                    )}
                    {!unlocked && (
                      <span className="badge badge-locked">
                        <span aria-hidden="true">🔒</span> locked
                      </span>
                    )}
                  </p>
                  <p className="muted">
                    {done} of {module.items.length} learned
                    {module.lessons.length > 1 && ` · ${module.lessons.length} lessons`}
                  </p>
                </div>
                {unlocked && nextLesson !== null ? (
                  <button
                    type="button"
                    className="primary small"
                    onClick={() => onStartLesson(nextLesson)}
                    data-testid={`study-${module.id}`}
                  >
                    {done === 0 ? 'Start' : 'Continue'}
                  </button>
                ) : unlocked ? (
                  <span className="muted small-text">Complete</span>
                ) : (
                  <span className="muted small-text">Finish the one above</span>
                )}
              </li>
            )
          })}
        </ol>
      </section>
      )}

      <ExamCard
        pkg={pkg}
        progress={progress}
        beltId={beltId}
        onStartExam={onStartExam}
        onStartMissedReview={onStartMissedReview}
      />
    </main>
  )
}

/**
 * The exam is content-disabled until the kata arrive, and the app says so
 * rather than hiding the section: a student who knows an exam is coming is
 * better informed than one who finds an empty screen (R1a plan, FR-046).
 */
/**
 * An unfinished lesson or review (FR-015). Shown first, because carrying on
 * with what you were doing beats being offered a fresh start.
 */
function ResumeCard({
  pkg,
  progress,
  onResume,
}: {
  pkg: ContentPackage
  progress: Progress
  onResume(slot: 'lesson' | 'review'): void
}) {
  const slots: Array<['lesson' | 'review', SessionSnapshot]> = []
  for (const slot of ['lesson', 'review'] as const) {
    const snapshot = progress.inProgress[slot]
    // A snapshot from a different content package cannot be read, so it is not
    // offered (architecture 6.4).
    if (snapshot !== null && snapshot.contentVersion === pkg.contentVersion) slots.push([slot, snapshot])
  }
  if (slots.length === 0) return null

  return (
    <>
      {slots.map(([slot, snapshot]) => {
        const remaining = snapshotRemaining(snapshot)
        const lesson = snapshot.lessonId === null ? undefined : pkg.lessons[snapshot.lessonId]
        const title =
          snapshot.kind === 'lesson'
            ? (lesson === undefined ? 'a lesson' : (pkg.modules[lesson.module]?.title.en ?? 'a lesson'))
            : snapshot.kind === 'missed-review'
              ? 'your missed items'
              : 'a review'
        return (
          <section key={slot} className="card resume-card" aria-labelledby={`resume-${slot}-heading`}>
            <h2 id={`resume-${slot}-heading`} className="card-label">
              Carry on
            </h2>
            <p className="muted">
              You left {title} part way, after {remaining.done} of {remaining.total} question
              {remaining.total === 1 ? '' : 's'}.
            </p>
            <button
              type="button"
              className="primary"
              onClick={() => onResume(slot)}
              data-testid={`resume-${slot}`}
            >
              Carry on where you left off
            </button>
          </section>
        )
      })}
    </>
  )
}

function ExamCard({
  pkg,
  progress,
  beltId,
  onStartExam,
  onStartMissedReview,
}: {
  pkg: ContentPackage
  progress: Progress
  beltId: string
  onStartExam(attempt: number): void
  onStartMissedReview(): void
}) {
  const belt = pkg.belts[beltId]
  if (belt === undefined) return null
  const availability = examAvailability(progress, pkg, beltId)
  const record = progress.exam[beltId]

  return (
    <section className="card exam-card" aria-labelledby="exam-heading">
      <h2 id="exam-heading" className="card-label">
        Belt exam
      </h2>

      {availability.state === 'not-enabled' && (
        <p className="muted" data-testid="exam-pending">
          {belt.modules.length === 0
            ? 'There is no exam for this belt yet.'
            : 'The exam arrives with the kata. Keep learning the vocabulary and the dojo-kun in the meantime.'}
        </p>
      )}

      {availability.state === 'incomplete' && (
        <>
          <p className="muted">Finish every module of this belt to unlock the exam.</p>
          <ul className="muted small-text" data-testid="exam-incomplete">
            {availability.incompleteModules.map((moduleId) => (
              <li key={moduleId}>{pkg.modules[moduleId]?.title.en ?? moduleId}</li>
            ))}
          </ul>
        </>
      )}

      {availability.state === 'ready' && (
        <>
          <p className="muted">
            {availability.attempt === 1
              ? 'Every module is complete. You are ready to sit the exam.'
              : `Ready for attempt ${availability.attempt}.`}
            {record?.best != null && ` Best so far ${record.best}%.`}
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => onStartExam(availability.attempt)}
            data-testid="start-exam"
          >
            {availability.attempt === 1 ? 'Sit the exam' : 'Try again'}
          </button>
        </>
      )}

      {availability.state === 'needs-review' && (
        <>
          <p className="muted" data-testid="exam-needs-review">
            Before another attempt, work through the {availability.items.length} item
            {availability.items.length === 1 ? '' : 's'} you missed.
          </p>
          <button
            type="button"
            className="primary"
            onClick={onStartMissedReview}
            data-testid="start-missed-review"
          >
            Review {availability.items.length} missed item{availability.items.length === 1 ? '' : 's'}
          </button>
        </>
      )}

      {availability.state === 'passed' && (
        <p className="muted" data-testid="exam-passed">
          Passed{availability.on !== null && ` on ${availability.on}`}
          {record?.best != null && `, with ${record.best}%`}.
        </p>
      )}
    </section>
  )
}

function describeDue(due: DateOnly, today: DateOnly): string {
  const days = daysBetween(today, due)
  if (days <= 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days < 7) return `in ${days} days`
  if (days < 14) return 'in a week'
  return `in ${Math.round(days / 7)} weeks`
}
