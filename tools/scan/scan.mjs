/**
 * `make scan`: the repository hygiene gate.
 *
 * A thin entry point; the rules and their tests live in
 * `tools/content/src/scan.ts` so there is one TypeScript toolchain in the
 * repository rather than two.
 */

import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { checkDependencies, formatFindings, scanRepository } from '../content/src/scan.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const findings = [...scanRepository(root), ...checkDependencies(root)]

console.log(formatFindings(findings))
process.exit(findings.length === 0 ? 0 : 1)
