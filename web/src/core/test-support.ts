/**
 * Locating generated packages from a test, whatever the working directory.
 *
 * Vitest's cwd differs between `npm run -w @keiko/web test` (the web
 * workspace) and `npx vitest --root web` (the repository root), and
 * `import.meta.url` is not a file URL under jsdom. So candidates are tried in
 * order rather than assuming one layout, and a miss says what to run.
 */

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function locate(candidates: readonly string[], hint: string): string {
  for (const candidate of candidates) {
    const path = resolve(candidate)
    if (existsSync(path)) return path
  }
  throw new Error(
    `could not find ${candidates[0]} (tried ${candidates.length} locations). Run \`${hint}\` first.`,
  )
}

/** The compiled real syllabus, as the app loads it. */
export function loadRealPackage(): unknown {
  const path = locate(
    ['public/keiko-content.json', 'web/public/keiko-content.json', '../web/public/keiko-content.json'],
    'make content',
  )
  return JSON.parse(readFileSync(path, 'utf8')) as unknown
}

/** A synthetic fixture package by name: base, two-belt, kata or exam. */
export function loadFixturePackage(name: string): unknown {
  const path = locate(
    [
      `../build/fixtures/${name}.json`,
      `build/fixtures/${name}.json`,
      `../../build/fixtures/${name}.json`,
    ],
    'npm run -w @keiko/content fixtures',
  )
  return JSON.parse(readFileSync(path, 'utf8')) as unknown
}
