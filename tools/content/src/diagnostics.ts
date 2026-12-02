/**
 * Check output. Every problem names the file, the item and the field, because
 * the owner edits content by hand and a diagnostic that only says "invalid" is
 * useless to them (FR-071 AC: the check names the entry and field).
 */

export type Severity = 'error' | 'warning'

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

  get errors(): Diagnostic[] {
    return this.entries.filter((entry) => entry.severity === 'error')
  }

  get warnings(): Diagnostic[] {
    return this.entries.filter((entry) => entry.severity === 'warning')
  }

  get ok(): boolean {
    return this.errors.length === 0
  }

  /** Human-readable report, grouped by severity, in a stable order. */
  format(): string {
    if (this.entries.length === 0) return 'No problems found.'
    const render = (entry: Diagnostic): string => {
      const where = [entry.file, entry.id, entry.field].filter(Boolean).join(' / ')
      const label = entry.severity === 'error' ? 'error' : 'warn '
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
    return lines.join('\n')
  }
}
