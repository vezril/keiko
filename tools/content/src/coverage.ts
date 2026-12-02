/**
 * Requirement coverage (story 4.3 AC-4).
 *
 * No requirement should be silently untested. This parses every FR and NFR
 * out of the PRD, scans the repository for citations of each, and reports
 * which are covered by a test, which are only referenced in source, and which
 * nothing mentions at all.
 *
 * It fails the build on an uncovered requirement unless that requirement is
 * **explicitly exempted with a reason** in `docs/coverage-exemptions.yaml`.
 * Exemptions are also checked: one that names an unknown requirement, or one
 * whose requirement has since become covered, is itself a failure. That is
 * what stops the exemption list from quietly becoming a place where
 * requirements go to be forgotten.
 *
 * A citation means the ID appears in the file. That is a deliberately loose
 * definition: it rewards writing the requirement ID next to the code or test
 * that honours it, which is the habit worth having, and it cannot prove the
 * test actually exercises the requirement. The report says so rather than
 * implying more rigour than it has.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { parse } from 'yaml'

export type Priority = 'M' | 'S' | 'C' | 'unknown'

export interface Requirement {
  id: string
  priority: Priority
  title: string
}

export interface Citation {
  file: string
  /** True when the citing file is a test. */
  test: boolean
}

export interface RequirementCoverage extends Requirement {
  citations: Citation[]
  testedIn: string[]
  referencedIn: string[]
  covered: boolean
  exempt: { reason: string } | null
}

export interface CoverageReport {
  requirements: RequirementCoverage[]
  /** Requirements with no test citation and no exemption. */
  uncovered: RequirementCoverage[]
  /** Exemptions naming a requirement that does not exist. */
  unknownExemptions: string[]
  /** Exemptions whose requirement is now covered, so the exemption is stale. */
  staleExemptions: string[]
  counts: { total: number; tested: number; referencedOnly: number; uncited: number; exempt: number }
}

const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', 'dist', 'dev-dist', 'coverage', '.idea', '.vscode'])

/**
 * The coverage tool's own test file uses requirement IDs as fixture data, in a
 * synthetic PRD it writes to a temp directory. Counting those as citations
 * would make this tool report itself as covering requirements it merely talks
 * about, which is exactly the false confidence it exists to prevent. Excluded
 * by name, the same way the repository scanner excludes its own
 * deliberately-secret-shaped fixtures.
 */
const SKIP_FILES = new Set(['coverage.test.ts'])
const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.mjs', '.js', '.yaml', '.yml', '.json', '.css', '.html'])
const ID_PATTERN = /\b(?:FR|NFR)-\d{3}\b/g

/** Parse the PRD's functional and non-functional requirements. */
export function parseRequirements(prdPath: string): Requirement[] {
  const text = readFileSync(prdPath, 'utf8')
  const requirements = new Map<string, Requirement>()

  // Functional: **FR-001 (M)** The content model SHALL ...
  for (const match of text.matchAll(/\*\*(FR-\d{3})\s*\(([MSC])\)\*\*\s*(.+)/g)) {
    requirements.set(match[1]!, {
      id: match[1]!,
      priority: match[2] as Priority,
      title: summarise(match[3]!),
    })
  }

  // Non-functional: a table row | NFR-001 | M | description | verification |
  for (const match of text.matchAll(/^\|\s*(NFR-\d{3})\s*\|\s*([MSC])?\s*\|\s*([^|]+)\|/gm)) {
    requirements.set(match[1]!, {
      id: match[1]!,
      priority: (match[2] ?? 'unknown') as Priority,
      title: summarise(match[3]!),
    })
  }

  return [...requirements.values()].sort((a, b) => (a.id < b.id ? -1 : 1))
}

function summarise(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  const sentence = cleaned.split(/(?<=\.)\s/)[0] ?? cleaned
  return sentence.length > 140 ? `${sentence.slice(0, 137)}...` : sentence
}

function isTestFile(path: string): boolean {
  return /\.test\.[cm]?tsx?$/.test(path) || path.includes(`${sep}test${sep}`) || path.includes('/test/')
}

function* walk(root: string, current = root): Generator<string> {
  if (!existsSync(current)) return
  for (const name of readdirSync(current).sort()) {
    const path = join(current, name)
    const stats = statSync(path)
    if (stats.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue
      yield* walk(root, path)
      continue
    }
    if (SKIP_FILES.has(name)) continue
    if (!CODE_EXTENSIONS.has(name.slice(name.lastIndexOf('.')))) continue
    if (stats.size > 2_000_000) continue
    yield path
  }
}

export interface ExemptionFile {
  exemptions?: Record<string, string>
}

export function readExemptions(path: string): Record<string, string> {
  if (!existsSync(path)) return {}
  const parsed = parse(readFileSync(path, 'utf8'), { version: '1.2' }) as ExemptionFile | null
  return parsed?.exemptions ?? {}
}

/**
 * Build the report. `searchRoots` are scanned for citations; the docs tree is
 * deliberately NOT one of them, because a requirement being described in a
 * document is not evidence that anything implements or tests it.
 */
export function buildCoverage(
  prdPath: string,
  searchRoots: readonly string[],
  exemptionsPath: string,
  repoRoot: string,
): CoverageReport {
  const requirements = parseRequirements(prdPath)
  const known = new Set(requirements.map((requirement) => requirement.id))
  const exemptions = readExemptions(exemptionsPath)

  const citations = new Map<string, Citation[]>()
  for (const root of searchRoots) {
    for (const path of walk(root)) {
      let text: string
      try {
        text = readFileSync(path, 'utf8')
      } catch {
        continue
      }
      const found = new Set(text.match(ID_PATTERN) ?? [])
      if (found.size === 0) continue
      const display = relative(repoRoot, path).split(sep).join('/')
      const test = isTestFile(path)
      for (const id of found) {
        if (!known.has(id)) continue
        const list = citations.get(id) ?? []
        list.push({ file: display, test })
        citations.set(id, list)
      }
    }
  }

  const coverage: RequirementCoverage[] = requirements.map((requirement) => {
    const found = citations.get(requirement.id) ?? []
    const testedIn = found.filter((citation) => citation.test).map((citation) => citation.file)
    const referencedIn = found.filter((citation) => !citation.test).map((citation) => citation.file)
    const reason = exemptions[requirement.id]
    return {
      ...requirement,
      citations: found,
      testedIn,
      referencedIn,
      covered: testedIn.length > 0,
      exempt: reason === undefined ? null : { reason },
    }
  })

  const uncovered = coverage.filter((requirement) => !requirement.covered && requirement.exempt === null)
  const unknownExemptions = Object.keys(exemptions).filter((id) => !known.has(id)).sort()
  const staleExemptions = coverage
    .filter((requirement) => requirement.covered && requirement.exempt !== null)
    .map((requirement) => requirement.id)

  return {
    requirements: coverage,
    uncovered,
    unknownExemptions,
    staleExemptions,
    counts: {
      total: coverage.length,
      tested: coverage.filter((requirement) => requirement.covered).length,
      referencedOnly: coverage.filter((r) => !r.covered && r.referencedIn.length > 0).length,
      uncited: coverage.filter((r) => r.citations.length === 0).length,
      exempt: coverage.filter((r) => r.exempt !== null).length,
    },
  }
}

/** A Markdown report, written to disk so it can be read and reviewed. */
export function formatCoverageMarkdown(report: CoverageReport): string {
  const { counts } = report
  const lines: string[] = [
    '# Requirement coverage',
    '',
    'Generated by `make coverage`. Do not edit by hand.',
    '',
    'A requirement counts as **tested** when its ID appears in a test file. That',
    'is a loose definition on purpose: it rewards citing the requirement next to',
    'the test that honours it, and it cannot prove the test truly exercises the',
    'requirement. Read it as "someone pointed this test at this requirement",',
    'not as proof of correctness.',
    '',
    `- ${counts.tested} of ${counts.total} requirements cited by a test`,
    `- ${counts.referencedOnly} cited in source but by no test`,
    `- ${counts.uncited} cited nowhere`,
    `- ${counts.exempt} explicitly exempted, with reasons`,
    '',
  ]

  if (report.uncovered.length > 0) {
    lines.push('## Uncovered and not exempted', '')
    lines.push('These fail the build.', '')
    for (const requirement of report.uncovered) {
      lines.push(`- **${requirement.id}** (${requirement.priority}) ${requirement.title}`)
    }
    lines.push('')
  }

  lines.push('## Every requirement', '', '| ID | Pri | Tested | Where | Requirement |', '|---|---|---|---|---|')
  for (const requirement of report.requirements) {
    const state =
      requirement.covered
        ? 'yes'
        : requirement.exempt !== null
          ? 'exempt'
          : requirement.referencedIn.length > 0
            ? 'source only'
            : 'no'
    const where =
      requirement.covered
        ? [...new Set(requirement.testedIn)].slice(0, 3).map((file) => `\`${file}\``).join(', ')
        : requirement.exempt !== null
          ? requirement.exempt.reason
          : [...new Set(requirement.referencedIn)].slice(0, 2).map((file) => `\`${file}\``).join(', ')
    lines.push(
      `| ${requirement.id} | ${requirement.priority} | ${state} | ${where || '-'} | ${requirement.title.replace(/\|/g, '\\|')} |`,
    )
  }

  return lines.join('\n') + '\n'
}

/** A short console summary. */
export function formatCoverageSummary(report: CoverageReport): string {
  const { counts } = report
  const lines = [
    `Requirement coverage: ${counts.tested}/${counts.total} cited by a test, ` +
      `${counts.referencedOnly} source only, ${counts.uncited} uncited, ${counts.exempt} exempt.`,
  ]

  if (report.uncovered.length > 0) {
    lines.push('', `${report.uncovered.length} requirement(s) with no test and no exemption:`)
    for (const requirement of report.uncovered) {
      lines.push(`  ${requirement.id} (${requirement.priority})  ${requirement.title}`)
    }
    lines.push('', 'Either cite the requirement from a test, or add it to')
    lines.push('docs/coverage-exemptions.yaml with a reason.')
  }

  if (report.unknownExemptions.length > 0) {
    lines.push('', `${report.unknownExemptions.length} exemption(s) name an unknown requirement:`)
    for (const id of report.unknownExemptions) lines.push(`  ${id}`)
  }

  if (report.staleExemptions.length > 0) {
    lines.push('', `${report.staleExemptions.length} exemption(s) are now covered and should be removed:`)
    for (const id of report.staleExemptions) lines.push(`  ${id}`)
  }

  return lines.join('\n')
}

export function coverageOk(report: CoverageReport): boolean {
  return (
    report.uncovered.length === 0 && report.unknownExemptions.length === 0 && report.staleExemptions.length === 0
  )
}
