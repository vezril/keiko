/**
 * `keiko-content` CLI.
 *
 *   check  <contentDir> [--release]
 *   build  <contentDir> [--out <dir>] [--release]
 *   ledger <contentDir> [--write]
 *
 * Exit code 1 on any error, so CI and `make` fail on bad content (FR-071).
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Diagnostics } from './diagnostics.ts'
import { loadContent } from './load.ts'
import { checkContent } from './check.ts'
import { compile, serialise } from './compile.ts'
import { readLedgerFile, serialiseLedger, updateLedger, writeLedger } from './ledger.ts'
import { FIXTURES, writeFixture } from './fixtures.ts'

interface Args {
  command: string
  contentDir: string
  out: string | null
  release: boolean
  write: boolean
}

function parseArgs(argv: string[]): Args {
  const [command = '', ...rest] = argv
  const positional: string[] = []
  let out: string | null = null
  let release = false
  let write = false
  for (let index = 0; index < rest.length; index++) {
    const arg = rest[index]!
    if (arg === '--release') release = true
    else if (arg === '--write') write = true
    else if (arg === '--out') out = rest[++index] ?? null
    else if (arg.startsWith('--')) throw new Error(`unknown option ${arg}`)
    else positional.push(arg)
  }
  return { command, contentDir: positional[0] ?? 'content', out, release, write }
}

function run(argv: string[]): number {
  let args: Args
  try {
    args = parseArgs(argv)
  } catch (cause) {
    console.error(`keiko-content: ${(cause as Error).message}`)
    return 1
  }

  if (!['check', 'build', 'ledger', 'fixtures'].includes(args.command)) {
    console.error(
      'usage: keiko-content <check|build|ledger|fixtures> <contentDir> [--out <dir>] [--release] [--write]',
    )
    return 1
  }

  if (args.command === 'fixtures') return runFixtures(resolve(args.out ?? 'build/fixtures'))

  const contentDir = resolve(args.contentDir)

  if (args.command === 'ledger') return runLedger(contentDir, args.write)

  const diags = new Diagnostics()
  const raw = loadContent(contentDir, diags)
  checkContent(raw, diags, { release: args.release })

  const mode = args.release ? 'release' : 'authoring'
  let pkg = null
  if (diags.ok) {
    // Compiling runs the bank and lesson rules, which produce their own
    // diagnostics, so the exam pool and lesson checks also gate the build.
    pkg = compile(raw, diags)
  }

  console.log(`keiko-content ${args.command} (${mode} mode): ${contentDir}`)
  console.log(diags.format())

  if (!diags.ok) {
    console.error(`\nFAILED: ${diags.errors.length} error(s). Nothing was written.`)
    return 1
  }

  if (args.command === 'build') {
    if (pkg === null) {
      console.error('\nFAILED: could not compile the package.')
      return 1
    }
    const outDir = resolve(args.out ?? 'build')
    mkdirSync(outDir, { recursive: true })
    const target = join(outDir, 'keiko-content.json')
    writeFileSync(target, serialise(pkg), 'utf8')
    const counts = {
      belts: Object.keys(pkg.belts).length,
      modules: Object.keys(pkg.modules).length,
      items: Object.keys(pkg.items).length,
      lessons: Object.keys(pkg.lessons).length,
      questions: Object.keys(pkg.bank).length,
    }
    console.log(
      `\nWrote ${target}\n  contentVersion ${pkg.contentVersion}\n  ` +
        Object.entries(counts)
          .map(([key, value]) => `${value} ${key}`)
          .join(', '),
    )
  } else {
    console.log('\nOK')
  }

  return 0
}

/**
 * `ledger` loads the content without the full check, because the usual reason
 * to run it is that the check just failed on a missing ledger entry.
 */
function runLedger(contentDir: string, write: boolean): number {
  const diags = new Diagnostics()
  const raw = loadContent(contentDir, diags)
  if (!diags.ok) {
    console.error('keiko-content ledger: the content could not be read.')
    console.error(diags.format())
    return 1
  }

  const update = updateLedger(raw, readLedgerFile(contentDir))

  if (!write) {
    console.log(serialiseLedger(update.ledger))
    console.log(
      `# ${update.ledger.ids.length} id(s); ${update.added.length} would be added, ` +
        `${update.retired.length} would be retired. Re-run with --write to apply.`,
    )
    return 0
  }

  writeLedger(contentDir, update.ledger)
  console.log(`Wrote ${join(contentDir, 'id-ledger.yaml')}: ${update.ledger.ids.length} id(s).`)
  if (update.added.length > 0) console.log(`  added:   ${update.added.join(', ')}`)
  if (update.retired.length > 0) {
    console.log(`  retired: ${update.retired.join(', ')}`)
    console.log('  Set replacedBy on a retired id if the item was renamed rather than removed.')
  }
  return 0
}

/**
 * Compile the synthetic fixture family to JSON packages.
 *
 * These let the kata and the exam be built and tested before the owner
 * supplies the real kata, and they keep the real syllabus out of tests, where
 * unverified draft data must never become an expected value (ADR-0007).
 */
function runFixtures(outDir: string): number {
  mkdirSync(outDir, { recursive: true })
  let failed = 0

  for (const [name, build] of Object.entries(FIXTURES)) {
    const diags = new Diagnostics()
    const contentDir = writeFixture(build())
    const raw = loadContent(contentDir, diags)
    checkContent(raw, diags, { release: false })
    const pkg = diags.ok ? compile(raw, diags) : null

    if (pkg === null || !diags.ok) {
      // A broken fixture is a real failure: it means the family no longer
      // satisfies the rules real content has to satisfy.
      console.error(`fixture "${name}" does not pass the content check:`)
      console.error(diags.format())
      failed++
      continue
    }

    writeFileSync(join(outDir, `${name}.json`), serialise(pkg), 'utf8')
    const examEnabled = Object.values(pkg.belts).some((belt) => belt.exam?.enabled === true)
    console.log(
      `  ${name.padEnd(9)} ${pkg.contentVersion}  ` +
        `${Object.keys(pkg.items).length} items, ${Object.keys(pkg.lessons).length} lessons, ` +
        `${Object.keys(pkg.bank).length} questions${examEnabled ? ', exam enabled' : ''}`,
    )
  }

  if (failed > 0) {
    console.error(`\nFAILED: ${failed} fixture(s) did not compile.`)
    return 1
  }
  console.log(`\nWrote ${Object.keys(FIXTURES).length} fixture package(s) to ${outDir}`)
  return 0
}

process.exit(run(process.argv.slice(2)))
