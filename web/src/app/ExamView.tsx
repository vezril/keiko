/**
 * The belt exam screen: what it will ask, the attempt itself, and the result
 * (FR-040 to FR-047, story 7.3).
 *
 * Unlike a lesson or a review, the exam gives **no feedback per question**.
 * Showing the right answer mid-exam would both tell the student the answer and
 * leak the bank for a retake, and an exam is a measurement rather than
 * practice. The result screen is where everything is explained.
 */

import { useMemo, useState } from 'react'
import type { ContentPackage } from '../core/content.ts'
import type { Progress } from '../core/progress.ts'
import {
  examQuestions,
  scoreExam,
  selectExam,
  type ExamPlan,
  type ExamResult,
} from '../core/exam.ts'
import type { Response } from '../core/session.ts'
import { grade } from '../core/session.ts'
import { QuestionView } from './QuestionView.tsx'

interface Props {
  pkg: ContentPackage
  progress: Progress
  beltId: string
  attempt: number
  /** Called with the scored result when the student leaves the result screen. */
  onFinish(result: ExamResult): void
  onQuit(): void
}

type Stage = { kind: 'intro' } | { kind: 'running'; index: number } | { kind: 'result'; result: ExamResult }

export function ExamView({ pkg, progress, beltId, attempt, onFinish, onQuit }: Props) {
  const drawn = useMemo(() => selectExam(pkg, beltId, attempt), [pkg, beltId, attempt])
  const [stage, setStage] = useState<Stage>({ kind: 'intro' })
  const [answers, setAnswers] = useState<Map<string, boolean>>(new Map())
  const [confirmQuit, setConfirmQuit] = useState(false)

  if (drawn === null) {
    return (
      <main className="session">
        <p className="error">This belt has no exam yet.</p>
        <button type="button" className="primary" onClick={onQuit}>
          Back
        </button>
      </main>
    )
  }

  const plan: ExamPlan = drawn
  const belt = pkg.belts[beltId]
  const questions = examQuestions(plan)

  if (stage.kind === 'intro') {
    return (
      <ExamIntro
        pkg={pkg}
        plan={plan}
        attempt={attempt}
        best={progress.exam[beltId]?.best ?? null}
        beltName={belt?.name.en ?? 'This belt'}
        onStart={() => setStage({ kind: 'running', index: 0 })}
        onQuit={onQuit}
      />
    )
  }

  if (stage.kind === 'result') {
    return <ExamResultView pkg={pkg} result={stage.result} onDone={() => onFinish(stage.result)} />
  }

  const questionId = questions[stage.index]
  const question = questionId === undefined ? undefined : pkg.bank[questionId]
  if (question === undefined) {
    // Should not happen; scoring what we have beats stranding the student.
    const result = scoreExam(pkg, plan, answers)
    setStage({ kind: 'result', result })
    return null
  }

  const section = plan.sections.find((candidate) => candidate.questions.includes(questionId!))

  function submit(response: Response): void {
    const correct = grade(question!, response)
    const next = new Map(answers)
    next.set(questionId!, correct)
    setAnswers(next)

    if (stage.kind !== 'running') return
    if (stage.index + 1 >= questions.length) {
      setStage({ kind: 'result', result: scoreExam(pkg, plan, next) })
    } else {
      setStage({ kind: 'running', index: stage.index + 1 })
    }
  }

  return (
    <main className="session">
      <header className="session-header">
        <button type="button" className="quiet" onClick={() => setConfirmQuit(true)} data-testid="quit-exam">
          Close
        </button>
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={questions.length}
          aria-valuenow={stage.index}
          aria-label={`Question ${stage.index + 1} of ${questions.length}`}
        >
          <div className="progress-fill" style={{ width: `${(stage.index / questions.length) * 100}%` }} />
        </div>
        <span className="session-count">
          {stage.index + 1}/{questions.length}
        </span>
      </header>

      {confirmQuit ? (
        <div className="confirm">
          <h2>Leave the exam?</h2>
          <p>
            This attempt will not be recorded and will not count against you. You would start again from the first
            question, with a fresh set of questions.
          </p>
          <div className="row">
            <button type="button" className="primary" onClick={() => setConfirmQuit(false)}>
              Keep going
            </button>
            <button type="button" className="quiet" onClick={onQuit} data-testid="confirm-quit-exam">
              Leave
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="exam-section-label">{sectionLabel(section?.id)}</p>
          <QuestionView
            key={questionId}
            pkg={pkg}
            question={question}
            // Never any feedback during an exam.
            feedback={null}
            onAnswer={submit}
            onContinue={() => undefined}
          />
        </>
      )}
    </main>
  )
}

function sectionLabel(id: string | undefined): string {
  if (id === 'vocab') return 'Vocabulary'
  if (id === 'dojo-kun') return 'Dojo-kun'
  if (id === 'kata') return 'Kata'
  return 'Exam'
}

function ExamIntro({
  pkg,
  plan,
  attempt,
  best,
  beltName,
  onStart,
  onQuit,
}: {
  pkg: ContentPackage
  plan: ExamPlan
  attempt: number
  best: number | null
  beltName: string
  onStart(): void
  onQuit(): void
}) {
  return (
    <main className="session">
      <header className="home-header">
        <h1>{beltName} exam</h1>
        <button type="button" className="quiet" onClick={onQuit} data-testid="close-exam">
          Back
        </button>
      </header>

      {attempt > 1 && (
        <p className="notice" data-testid="retake-notice">
          Attempt {attempt}. {best !== null && `Your best so far is ${best}%.`} The questions are different this
          time.
        </p>
      )}

      <section className="card">
        <h2 className="card-label">What it asks</h2>
        <ul className="exam-sections">
          {plan.sections.map((section) => (
            <li key={section.id}>
              <strong>{sectionLabel(section.id)}</strong>
              <span className="muted">
                {' '}
                {section.questions.length} question{section.questions.length === 1 ? '' : 's'}, at least{' '}
                {section.minimum} right
              </span>
            </li>
          ))}
        </ul>
        <p className="muted">
          {plan.totalQuestions} questions in total. You need {plan.requiredOverall} right ({plan.passPct}%) and you
          must reach the minimum in every section, so a strong section cannot carry a weak one.
        </p>
      </section>

      <section className="card">
        <h2 className="card-label">Before you start</h2>
        <p className="muted">
          There is no feedback until the end, and no clock. If you leave part way the attempt is not recorded. Pass
          and you graduate to {nextBeltName(pkg, plan.belt)}.
        </p>
      </section>

      <button type="button" className="primary" onClick={onStart} data-testid="begin-exam" autoFocus>
        Begin the exam
      </button>
    </main>
  )
}

function nextBeltName(pkg: ContentPackage, beltId: string): string {
  const belt = pkg.belts[beltId]
  if (belt === undefined) return 'the next belt'
  const next = Object.values(pkg.belts)
    .sort((a, b) => a.order - b.order)
    .find((candidate) => candidate.order > belt.order)
  return next?.name.en ?? 'the next belt'
}

function ExamResultView({
  pkg,
  result,
  onDone,
}: {
  pkg: ContentPackage
  result: ExamResult
  onDone(): void
}) {
  return (
    <main className="session recap">
      <h1 data-testid="exam-outcome">{result.passed ? 'You passed' : 'Not this time'}</h1>

      <p className="recap-score" data-testid="exam-score">
        <strong>
          {result.correct} of {result.asked}
        </strong>{' '}
        <span className="recap-percent">({result.percent}%)</span>
      </p>

      <section className="card exam-breakdown">
        <h2 className="card-label">By section</h2>
        <ul className="exam-sections">
          {result.sections.map((section) => (
            <li key={section.id} data-testid={`section-${section.id}`}>
              <strong>{sectionLabel(section.id)}</strong>{' '}
              <span className="muted">
                {section.correct} of {section.asked}, needed {section.minimum}
              </span>{' '}
              <span className={section.passed ? 'mark mark-correct' : 'mark mark-wrong'}>
                <span aria-hidden="true">{section.passed ? '✓' : '✗'}</span> {section.passed ? 'met' : 'below'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {!result.passed && (
        <section className="card">
          <h2 className="card-label">Why</h2>
          <ul className="reasons">
            {result.failedOverall && (
              <li>
                You needed {result.asked === 0 ? 0 : Math.ceil((result.asked * 80) / 100)} right overall and scored{' '}
                {result.correct}.
              </li>
            )}
            {result.failedSections.map((id) => (
              <li key={id}>The {sectionLabel(id).toLowerCase()} section was below its minimum.</li>
            ))}
          </ul>
          {result.needsMissedReview.length > 0 && (
            <p className="muted" data-testid="review-required">
              Before you try again, Keiko will take you through the{' '}
              {result.needsMissedReview.length} item{result.needsMissedReview.length === 1 ? '' : 's'} you missed.
              Unlimited retakes, no waiting.
            </p>
          )}
        </section>
      )}

      {result.passed && (
        <p className="muted">
          Every module complete and the exam passed. You are now a {nextBeltName(pkg, result.belt).toLowerCase()}.
        </p>
      )}

      <button type="button" className="primary" onClick={onDone} data-testid="exam-done" autoFocus>
        {result.passed ? 'Continue' : 'Back to home'}
      </button>
    </main>
  )
}

/** The graduation screen (FR-042 AC1). Shown once, after a passing exam. */
export function GraduationView({
  pkg,
  fromBelt,
  onDone,
}: {
  pkg: ContentPackage
  fromBelt: string
  onDone(): void
}) {
  const next = nextBeltName(pkg, fromBelt)
  const from = pkg.belts[fromBelt]?.name.en ?? 'your belt'
  const nextBelt = Object.values(pkg.belts)
    .sort((a, b) => a.order - b.order)
    .find((candidate) => candidate.order > (pkg.belts[fromBelt]?.order ?? 0))
  const nextHasContent = (nextBelt?.modules.length ?? 0) > 0

  return (
    <main className="session recap graduation">
      <p className="eyebrow">Graduation</p>
      <h1>{next}</h1>
      <p className="recap-score">
        You have finished every module of {from.toLowerCase()} and passed its exam.
      </p>

      {!nextHasContent && (
        <section className="card" data-testid="next-belt-pending">
          <h2 className="card-label">What happens now</h2>
          <p className="muted">
            The {next.toLowerCase()} syllabus is not in Keiko yet. Your {from.toLowerCase()} review carries on in the
            meantime, so what you have learned does not fade while you wait.
          </p>
        </section>
      )}

      <button type="button" className="primary" onClick={onDone} data-testid="graduation-done" autoFocus>
        Continue
      </button>
    </main>
  )
}
