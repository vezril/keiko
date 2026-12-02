/**
 * Browser storage. Deliberately outside `src/core`, which stays free of DOM
 * APIs so the study rules can be tested and ported without a browser.
 *
 * Progress lives in localStorage (ADR-0006): small, synchronous, and trivially
 * identical to the export format. The known risk is that iOS Safari evicts
 * localStorage after seven days without interaction with the site, which is
 * why the app asks for persistent storage, nudges installation to the home
 * screen, and offers an export.
 */

import { parseProgress, ProgressInvalidError, ProgressTooNewError, type Progress } from './core/progress.ts'

const KEY = 'keiko.progress'
const BACKUP_KEY = 'keiko.progress.bak'

export interface LoadResult {
  progress: Progress | null
  /** Set when a stored document could not be read, for an honest message. */
  error: string | null
  /** True when the stored document was newer than this app and left alone. */
  tooNew: boolean
}

export function loadProgress(): LoadResult {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return { progress: null, error: 'This browser is blocking local storage, so progress cannot be saved.', tooNew: false }
  }
  if (raw === null) return { progress: null, error: null, tooNew: false }

  try {
    return { progress: parseProgress(JSON.parse(raw)), error: null, tooNew: false }
  } catch (cause) {
    if (cause instanceof ProgressTooNewError) {
      return { progress: null, error: cause.message, tooNew: true }
    }
    // A corrupt document: try the backup before giving up on the student's work.
    const recovered = tryBackup()
    if (recovered !== null) {
      return {
        progress: recovered,
        error: 'The saved progress was damaged, so the last good backup was restored.',
        tooNew: false,
      }
    }
    const reason = cause instanceof ProgressInvalidError ? cause.message : 'the saved data could not be read'
    return { progress: null, error: `${reason} Starting fresh.`, tooNew: false }
  }
}

function tryBackup(): Progress | null {
  try {
    const raw = localStorage.getItem(BACKUP_KEY)
    if (raw === null) return null
    return parseProgress(JSON.parse(raw))
  } catch {
    return null
  }
}

/**
 * Save, keeping the previous document as a backup first (ADR-0006), so a bug
 * in a future migration cannot destroy the only copy.
 */
export function saveProgress(progress: Progress): { ok: boolean; error?: string } {
  try {
    const previous = localStorage.getItem(KEY)
    if (previous !== null) localStorage.setItem(BACKUP_KEY, previous)
    localStorage.setItem(KEY, JSON.stringify(progress))
    return { ok: true }
  } catch (cause) {
    const full = cause instanceof DOMException && cause.name === 'QuotaExceededError'
    return {
      ok: false,
      error: full
        ? 'There is no room left in this browser s storage, so progress was not saved.'
        : 'Progress could not be saved in this browser.',
    }
  }
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(KEY)
    localStorage.removeItem(BACKUP_KEY)
  } catch {
    // Nothing useful to do: the caller is resetting anyway.
  }
}

/**
 * Ask the browser to keep this site's storage. On iOS Safari this is usually
 * granted once the site is installed to the home screen, which is the real
 * mitigation for seven-day eviction.
 */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist === undefined) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/** Load the compiled content package. Same-origin only (NFR-021). */
export async function fetchContent(base: string): Promise<unknown> {
  const response = await fetch(`${base}keiko-content.json`, { credentials: 'omit', cache: 'no-cache' })
  if (!response.ok) throw new Error(`could not load the syllabus (HTTP ${response.status})`)
  return (await response.json()) as unknown
}
