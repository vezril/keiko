/**
 * Repository hygiene scan (story 1.1 AC-4 and AC-5, NFR-060, NFR-021).
 *
 * The repository is public, so every committed byte is published. Two classes
 * of mistake are easy to make and expensive to undo, because git history keeps
 * them even after a later commit removes them:
 *
 *  1. A secret: an API key or token pasted into a file.
 *  2. A private path: `/Users/<name>/...`, which leaks the owner's name and
 *     the location of the private source notes the brief deliberately keeps
 *     out of this repo.
 *
 * It also enforces the runtime dependency allow-list: the apps must not gain
 * a network library or an analytics SDK, which is what keeps "no user data
 * leaves the device" true by construction rather than by review.
 */

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export interface Finding {
  file: string
  line: number
  rule: string
  message: string
  /** The matched text, truncated. Never the whole line, to avoid re-leaking. */
  evidence: string
}

/** Directories never worth scanning: generated, vendored, or version control. */
const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', 'dist', 'dev-dist', 'coverage', '.idea', '.vscode'])

/**
 * Binary and lock files: no secrets worth finding, lots of false positives.
 *
 * `scan.test.ts` is the scanner's own seeded-secret corpus. Its fixtures are
 * deliberately secret-shaped, so scanning it would always fail. It is excluded
 * by name rather than by a blanket "skip tests" rule, because a real secret
 * pasted into any other test file still matters.
 */
const SKIP_FILES = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'scan.test.ts'])
const SKIP_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz',
  '.woff', '.woff2', '.ttf', '.otf', '.mp3', '.mp4', '.mov', '.map',
])

interface Rule {
  name: string
  pattern: RegExp
  message: string
}

const RULES: Rule[] = [
  {
    name: 'aws-access-key',
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    message: 'looks like an AWS access key id',
  },
  {
    name: 'github-token',
    pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g,
    message: 'looks like a GitHub token',
  },
  {
    name: 'slack-token',
    pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
    message: 'looks like a Slack token',
  },
  {
    name: 'openai-key',
    pattern: /\bsk-[A-Za-z0-9_-]{32,}\b/g,
    message: 'looks like an API secret key',
  },
  {
    name: 'private-key',
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g,
    message: 'contains a private key block',
  },
  {
    name: 'google-api-key',
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    message: 'looks like a Google API key',
  },
  {
    name: 'jwt',
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    message: 'looks like a JSON Web Token',
  },
  {
    name: 'assigned-secret',
    // A quoted value of 16+ characters assigned to something named like a
    // secret. Deliberately ignores obvious placeholders.
    pattern:
      /\b(?:password|passwd|secret|api[_-]?key|apikey|auth[_-]?token|access[_-]?token|client[_-]?secret)\s*[:=]\s*['"]([^'"\s]{16,})['"]/gi,
    message: 'looks like a hard-coded secret',
  },
  {
    name: 'home-directory-path',
    // The owner's private notes live outside this repo and their path must
    // never appear in it (product brief, "Source content").
    pattern: /\/(?:Users|home)\/(?!runner\b|_{2,})[A-Za-z0-9][A-Za-z0-9._-]*\//g,
    message: 'contains an absolute path inside a user home directory',
  },
]

/** Values that look like secrets but are obviously not. */
const PLACEHOLDERS =
  /^(?:x{3,}|\*{3,}|\.{3,}|placeholder.*|example.*|changeme|your[\w-]*|<[^>]+>|\$\{[^}]+\}|dummy.*|redacted.*|todo|none|null|undefined|tests?|sample.*)$/i

/** Lines that opt out explicitly, for a rule's own test fixtures. */
const ALLOW_COMMENT = /keiko-scan-allow/

export function scanText(text: string, file: string): Finding[] {
  const findings: Finding[] = []
  const lines = text.split('\n')

  for (const [index, line] of lines.entries()) {
    if (ALLOW_COMMENT.test(line)) continue

    for (const rule of RULES) {
      // Each rule's regex is global, so reset between lines.
      rule.pattern.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = rule.pattern.exec(line)) !== null) {
        const captured = match[1] ?? match[0]
        if (PLACEHOLDERS.test(captured)) continue
        findings.push({
          file,
          line: index + 1,
          rule: rule.name,
          message: rule.message,
          evidence: redact(match[0]),
        })
        // One finding per rule per line is enough to act on.
        break
      }
    }
  }

  return findings
}

/** Show enough to locate the problem, not enough to republish the secret. */
function redact(value: string): string {
  if (value.length <= 12) return value
  return `${value.slice(0, 6)}…${value.slice(-3)} (${value.length} chars)`
}

function* walk(root: string, current = root): Generator<string> {
  for (const name of readdirSync(current).sort()) {
    const path = join(current, name)
    const stats = statSync(path)
    if (stats.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue
      yield* walk(root, path)
      continue
    }
    if (SKIP_FILES.has(name)) continue
    if (SKIP_EXTENSIONS.has(name.slice(name.lastIndexOf('.')))) continue
    if (stats.size > 2_000_000) continue
    yield path
  }
}

export function scanRepository(root: string): Finding[] {
  const findings: Finding[] = []
  for (const path of walk(root)) {
    let text: string
    try {
      text = readFileSync(path, 'utf8')
    } catch {
      continue
    }
    // Skip anything that is really binary.
    if (text.includes('\u0000')) continue
    findings.push(...scanText(text, relative(root, path).split(sep).join('/')))
  }
  return findings
}

// ---------------------------------------------------------------------------
// Dependency allow-list (story 1.1 AC-5)
// ---------------------------------------------------------------------------

/**
 * Runtime dependencies each app may have. Development tooling is not
 * restricted; what ships to a student's device is. Adding anything here needs
 * an ADR (story 1.1 Dev Notes).
 */
export const RUNTIME_ALLOW_LIST: Record<string, string[]> = {
  web: ['react', 'react-dom', 'ts-fsrs'],
}

export function checkDependencies(root: string): Finding[] {
  const findings: Finding[] = []

  for (const [workspace, allowed] of Object.entries(RUNTIME_ALLOW_LIST)) {
    const manifestPath = join(root, workspace, 'package.json')
    if (!existsSync(manifestPath)) continue
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      dependencies?: Record<string, string>
    }
    for (const name of Object.keys(manifest.dependencies ?? {})) {
      if (allowed.includes(name)) continue
      findings.push({
        file: `${workspace}/package.json`,
        line: 1,
        rule: 'runtime-dependency',
        message:
          `"${name}" is not on the ${workspace} runtime allow-list (${allowed.join(', ')}). ` +
          'Adding a runtime dependency needs an ADR.',
        evidence: name,
      })
    }
    // An exact pin, so a transitive update cannot change what ships.
    for (const [name, version] of Object.entries(manifest.dependencies ?? {})) {
      if (/^[0-9]/.test(version)) continue
      findings.push({
        file: `${workspace}/package.json`,
        line: 1,
        rule: 'dependency-pin',
        message: `"${name}" must be pinned to an exact version, found "${version}"`,
        evidence: version,
      })
    }
  }

  return findings
}

export function formatFindings(findings: Finding[]): string {
  if (findings.length === 0) return 'Repository scan: clean.'
  const lines = [`Repository scan: ${findings.length} problem(s).`, '']
  for (const finding of findings) {
    lines.push(`  ${finding.file}:${finding.line}  [${finding.rule}] ${finding.message}`)
    lines.push(`      found: ${finding.evidence}`)
  }
  lines.push('')
  lines.push('  The repository is public and git history keeps whatever is committed.')
  lines.push('  If a real secret reached a commit, rotate it before rewriting history.')
  return lines.join('\n')
}
