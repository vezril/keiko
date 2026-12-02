/**
 * Rendering one question of any type.
 *
 * Accessibility rules this file is responsible for (NFR-010 to NFR-013):
 *  - Ordering uses tap-to-place, never drag and drop, which is unusable with
 *    a screen reader or a motor impairment and awkward on a phone anyway.
 *  - Right and wrong are shown with a word and a symbol, not only a colour.
 *  - Japanese text is tagged `lang="ja"` so a screen reader does not read
 *    kanji with an English voice.
 *  - Every answer is a button: no typing, and nothing needs a keyboard.
 */

import { useState } from 'react'
import type { ContentPackage, Item, Question } from '../core/content.ts'
import { isOrdering } from '../core/content.ts'
import type { Response } from '../core/session.ts'

interface Props {
  pkg: ContentPackage
  question: Question
  /** Set once answered: shows feedback and disables further input (FR-014). */
  feedback: { correct: boolean; response: Response } | null
  onAnswer(response: Response): void
  onContinue(): void
}

export function QuestionView({ pkg, question, feedback, onAnswer, onContinue }: Props) {
  if (isOrdering(question)) {
    return (
      <OrderingQuestionView
        pkg={pkg}
        question={question}
        feedback={feedback}
        onAnswer={onAnswer}
        onContinue={onContinue}
      />
    )
  }
  return (
    <ChoiceQuestionView
      pkg={pkg}
      question={question}
      feedback={feedback}
      onAnswer={onAnswer}
      onContinue={onContinue}
    />
  )
}

// ---------------------------------------------------------------------------

function ChoiceQuestionView({ pkg, question, feedback, onAnswer, onContinue }: Props) {
  if (isOrdering(question)) return null
  const item = pkg.items[question.item]
  if (item === undefined) return <p className="error">This question refers to an item that is not in the syllabus.</p>

  const chosen = feedback?.response.kind === 'option' ? feedback.response.index : null

  return (
    <div className="question">
      <QuestionPrompt pkg={pkg} question={question} item={item} />

      <ul className="options" role="list">
        {question.options.map((option, index) => {
          const isAnswer = index === question.answer
          const isChosen = index === chosen
          const state =
            feedback === null ? 'idle' : isAnswer ? 'correct' : isChosen ? 'wrong' : 'muted'
          return (
            <li key={`${question.id}-${index}`}>
              <button
                type="button"
                className={`option option-${state}`}
                disabled={feedback !== null}
                onClick={() => onAnswer({ kind: 'option', index })}
                data-testid={`option-${index}`}
              >
                <span className="option-text">
                  <OptionLabel pkg={pkg} question={question} option={option} />
                </span>
                {/* A symbol and a word, so correctness never depends on colour. */}
                {feedback !== null && isAnswer && (
                  <span className="mark mark-correct">
                    <span aria-hidden="true">✓</span> correct
                  </span>
                )}
                {feedback !== null && isChosen && !isAnswer && (
                  <span className="mark mark-wrong">
                    <span aria-hidden="true">✗</span> your answer
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      {feedback !== null && (
        <Feedback correct={feedback.correct} onContinue={onContinue}>
          <ItemCard item={item} />
        </Feedback>
      )}
    </div>
  )
}

function QuestionPrompt({
  pkg,
  question,
  item,
}: {
  pkg: ContentPackage
  question: Exclude<Question, { type: 'ordering' }>
  item: Item
}) {
  if (question.type === 'cloze' && item.kind === 'dojo-kun') {
    const tokens = item.romaji.split(' ')
    return (
      <>
        <p className="prompt-label">Which word completes the line?</p>
        <p className="prompt prompt-cloze" lang="ja">
          {tokens.map((token, index) => (
            <span key={index}>
              {index === question.blank ? <span className="blank">&nbsp;&nbsp;&nbsp;&nbsp;</span> : token}{' '}
            </span>
          ))}
        </p>
        <p className="prompt-hint">{item.en}</p>
      </>
    )
  }

  if (question.type === 'move-n' && item.kind === 'kata-step') {
    const kata = pkg.kata[item.kata]
    return (
      <>
        <p className="prompt-label">
          {kata !== undefined ? kata.name.en : 'Kata'}: what is move {item.index + 1}?
        </p>
      </>
    )
  }

  if (item.kind !== 'vocab') return <p className="prompt">{item.en}</p>

  if (question.type === 'kanji-to-meaning') {
    return (
      <>
        <p className="prompt-label">What does this mean?</p>
        <p className="prompt prompt-kanji" lang="ja">
          {item.kanji}
        </p>
      </>
    )
  }
  if (question.type === 'romaji-to-meaning') {
    return (
      <>
        <p className="prompt-label">What does this mean?</p>
        <p className="prompt prompt-romaji" lang="ja">
          {item.romaji}
        </p>
      </>
    )
  }
  // meaning-to-romaji
  return (
    <>
      <p className="prompt-label">Which is the Japanese for this?</p>
      <p className="prompt">{item.en}</p>
    </>
  )
}

function OptionLabel({
  pkg,
  question,
  option,
}: {
  pkg: ContentPackage
  question: Exclude<Question, { type: 'ordering' }>
  option: string
}) {
  // Cloze options are literal romaji tokens, not item references.
  if (question.optionKind === 'text') {
    return <span lang="ja">{option}</span>
  }

  const item = pkg.items[option]
  if (item === undefined) return <>{option}</>

  if (item.kind === 'kata-step') return <>{item.en}</>
  if (item.kind === 'dojo-kun') return <>Line {item.line}</>

  // Vocabulary: the question type decides which side is the answer.
  if (question.type === 'meaning-to-romaji') {
    return (
      <span lang="ja">
        {item.romaji} <span className="option-kanji">{item.kanji}</span>
      </span>
    )
  }
  return <>{item.en}</>
}

// ---------------------------------------------------------------------------

/**
 * Tap-to-place ordering (NFR-011).
 *
 * The student taps steps in the order they belong; tapping a placed step
 * removes it. No dragging, no pointer precision, and it works with a keyboard
 * and a screen reader because everything is a button.
 */
function OrderingQuestionView({ pkg, question, feedback, onAnswer, onContinue }: Props) {
  if (!isOrdering(question)) return null
  const [placed, setPlaced] = useState<string[]>([])

  const label = (stepId: string): string => {
    const item = pkg.items[stepId]
    if (item === undefined) return stepId
    if (item.kind === 'dojo-kun') return item.en
    if (item.kind === 'kata-step') return item.en
    return item.romaji
  }

  const remaining = question.steps.filter((stepId) => !placed.includes(stepId))
  const complete = placed.length === question.answer.length
  const locked = feedback !== null

  return (
    <div className="question">
      <p className="prompt-label">
        {question.scope === 'dojo-kun'
          ? 'Put the lines in the right order.'
          : 'Put the moves in the right order.'}
      </p>

      <ol className="placed" data-testid="placed">
        {placed.map((stepId, index) => {
          const isRight = locked && question.answer[index] === stepId
          return (
            <li key={stepId}>
              <button
                type="button"
                className={`chip ${locked ? (isRight ? 'chip-correct' : 'chip-wrong') : 'chip-placed'}`}
                disabled={locked}
                onClick={() => setPlaced(placed.filter((id) => id !== stepId))}
                aria-label={`Position ${index + 1}: ${label(stepId)}. Tap to remove.`}
              >
                <span className="chip-index">{index + 1}</span>
                <span>{label(stepId)}</span>
                {locked && (
                  <span className="mark" aria-hidden="true">
                    {isRight ? '✓' : '✗'}
                  </span>
                )}
              </button>
            </li>
          )
        })}
        {placed.length === 0 && <li className="placed-empty">Tap the steps below in order.</li>}
      </ol>

      {!locked && (
        <ul className="options options-chips" role="list">
          {remaining.map((stepId) => (
            <li key={stepId}>
              <button
                type="button"
                className="chip"
                onClick={() => setPlaced([...placed, stepId])}
                data-testid={`step-${stepId}`}
              >
                {label(stepId)}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!locked && (
        <button
          type="button"
          className="primary"
          disabled={!complete}
          onClick={() => onAnswer({ kind: 'order', steps: placed })}
          data-testid="submit-order"
        >
          {complete ? 'Check' : `${placed.length} of ${question.answer.length} placed`}
        </button>
      )}

      {locked && (
        <Feedback correct={feedback!.correct} onContinue={onContinue}>
          <div className="correct-order">
            <p className="card-label">The right order</p>
            <ol>
              {question.answer.map((stepId) => (
                <li key={stepId}>{label(stepId)}</li>
              ))}
            </ol>
          </div>
        </Feedback>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

function Feedback({
  correct,
  onContinue,
  children,
}: {
  correct: boolean
  onContinue(): void
  children?: React.ReactNode
}) {
  return (
    <div className={`feedback feedback-${correct ? 'correct' : 'wrong'}`} role="status" aria-live="polite">
      <p className="feedback-headline">
        <span aria-hidden="true">{correct ? '✓' : '✗'}</span> {correct ? 'Correct' : 'Not quite'}
      </p>
      {children}
      <button type="button" className="primary" onClick={onContinue} data-testid="continue" autoFocus>
        Continue
      </button>
    </div>
  )
}

/** The item's full entry, shown after a wrong answer (FR-014 AC1). */
export function ItemCard({ item }: { item: Item }) {
  if (item.kind === 'vocab') {
    return (
      <dl className="item-card">
        <div>
          <dt>Japanese</dt>
          <dd lang="ja" className="item-kanji">
            {item.kanji}
          </dd>
        </div>
        <div>
          <dt>Romaji</dt>
          <dd lang="ja">{item.romaji}</dd>
        </div>
        <div>
          <dt>English</dt>
          <dd>{item.en}</dd>
        </div>
        <div>
          <dt>Français</dt>
          <dd lang="fr">{item.fr}</dd>
        </div>
        {item.notes?.en !== undefined && item.notes.en !== '' && (
          <div className="item-note">
            <dt>Note</dt>
            <dd>{item.notes.en}</dd>
          </div>
        )}
      </dl>
    )
  }

  if (item.kind === 'dojo-kun') {
    return (
      <dl className="item-card">
        <div>
          <dt>Line {item.line}</dt>
          <dd lang="ja">{item.romaji}</dd>
        </div>
        <div>
          <dt>English</dt>
          <dd>{item.en}</dd>
        </div>
        <div>
          <dt>Français</dt>
          <dd lang="fr">{item.fr}</dd>
        </div>
      </dl>
    )
  }

  return (
    <dl className="item-card">
      <div>
        <dt>Move {item.index + 1}</dt>
        <dd>{item.en}</dd>
      </div>
      <div>
        <dt>Français</dt>
        <dd lang="fr">{item.fr}</dd>
      </div>
    </dl>
  )
}
