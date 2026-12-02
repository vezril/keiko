/**
 * Calendar dates, not timestamps.
 *
 * Keiko stores `YYYY-MM-DD` local dates and nothing finer (architecture 6.4):
 * a timestamp would be a weak identifier, and the scheduler works in whole
 * days anyway. The scheduler is fed UTC midnight of the local date, so the
 * time of day and the device's time zone cannot change a due date.
 */

/** A local calendar date in `YYYY-MM-DD` form. */
export type DateOnly = string

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

export function isDateOnly(value: unknown): value is DateOnly {
  return typeof value === 'string' && DATE_ONLY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`))
}

/** Today, as the device's local calendar date. */
export function today(now: Date = new Date()): DateOnly {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** UTC midnight of a local date: the only form handed to the scheduler. */
export function toUtcMidnight(date: DateOnly): Date {
  return new Date(`${date}T00:00:00.000Z`)
}

/** The local date of a Date the scheduler returned (read back in UTC). */
export function fromScheduler(value: Date): DateOnly {
  return value.toISOString().slice(0, 10)
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: DateOnly, to: DateOnly): number {
  const ms = toUtcMidnight(to).getTime() - toUtcMidnight(from).getTime()
  return Math.round(ms / 86_400_000)
}

export function addDays(date: DateOnly, days: number): DateOnly {
  const result = new Date(toUtcMidnight(date).getTime() + days * 86_400_000)
  return result.toISOString().slice(0, 10)
}

/** True when `due` is today or earlier, so the item is ready for review. */
export function isDue(due: DateOnly, on: DateOnly): boolean {
  return daysBetween(due, on) >= 0
}

export function compareDates(a: DateOnly, b: DateOnly): number {
  return a < b ? -1 : a > b ? 1 : 0
}
