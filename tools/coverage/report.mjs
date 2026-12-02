/**
 * `make coverage`: the requirement coverage gate (story 4.3 AC-4).
 *
 * The rules live in `tools/content/src/coverage.ts`, so the repository has one
 * TypeScript toolchain rather than two.
 */

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import {
  buildCoverage,
  coverageOk,
  formatCoverageMarkdown,
  formatCoverageSummary,
} from '../content/src/coverage.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const report = buildCoverage(
  join(root, 'docs', 'prd.md'),
  // Citations count from code and tests only. A requirement being described in
  // a document is not evidence that anything implements or tests it.
  [join(root, 'web', 'src'), join(root, 'tools'), join(root, 'content'), join(root, '.github')],
  join(root, 'docs', 'coverage-exemptions.yaml'),
  root,
)

writeFileSync(join(root, 'docs', 'coverage.md'), formatCoverageMarkdown(report), 'utf8')
console.log(formatCoverageSummary(report))
console.log('\nFull report: docs/coverage.md')
process.exit(coverageOk(report) ? 0 : 1)
