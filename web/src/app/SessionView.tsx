/**
 * The lesson and review runner.
 *
 * A lesson introduces each new item first (FR-011), then practises; a review
 * goes straight to questions. Both end on a recap with the score.
 */

import { useState } from 'react'
import type { ContentPackage, Item } from '../core/content.ts'
import {
  advancePresentation,
  answer as answerSession,
  continueAfterFeedback,
  currentItem,
  currentQuestion,
  isPresenting,
  score,
  sessionProgress,
  type Response,
  type Session,
} from '../core/session.ts'
import { ItemCard, QuestionView } from './QuestionView.tsx'

interface Props {
  pkg: ContentPackage
  session: Session
  title: string
  onChange(session: Session): void
  /** Called once the student leaves the recap, with the finished session. */
  onFinish(session: Session): void
  onQuit(): void
}

export function SessionView({ pkg, session, title, onChange, onFinish, onQuit }: Props) {
  const [confirmQuit, setConfirmQuit] = useState(false)

  if (session.done) {
    return <Recap pkg={pkg} session={session} title={title} onFinish={() => onFinish(session)} />
  }

  const bar = sessionProgress(session)

  return (
    <main className="session">
      <header className="session-header">
        <button type="button" className="quiet" onClick={() => setConfirmQuit(true)} data-testid="quit">
          Close
        </button>
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={bar.total}
          aria-valuenow={bar.done}
          aria-label={`${bar.done} of ${bar.total} answered`}
        >
          <div className="progress-fill" style={{ width: `${(bar.done / bar.total) * 100}%` }} />
        </div>
        <span className="session-count">
          {bar.done}/{bar.total}
        </span>
      </header>

      {confirmQuit ? (
        <QuitPrompt kind={session.kind} onStay={() => setConfirmQuit(false)} onLeave={onQuit} />
      ) : isPresenting(session) ? (
        <Presentation
          pkg={pkg}
          itemId={currentItem(session)}
          position={session.presented + 1}
          total={session.presenting.length}
          onNext={() => onChange(advancePresentation(session))}
        />
      ) : (
        <Exercise pkg={pkg} session={session} onChange={onChange} />
      )}
    </main>
  )
}

function Exercise({
  pkg,
  session,
  onChange,
}: {
  pkg: ContentPackage
  session: Session
  onChange(session: Session): void
}) {
  const questionId = session.feedback?.questionId ?? currentQuestion(session)
  if (questionId === null) return null
  const question = pkg.bank[questionId]
  if (question === undefined) {
    return <p className="error">This exercise is missing from the syllabus. Close the session and try again.</p>
  }

  const submit = (response: Response): void => onChange(answerSession(session, pkg, response))

  return (
    <QuestionView
      // Remounting per question resets the ordering component's local state.
      key={questionId + (session.feedback === null ? ':ask' : ':feedback')}
      pkg={pkg}
      question={question}
      feedback={
        session.feedback === null ? null : { correct: session.feedback.correct, response: session.feedback.response }
      }
      onAnswer={submit}
      onContinue={() => onChange(continueAfterFeedback(session))}
    />
  )
}

/** Introducing one new item before it is ever tested (FR-011 AC1). */
function Presentation({
  pkg,
  itemId,
  position,
  total,
  onNext,
}: {
  pkg: ContentPackage
  itemId: string | null
  position: number
  total: number
  onNext(): void
}) {
  if (itemId === null) return null
  const item: Item | undefined = pkg.items[itemId]
  if (item === undefined) return null

  return (
    <div className="presentation">
      <p className="prompt-label">
        New {item.kind === 'vocab' ? 'word' : item.kind === 'dojo-kun' ? 'line' : 'move'} {position} of {total}
      </p>

      {item.kind === 'vocab' && (
        <p className="prompt prompt-kanji" lang="ja">
          {item.kanji}
        </p>
      )}

      <ItemCard item={item} />

      <button type="button" className="primary" onClick={onNext} data-testid="present-next" autoFocus>
        {position === total ? 'Start practice' : 'Next'}
      </button>
    </div>
  )
}

function QuitPrompt({
  kind,
  onStay,
  onLeave,
}: {
  kind: Session['kind']
  onStay(): void
  onLeave(): void
}) {
  return (
    <div className="confirm">
      <h2>Leave this {kind}?</h2>
      <p>
        {kind === 'lesson'
          ? 'Your place is saved, so you can carry on from here. Nothing in the lesson is added to your reviews until you finish it.'
          : 'The answers you have already given are saved, and your place is kept so you can carry on from here.'}
      </p>
      <div className="row">
        <button type="button" className="primary" onClick={onStay}>
          Keep going
        </button>
        <button type="button" className="quiet" onClick={onLeave} data-testid="confirm-quit">
          Leave
        </button>
      </div>
    </div>
  )
}

function Recap({
  pkg,
  session,
  title,
  onFinish,
}: {
  pkg: ContentPackage
  session: Session
  title: string
  onFinish(): void
}) {
  const result = score(session)

  return (
    <main className="session recap">
      <h1>{title} complete</h1>
      <p className="recap-score" data-testid="recap-score">
        <strong>
          {result.right} of {result.asked}
        </strong>{' '}
        right first try
        {result.asked > 0 && <span className="recap-percent"> ({result.percent}%)</span>}
      </p>

      {session.kind === 'lesson' && (
        <p className="recap-note">
          {session.presenting.length} item{session.presenting.length === 1 ? '' : 's'} added to your reviews. They
          come back in a few days.
        </p>
      )}

      {result.missed.length > 0 && (
        <section className="recap-missed">
          <h2>Worth another look</h2>
          <ul>
            {result.missed.map((itemId) => {
              const item = pkg.items[itemId]
              if (item === undefined) return null
              return (
                <li key={itemId}>
                  {item.kind === 'vocab' ? (
                    <>
                      <span lang="ja">{item.romaji}</span> — {item.en}
                    </>
                  ) : item.kind === 'dojo-kun' ? (
                    <>Line {item.line}</>
                  ) : (
                    <>Move {item.index + 1}</>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <button type="button" className="primary" onClick={onFinish} data-testid="recap-done" autoFocus>
        Done
      </button>
    </main>
  )
}
