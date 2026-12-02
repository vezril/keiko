/**
 * Seeded-secret corpus (story 1.1 AC-4).
 *
 * Every rule gets a line that should trip it and a line that should not. A
 * scanner nobody has tried to fool is a scanner that passes everything.
 */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkDependencies, scanRepository, scanText } from '../src/scan.ts'

const rules = (text: string) => scanText(text, 'test.txt').map((finding) => finding.rule)

describe('secret detection', () => {
  it.each([
    ['aws-access-key', 'const id = "AKIAIOSFODNN7EXAMPLE"'],
    ['github-token', 'token: ghp_1234567890abcdefghijklmnopqrstuvwxyz'],
    ['slack-token', 'SLACK=xoxb-123456789012-abcdefghijkl'],
    ['private-key', '-----BEGIN RSA PRIVATE KEY-----'],
    // A real Google key is "AIza" followed by exactly 35 characters.
    ['google-api-key', 'key=AIzaSyA1234567890abcdefghijklmnopqrstuv'],
    ['jwt', 'auth eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk'],
    ['assigned-secret', 'password = "s3cretValue12345678"'],
    ['assigned-secret', 'apiKey: \'abcdef0123456789abcdef\''],
  ])('catches a %s', (rule, line) => {
    expect(rules(line)).toContain(rule)
  })

  it('names the file and line', () => {
    const findings = scanText('fine\nfine\npassword = "s3cretValue12345678"', 'content/notes.yaml')
    expect(findings).toHaveLength(1)
    expect(findings[0]!.file).toBe('content/notes.yaml')
    expect(findings[0]!.line).toBe(3)
  })

  it('does not republish the secret in full', () => {
    const findings = scanText('token: ghp_1234567890abcdefghijklmnopqrstuvwxyz', 'f.ts')
    expect(findings[0]!.evidence).not.toContain('1234567890abcdefghijklmnopqrstuvwxyz')
    expect(findings[0]!.evidence).toMatch(/chars/)
  })

  it.each([
    'password = "changeme"',
    'apiKey: "your-api-key-here"',
    'secret = "<REDACTED>"',
    'api_key = "${API_KEY}"',
    'password: "placeholder"',
  ])('ignores the obvious placeholder in %j', (line) => {
    expect(rules(line)).toHaveLength(0)
  })

  it('respects an explicit opt-out marker', () => {
    expect(rules('const id = "AKIAIOSFODNN7EXAMPLE" // keiko-scan-allow')).toHaveLength(0)
  })
})

describe('private path detection (NFR-060)', () => {
  it.each([
    '/Users/someone/Documents/karate-notes.md',
    'source: /home/calvin/vault/belt-requirements.md',
    'cd /Users/jdoe/Code/keiko',
  ])('catches %j', (line) => {
    expect(rules(line)).toContain('home-directory-path')
  })

  it('allows the CI runner path, which is not a person', () => {
    expect(rules('/home/runner/work/keiko/keiko')).toHaveLength(0)
  })

  it('allows a path with no user name in it', () => {
    expect(rules('/usr/local/bin/node')).toHaveLength(0)
    expect(rules('./content/belts/white/belt.yaml')).toHaveLength(0)
  })
})

describe('scanning a tree', () => {
  it('finds a seeded file and skips generated directories', () => {
    const root = mkdtempSync(join(tmpdir(), 'keiko-scan-'))
    writeFileSync(join(root, 'clean.ts'), 'export const x = 1\n')
    writeFileSync(join(root, 'bad.ts'), 'const key = "AKIAIOSFODNN7EXAMPLE"\n')
    mkdirSync(join(root, 'node_modules'))
    writeFileSync(join(root, 'node_modules', 'dep.js'), 'const key = "AKIAIOSFODNN7EXAMPLE"\n')
    mkdirSync(join(root, 'build'))
    writeFileSync(join(root, 'build', 'out.json'), '{"k":"AKIAIOSFODNN7EXAMPLE"}\n')

    const findings = scanRepository(root)
    expect(findings.map((finding) => finding.file)).toEqual(['bad.ts'])
  })
})

// NFR-021: no third-party analytics, advertising or tracking code can reach
// either app, enforced by the runtime dependency allow-list rather than by
// review. NFR-060: no secret or private path is committed to a public repo.
describe('the runtime dependency allow-list (story 1.1 AC-5)', () => {
  function workspace(dependencies: Record<string, string>): string {
    const root = mkdtempSync(join(tmpdir(), 'keiko-deps-'))
    mkdirSync(join(root, 'web'))
    writeFileSync(join(root, 'web', 'package.json'), JSON.stringify({ name: '@keiko/web', dependencies }))
    return root
  }

  it('accepts the allowed runtime dependencies, pinned', () => {
    const root = workspace({ react: '19.3.1', 'react-dom': '19.3.1', 'ts-fsrs': '6.0.1' })
    expect(checkDependencies(root)).toHaveLength(0)
  })

  it('rejects a dependency that is not on the list', () => {
    const root = workspace({ react: '19.3.1', axios: '1.7.0' })
    const findings = checkDependencies(root)
    expect(findings.map((finding) => finding.evidence)).toContain('axios')
    expect(findings[0]!.message).toMatch(/needs an ADR/)
  })

  it('rejects a range instead of an exact pin', () => {
    const root = workspace({ react: '^19.0.0' })
    expect(checkDependencies(root).map((finding) => finding.rule)).toContain('dependency-pin')
  })
})
