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
import { startLesson, startReview, type Session } from '../core/session.ts'
import { applyReview, finishLesson, recordLessonAccuracy } from '../core/store.ts'
import { graduate } from '../core/store.ts'
import { clearMissedItem, missedReviewQuestions, recordAttempt, type ExamResult } from '../core/exam.ts'

type View =
  | { kind: 'home' }
  | { kind: 'settings' }
  | { kind: 'session'; session: Session; title: string; purpose: 'lesson' | 'review' | 'missed-review' }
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

  /**
   * A finished session is committed here, in one place: a lesson learns its
   * items, a review schedules the first answer for each item, and the
   * missed-item pass does both that and clearing the pending list.
   */
  type SessionPurpose = 'lesson' | 'review' | 'missed-review'

  function commitSession(session: Session, purpose: SessionPurpose): void {
    if (purpose === 'lesson' && session.lessonId !== null) {
      const learned = finishLesson(progress, pkg, scheduler, session.lessonId, today)
      keiko.update(recordLessonAccuracy(learned, session))
      setView({ kind: 'home' })
      return
    }

    let next = applyReview(progress, pkg, scheduler, session, today)

    if (purpose === 'missed-review') {
      // An item leaves the list once its first answer is saved, so a forced
      // kill resumes with the remainder (architecture 8.1).
      for (const record of session.answers) {
        if (!record.first || record.gradedItem === null) continue
        next = clearMissedItem(next, progress.currentBelt, record.gradedItem)
      }
    }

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
          onChange={(session) => setView({ ...view, session })}
          onFinish={(session) => commitSession(session, view.purpose)}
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
