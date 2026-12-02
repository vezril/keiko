/**
 * The coverage gate's own tests.
 *
 * A gate nobody has tried to fool is not a gate. The important cases are the
 * ones that stop the exemption list from rotting: an exemption for a
 * requirement that no longer exists, and one for a requirement that has since
 * become covered.
 */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildCoverage, coverageOk, parseRequirements, readExemptions } from '../src/coverage.ts'

const PRD = `# PRD

### 3.1 Content model

**FR-001 (M)** The content model SHALL represent belts in a fixed order.
- AC1. Something.

**FR-002 (S)** A module SHOULD have a title.

**FR-003 (M)** An entry SHALL carry kanji and romaji.

## 4. Non-functional requirements

| ID | Pri | Requirement | Verification |
|---|---|---|---|
| NFR-001 | M | Offline: everything works with the network disabled. | Automated test |
| NFR-002 | S | Content size at most 5 MB. | Build report |
`

interface Tree {
  root: string
  prd: string
  exemptions: string
  search: string[]
}

function makeTree(files: Record<string, string>, exemptions = 'exemptions: {}'): Tree {
  const root = mkdtempSync(join(tmpdir(), 'keiko-coverage-'))
  mkdirSync(join(root, 'docs'), { recursive: true })
  writeFileSync(join(root, 'docs', 'prd.md'), PRD, 'utf8')
  writeFileSync(join(root, 'docs', 'coverage-exemptions.yaml'), exemptions, 'utf8')
  for (const [path, contents] of Object.entries(files)) {
    const target = join(root, path)
    mkdirSync(join(target, '..'), { recursive: true })
    writeFileSync(target, contents, 'utf8')
  }
  return {
    root,
    prd: join(root, 'docs', 'prd.md'),
    exemptions: join(root, 'docs', 'coverage-exemptions.yaml'),
    search: [join(root, 'src')],
  }
}

function report(files: Record<string, string>, exemptions?: string) {
  const tree = makeTree(files, exemptions)
  return buildCoverage(tree.prd, tree.search, tree.exemptions, tree.root)
}

describe('parsing requirements out of the PRD', () => {
  it('finds functional requirements with their priority', () => {
    const tree = makeTree({})
    const requirements = parseRequirements(tree.prd)
    const fr001 = requirements.find((requirement) => requirement.id === 'FR-001')!
    expect(fr001.priority).toBe('M')
    expect(fr001.title).toMatch(/belts in a fixed order/)
    expect(requirements.find((requirement) => requirement.id === 'FR-002')!.priority).toBe('S')
  })

  it('finds non-functional requirements from the table', () => {
    const tree = makeTree({})
    const requirements = parseRequirements(tree.prd)
    const nfr = requirements.find((requirement) => requirement.id === 'NFR-001')!
    expect(nfr.priority).toBe('M')
    expect(nfr.title).toMatch(/network disabled/)
  })

  it('finds every requirement and nothing else', () => {
    const tree = makeTree({})
    expect(parseRequirements(tree.prd).map((requirement) => requirement.id)).toEqual([
      'FR-001',
      'FR-002',
      'FR-003',
      'NFR-001',
      'NFR-002',
    ])
  })
})

describe('counting citations', () => {
  it('counts a citation in a test file as covered', () => {
    const result = report({ 'src/thing.test.ts': '// FR-001: covered here\n' })
    expect(result.requirements.find((requirement) => requirement.id === 'FR-001')!.covered).toBe(true)
  })

  it('does not count a citation in source as covered', () => {
    const result = report({ 'src/thing.ts': '// FR-001 is implemented here\n' })
    const fr001 = result.requirements.find((requirement) => requirement.id === 'FR-001')!
    expect(fr001.covered).toBe(false)
    expect(fr001.referencedIn).toHaveLength(1)
    expect(result.uncovered.map((requirement) => requirement.id)).toContain('FR-001')
  })

  it('recognises a test by its directory as well as its name', () => {
    const result = report({ 'src/test/thing.ts': '// FR-001\n' })
    expect(result.requirements.find((requirement) => requirement.id === 'FR-001')!.covered).toBe(true)
  })

  it('ignores an ID that is not a requirement', () => {
    const result = report({ 'src/thing.test.ts': '// FR-404 does not exist\n' })
    expect(result.requirements.every((requirement) => requirement.citations.length === 0)).toBe(true)
  })

  it('counts a requirement cited by several files once per file', () => {
    const result = report({
      'src/a.test.ts': '// FR-001\n',
      'src/b.test.ts': '// FR-001\n',
    })
    expect(result.requirements.find((requirement) => requirement.id === 'FR-001')!.testedIn).toHaveLength(2)
  })

  it('reports counts that add up', () => {
    const result = report({
      'src/a.test.ts': '// FR-001\n',
      'src/b.ts': '// FR-002\n',
    })
    expect(result.counts.total).toBe(5)
    expect(result.counts.tested).toBe(1)
    expect(result.counts.referencedOnly).toBe(1)
    expect(result.counts.uncited).toBe(3)
  })
})

describe('the gate', () => {
  it('fails while any requirement has no test and no exemption', () => {
    const result = report({ 'src/a.test.ts': '// FR-001\n' })
    expect(result.uncovered.length).toBeGreaterThan(0)
    expect(coverageOk(result)).toBe(false)
  })

  it('passes when everything is either covered or exempted with a reason', () => {
    const result = report(
      { 'src/a.test.ts': '// FR-001 FR-002 FR-003 NFR-001 NFR-002\n' },
      'exemptions: {}',
    )
    expect(result.uncovered).toHaveLength(0)
    expect(coverageOk(result)).toBe(true)
  })

  it('accepts an exemption in place of a test', () => {
    const result = report(
      { 'src/a.test.ts': '// FR-001 FR-002 FR-003 NFR-002\n' },
      'exemptions:\n  NFR-001: needs a real service worker\n',
    )
    expect(coverageOk(result)).toBe(true)
    expect(result.requirements.find((requirement) => requirement.id === 'NFR-001')!.exempt).toEqual({
      reason: 'needs a real service worker',
    })
  })

  // The two cases that stop the exemption list from rotting.
  it('fails on an exemption naming a requirement that does not exist', () => {
    const result = report(
      { 'src/a.test.ts': '// FR-001 FR-002 FR-003 NFR-001 NFR-002\n' },
      'exemptions:\n  FR-999: a requirement that was deleted or never existed\n',
    )
    expect(result.unknownExemptions).toEqual(['FR-999'])
    expect(coverageOk(result)).toBe(false)
  })

  it('fails on an exemption whose requirement is now covered', () => {
    const result = report(
      { 'src/a.test.ts': '// FR-001 FR-002 FR-003 NFR-001 NFR-002\n' },
      'exemptions:\n  FR-001: no longer true, a test covers this now\n',
    )
    expect(result.staleExemptions).toEqual(['FR-001'])
    expect(coverageOk(result)).toBe(false)
  })
})

describe('reading the exemption file', () => {
  it('returns nothing when the file is absent', () => {
    expect(readExemptions(join(tmpdir(), 'keiko-no-such-file.yaml'))).toEqual({})
  })

  it('reads reasons', () => {
    const tree = makeTree({}, 'exemptions:\n  FR-001: because reasons\n')
    expect(readExemptions(tree.exemptions)).toEqual({ 'FR-001': 'because reasons' })
  })
})
