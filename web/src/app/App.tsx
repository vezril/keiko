/**
 * The app shell and the only router: a view union rather than a routing
 * library, because the whole app is four screens and the dependency
 * allow-list is deliberately short (story 1.1).
 */

import { useState } from 'react'
import { useKeiko } from './useKeiko.ts'
import { Home } from './Home.tsx'
import { Settings } from './Settings.tsx'
import { SessionView } from './SessionView.tsx'
import { buildQueue } from '../core/review.ts'
import { startLesson, startReview, type Session } from '../core/session.ts'
import { applyReview, finishLesson, recordLessonAccuracy } from '../core/store.ts'

type View =
  | { kind: 'home' }
  | { kind: 'settings' }
  | { kind: 'session'; session: Session; title: string }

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
    })
  }

  /**
   * A finished session is committed here, in one place: a lesson learns its
   * items and records first-try accuracy; a review schedules the first answer
   * for each item.
   */
  function commit(session: Session): void {
    if (session.kind === 'lesson' && session.lessonId !== null) {
      const learned = finishLesson(progress, pkg, scheduler, session.lessonId, today)
      keiko.update(recordLessonAccuracy(learned, session))
    } else {
      keiko.update(applyReview(progress, pkg, scheduler, session, today))
    }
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
          onFinish={commit}
          onQuit={() => setView({ kind: 'home' })}
        />
      )}
    </div>
  )
}
