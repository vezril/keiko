/**
 * The app shell and the only router: a view union rather than a routing
 * library, because the whole app is a handful of screens and the dependency
 * allow-list is deliberately short (story 1.1).
 */

import { useState } from 'react'
import { useKeiko } from './useKeiko.ts'
import { Home } from './Home.tsx'
import { Settings } from './Settings.tsx'
import { SessionView } from './SessionView.tsx'
import { ExamView, GraduationView } from './ExamView.tsx'
import { buildQueue } from '../core/review.ts'
import { restoreSession, startLesson, startReview, toSnapshot, type Session } from '../core/session.ts'
import { applyAnswer, finishLesson, recordLessonAccuracy } from '../core/store.ts'
import { graduate } from '../core/store.ts'
import { clearMissedItem, missedReviewQuestions, recordAttempt, type ExamResult } from '../core/exam.ts'
import type { Progress, SessionSnapshot } from '../core/progress.ts'

type SessionPurpose = SessionSnapshot['kind']

/** Which `inProgress` slot a session is saved in. */
function slotFor(purpose: SessionPurpose): 'lesson' | 'review' {
  return purpose === 'lesson' ? 'lesson' : 'review'
}

type View =
  | { kind: 'home' }
  | { kind: 'settings' }
  | { kind: 'session'; session: Session; title: string; purpose: SessionPurpose }
  | { kind: 'exam'; attempt: number }
  | { kind: 'graduation'; fromBelt: string }

export function App() {
  const keiko = useKeiko()
  const [view, setView] = useState<View>({ kind: 'home' })

  if (keiko.status === 'loading') {
    return (
      <main className="centre">
        <p className="muted">Loading the syllabus…</p>
      </main>
    )
  }

  if (keiko.status === 'failed' || keiko.pkg === null || keiko.progress === null || keiko.scheduler === null) {
    return (
      <main className="centre">
        <h1>Keiko could not start</h1>
        <p className="error">{keiko.error ?? 'The syllabus could not be loaded.'}</p>
        <p className="muted">
          If this is the first time you have opened Keiko, you need to be online once so it can download the
          syllabus. After that it works offline.
        </p>
        <button type="button" className="primary" onClick={keiko.reload}>
          Try again
        </button>
      </main>
    )
  }

  const { pkg, progress, scheduler, today } = keiko

  function startLessonView(lessonId: string): void {
    const lesson = pkg.lessons[lessonId]
    const module = lesson === undefined ? undefined : pkg.modules[lesson.module]
    setView({
      kind: 'session',
      session: startLesson(pkg, lessonId),
      title: module?.title.en ?? 'Lesson',
      purpose: 'lesson',
    })
  }

  function startReviewView(options: { belt?: string; includeNotDue?: boolean }): void {
    const queue = buildQueue(progress, pkg, {
      on: today,
      sessionSize: progress.settings.sessionSize,
      ...options,
    })
    if (queue.length === 0) return
    setView({
      kind: 'session',
      session: startReview(
        pkg,
        queue.map((entry) => entry.questionId),
      ),
      title: 'Review',
      purpose: 'review',
    })
  }

  /**
   * The missed-item review pass before a retake (architecture 8.1). It is a
   * review session whose queue is exactly the missed list, ignoring due dates
   * and the session cap.
   */
  function startMissedReview(): void {
    const questions = missedReviewQuestions(progress, pkg, progress.currentBelt)
    if (questions.length === 0) return
    setView({
      kind: 'session',
      session: startReview(pkg, questions),
      title: 'Missed items',
      purpose: 'missed-review',
    })
  }

  /** Resume a saved session, or do nothing if it can no longer be trusted. */
  function resumeSession(slot: 'lesson' | 'review'): void {
    const snapshot = progress.inProgress[slot]
    if (snapshot === null) return
    const session = restoreSession(snapshot, pkg)
    if (session === null) {
      // Stale, so drop it rather than leave a button that does nothing.
      keiko.update({ ...progress, inProgress: { ...progress.inProgress, [slot]: null } })
      return
    }
    const lesson = snapshot.lessonId === null ? undefined : pkg.lessons[snapshot.lessonId]
    const module = lesson === undefined ? undefined : pkg.modules[lesson.module]
    setView({
      kind: 'session',
      session,
      title: snapshot.kind === 'lesson' ? (module?.title.en ?? 'Lesson') : 'Review',
      purpose: snapshot.kind,
    })
  }

  /**
   * Every session transition passes through here, which is what makes a
   * forced kill safe (NFR-050, FR-015).
   *
   * Two things happen on the way:
   *
   *  - A review answer is scheduled the moment it is given, not when the
   *    session ends. Deferring to the end would lose every answer if the app
   *    went away mid-session. A lesson is different by design: its items are
   *    not learned until it finishes (architecture 6.4), so a lesson answer
   *    schedules nothing.
   *  - The position is saved between questions, so reopening offers to carry
   *    on rather than starting over.
   */
  function handleSessionChange(next: Session, purpose: SessionPurpose): void {
    let updated = progress

    if (next.answers.length > (view.kind === 'session' ? view.session.answers.length : 0)) {
      const record = next.answers[next.answers.length - 1]
      if (record !== undefined && purpose !== 'lesson') {
        updated = applyAnswer(updated, scheduler, record, today)
        if (purpose === 'missed-review' && record.first && record.gradedItem !== null) {
          // An item leaves the list as soon as its first answer is saved, so
          // the retake unlocks progressively (architecture 8.1).
          updated = clearMissedItem(updated, progress.currentBelt, record.gradedItem)
        }
      }
    }

    const slot = slotFor(purpose)
    const snapshot = toSnapshot(next, purpose)
    const previous = updated.inProgress[slot]
    if (snapshot !== null || previous !== null) {
      updated = { ...updated, inProgress: { ...updated.inProgress, [slot]: snapshot } }
    }

    if (updated !== progress) keiko.update(updated)
    if (view.kind === 'session') setView({ ...view, session: next })
  }

  /**
   * A finished session. Review answers were already applied one by one, so
   * all that is left is to learn a lesson's items and clear the saved
   * position.
   */
  function commitSession(session: Session, purpose: SessionPurpose): void {
    let next: Progress = progress

    if (purpose === 'lesson' && session.lessonId !== null) {
      next = finishLesson(next, pkg, scheduler, session.lessonId, today)
      next = recordLessonAccuracy(next, session)
    }

    next = { ...next, inProgress: { ...next.inProgress, [slotFor(purpose)]: null } }
    keiko.update(next)
    setView({ kind: 'home' })
  }

  function commitExam(result: ExamResult): void {
    let next = recordAttempt(progress, result)
    if (result.passed) {
      next = graduate(next, pkg, result.belt, today)
      keiko.update(next)
      setView({ kind: 'graduation', fromBelt: result.belt })
      return
    }
    keiko.update(next)
    setView({ kind: 'home' })
  }

  return (
    <div className="app">
      {keiko.readOnly && (
        <p className="notice notice-error" role="alert">
          This device holds progress from a newer version of Keiko. It has been left untouched and nothing you do
          here will be saved. Update the app to continue.
        </p>
      )}
      {keiko.notice !== null && (
        <p className="notice" role="status">
          {keiko.notice}{' '}
          <button type="button" className="link" onClick={keiko.dismissNotice}>
            Dismiss
          </button>
        </p>
      )}

      {view.kind === 'home' && (
        <Home
          pkg={pkg}
          progress={progress}
          today={today}
          onStartLesson={startLessonView}
          onStartReview={startReviewView}
          onStartExam={(attempt) => setView({ kind: 'exam', attempt })}
          onStartMissedReview={startMissedReview}
          onResume={resumeSession}
          onOpenSettings={() => setView({ kind: 'settings' })}
        />
      )}

      {view.kind === 'settings' && (
        <Settings
          pkg={pkg}
          progress={progress}
          onChange={keiko.update}
          onClose={() => setView({ kind: 'home' })}
        />
      )}

      {view.kind === 'session' && (
        <SessionView
          pkg={pkg}
          session={view.session}
          title={view.title}
          onChange={(session) => handleSessionChange(session, view.purpose)}
          onFinish={(session) => commitSession(session, view.purpose)}
          // Leaving keeps the saved position, so home offers to carry on.
          onQuit={() => setView({ kind: 'home' })}
        />
      )}

      {view.kind === 'exam' && (
        <ExamView
          pkg={pkg}
          progress={progress}
          beltId={progress.currentBelt}
          attempt={view.attempt}
          onFinish={commitExam}
          onQuit={() => setView({ kind: 'home' })}
        />
      )}

      {view.kind === 'graduation' && (
        <GraduationView pkg={pkg} fromBelt={view.fromBelt} onDone={() => setView({ kind: 'home' })} />
      )}
    </div>
  )
}
