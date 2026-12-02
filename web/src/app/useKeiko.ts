/**
 * The app's single source of state: content, progress and the scheduler.
 *
 * Progress is written through to localStorage on every change, because a
 * student on a phone closes the app without warning and there is no server to
 * fall back on.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { parsePackage, type ContentPackage } from '../core/content.ts'
import { emptyProgress, migrateToContent, type ContentMigrationReport, type Progress } from '../core/progress.ts'
import { createScheduler, type Scheduler } from '../core/scheduler.ts'
import { today as todayOf, type DateOnly } from '../core/dates.ts'
import { fetchContent, loadProgress, requestPersistence, saveProgress } from '../storage.ts'

export interface KeikoState {
  status: 'loading' | 'ready' | 'failed'
  pkg: ContentPackage | null
  scheduler: Scheduler | null
  progress: Progress | null
  today: DateOnly
  /** A problem worth telling the student about, rather than hiding. */
  notice: string | null
  error: string | null
  /** True when progress was reconciled against changed content. */
  migration: ContentMigrationReport | null
  readOnly: boolean
}

export interface KeikoApi extends KeikoState {
  update(next: Progress): void
  dismissNotice(): void
  reload(): void
}

const BASE = import.meta.env.BASE_URL

export function useKeiko(): KeikoApi {
  const [state, setState] = useState<KeikoState>({
    status: 'loading',
    pkg: null,
    scheduler: null,
    progress: null,
    today: todayOf(),
    notice: null,
    error: null,
    migration: null,
    readOnly: false,
  })
  const [reloadKey, setReloadKey] = useState(0)
  const cancelled = useRef(false)

  useEffect(() => {
    cancelled.current = false

    async function boot(): Promise<void> {
      try {
        const pkg = parsePackage(await fetchContent(BASE))
        // Built once at startup: constructing the FSRS scheduler is async, but
        // every scheduling call afterwards is synchronous (architecture 7.2).
        const scheduler = await createScheduler(pkg.srs)

        const stored = loadProgress()
        let notice = stored.error
        let progress: Progress
        let migration: ContentMigrationReport | null = null

        if (stored.tooNew) {
          // Never downgrade: show the app read-only rather than rewrite it.
          if (!cancelled.current) {
            setState({
              status: 'ready',
              pkg,
              scheduler,
              progress: emptyProgress(pkg),
              today: todayOf(),
              notice: stored.error,
              error: null,
              migration: null,
              readOnly: true,
            })
          }
          return
        }

        if (stored.progress === null) {
          progress = emptyProgress(pkg)
        } else {
          const result = migrateToContent(stored.progress, pkg)
          progress = result.progress
          if (
            result.report.moved.length > 0 ||
            result.report.dropped.length > 0 ||
            result.report.discardedSnapshots
          ) {
            migration = result.report
          }
          if (result.report.dropped.length > 0) {
            notice =
              `The syllabus changed: ${result.report.dropped.length} item(s) you had learned are no longer in it ` +
              'and were removed from review. Nothing else was affected.'
          }
          saveProgress(progress)
        }

        void requestPersistence()

        if (!cancelled.current) {
          setState({
            status: 'ready',
            pkg,
            scheduler,
            progress,
            today: todayOf(),
            notice,
            error: null,
            migration,
            readOnly: false,
          })
        }
      } catch (cause) {
        if (!cancelled.current) {
          setState((previous) => ({
            ...previous,
            status: 'failed',
            error: (cause as Error).message,
          }))
        }
      }
    }

    void boot()
    return () => {
      cancelled.current = true
    }
  }, [reloadKey])

  // The date can roll over while the app sits open on a phone overnight.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setState((previous) => {
        const now = todayOf()
        return now === previous.today ? previous : { ...previous, today: now }
      })
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const update = useCallback((next: Progress) => {
    setState((previous) => {
      if (previous.readOnly) return previous
      const saved = saveProgress(next)
      return {
        ...previous,
        progress: next,
        notice: saved.ok ? previous.notice : (saved.error ?? previous.notice),
      }
    })
  }, [])

  const dismissNotice = useCallback(() => {
    setState((previous) => ({ ...previous, notice: null }))
  }, [])

  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, status: 'loading', error: null }))
    setReloadKey((key) => key + 1)
  }, [])

  return useMemo(() => ({ ...state, update, dismissNotice, reload }), [state, update, dismissNotice, reload])
}
