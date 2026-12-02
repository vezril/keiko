/**
 * Check output. Every problem names the file, the item and the field, because
 * the owner edits content by hand and a diagnostic that only says "invalid" is
 * useless to them (FR-071 AC: the check names the entry and field).
 */

export type Severity = 'error' | 'warning' | 'info'

export interface Diagnostic {
  severity: Severity
  /** Stable machine-readable code, for tests and for the release report. */
  code: string
  message: string
  file?: string
  /** Item, module or belt ID the problem belongs to. */
  id?: string
  field?: string
}

export class Diagnostics {
  readonly entries: Diagnostic[] = []

  error(code: string, message: string, where: Omit<Diagnostic, 'severity' | 'code' | 'message'> = {}): void {
    this.entries.push({ severity: 'error', code, message, ...where })
  }

  warn(code: string, message: string, where: Omit<Diagnostic, 'severity' | 'code' | 'message'> = {}): void {
    this.entries.push({ severity: 'warning', code, message, ...where })
  }

  /**
   * Something the author should see but need not act on, such as the computed
   * guess-pass probability. Reported because the architecture makes the
   * check's own figure the authority over any hand calculation.
   */
  info(code: string, message: string, where: Omit<Diagnostic, 'severity' | 'code' | 'message'> = {}): void {
    this.entries.push({ severity: 'info', code, message, ...where })
  }

  get errors(): Diagnostic[] {
    return this.entries.filter((entry) => entry.severity === 'error')
  }

  get warnings(): Diagnostic[] {
    return this.entries.filter((entry) => entry.severity === 'warning')
  }

  get notes(): Diagnostic[] {
    return this.entries.filter((entry) => entry.severity === 'info')
  }

  get ok(): boolean {
    return this.errors.length === 0
  }

  /** Human-readable report, grouped by severity, in a stable order. */
  format(): string {
    if (this.entries.length === 0) return 'No problems found.'
    const render = (entry: Diagnostic): string => {
      const where = [entry.file, entry.id, entry.field].filter(Boolean).join(' / ')
      const label = entry.severity === 'error' ? 'error' : entry.severity === 'warning' ? 'warn ' : 'note '
      return `  ${label} [${entry.code}] ${where ? where + ': ' : ''}${entry.message}`
    }
    const lines: string[] = []
    if (this.errors.length > 0) {
      lines.push(`${this.errors.length} error${this.errors.length === 1 ? '' : 's'}:`)
      lines.push(...this.errors.map(render))
    }
    if (this.warnings.length > 0) {
      lines.push(`${this.warnings.length} warning${this.warnings.length === 1 ? '' : 's'}:`)
      lines.push(...this.warnings.map(render))
    }
    if (this.notes.length > 0) {
      lines.push(...this.notes.map(render))
    }
    return lines.join('\n')
  }
}
