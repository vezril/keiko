/**
 * Settings: session size, export, import, reset (FR-053, FR-061 to FR-063).
 *
 * Export and import are the student's only safety net, because there is no
 * account and no server copy. Import *replaces* in release 1 (no merge), and
 * says so before it happens. Reset asks twice.
 */

import { useRef, useState } from 'react'
import type { ContentPackage } from '../core/content.ts'
import {
  parseProgress,
  ProgressTooNewError,
  type Progress,
} from '../core/progress.ts'
import { migrateToContent } from '../core/progress.ts'
import { resetProgress } from '../core/store.ts'
import { learnedCount } from '../core/review.ts'

interface Props {
  pkg: ContentPackage
  progress: Progress
  onChange(progress: Progress): void
  onClose(): void
}

export function Settings({ pkg, progress, onChange, onClose }: Props) {
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const learned = learnedCount(progress, pkg)

  function exportProgress(): void {
    // The export IS the stored document, byte for byte (ADR-0006), so an
    // import can never need a second mapping.
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `keiko-progress-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setMessage({ kind: 'ok', text: 'Progress file saved. Keep it somewhere you can find again.' })
  }

  async function importProgress(file: File): Promise<void> {
    try {
      const parsed = parseProgress(JSON.parse(await file.text()))
      const { progress: reconciled, report } = migrateToContent(parsed, pkg)
      onChange(reconciled)
      const dropped = report.dropped.length
      setMessage({
        kind: 'ok',
        text:
          `Imported ${Object.keys(reconciled.items).length} learned item(s).` +
          (dropped > 0 ? ` ${dropped} item(s) are no longer in the syllabus and were left out.` : ''),
      })
    } catch (cause) {
      setMessage({
        kind: 'error',
        text:
          cause instanceof ProgressTooNewError
            ? cause.message
            : `That file could not be imported: ${(cause as Error).message}`,
      })
    } finally {
      if (fileInput.current !== null) fileInput.current.value = ''
    }
  }

  return (
    <main className="settings">
      <header className="home-header">
        <h1>Settings</h1>
        <button type="button" className="quiet" onClick={onClose} data-testid="close-settings">
          Done
        </button>
      </header>

      {message !== null && (
        <p className={message.kind === 'ok' ? 'notice' : 'notice notice-error'} role="status" aria-live="polite">
          {message.text}
        </p>
      )}

      <section className="card" aria-labelledby="session-heading">
        <h2 id="session-heading" className="card-label">
          Review session size
        </h2>
        <p className="muted">
          The longest a review session gets. A cap keeps a day away from the app from turning into a hundred-question
          backlog.
        </p>
        <div className="row">
          {[10, 20, 30, 50].map((size) => (
            <button
              key={size}
              type="button"
              className={progress.settings.sessionSize === size ? 'primary small' : 'quiet small'}
              aria-pressed={progress.settings.sessionSize === size}
              onClick={() => onChange({ ...progress, settings: { ...progress.settings, sessionSize: size } })}
            >
              {size}
            </button>
          ))}
        </div>
      </section>

      <section className="card" aria-labelledby="data-heading">
        <h2 id="data-heading" className="card-label">
          Your progress
        </h2>
        <p className="muted">
          Everything Keiko knows about you is on this device. There is no account and nothing is sent anywhere. That
          also means a cleared browser takes your progress with it, so export a copy now and then.
        </p>
        <div className="row">
          <button type="button" className="quiet" onClick={exportProgress} data-testid="export">
            Export a copy
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => fileInput.current?.click()}
            data-testid="import"
          >
            Import a file
          </button>
        </div>
        {/*
          The visible "Import a file" button opens this picker, so the input
          is taken out of the tab order: two tab stops for one action is
          noise. It still needs a name, because a hidden-but-unlabelled form
          control is a real failure for anyone navigating by form field, which
          is what the accessibility audit caught.
        */}
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          tabIndex={-1}
          aria-label="Choose a Keiko progress file to import"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file !== undefined) void importProgress(file)
          }}
          data-testid="import-file"
        />
        <p className="muted small-text">
          Importing replaces what is on this device. It does not merge the two.
        </p>
      </section>

      <section className="card danger" aria-labelledby="reset-heading">
        <h2 id="reset-heading" className="card-label">
          Start over
        </h2>
        {confirmingReset ? (
          <>
            <p>
              This erases {learned} learned item{learned === 1 ? '' : 's'} and every review date on this device. It
              cannot be undone, and there is no server copy.
            </p>
            <div className="row">
              <button
                type="button"
                className="danger-button"
                onClick={() => {
                  onChange(resetProgress(pkg))
                  setConfirmingReset(false)
                  setMessage({ kind: 'ok', text: 'Progress reset.' })
                }}
                data-testid="confirm-reset"
              >
                Erase everything
              </button>
              <button type="button" className="quiet" onClick={() => setConfirmingReset(false)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="quiet" onClick={() => setConfirmingReset(true)} data-testid="reset">
            Reset all progress
          </button>
        )}
      </section>

      <section className="card" aria-labelledby="about-heading">
        <h2 id="about-heading" className="card-label">
          About
        </h2>
        <dl className="item-card">
          <div>
            <dt>Syllabus version</dt>
            <dd>
              <code>{pkg.contentVersion}</code>
            </dd>
          </div>
          <div>
            <dt>Items in this belt</dt>
            <dd>{Object.keys(pkg.items).length}</dd>
          </div>
        </dl>
        <p className="muted small-text">
          The vocabulary and dojo-kun in this build are drafts awaiting the owner s correction pass, and the dojo-kun
          text is placeholder filler. Do not learn from them yet.
        </p>
      </section>
    </main>
  )
}
