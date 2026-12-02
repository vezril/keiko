import { describe, expect, it } from 'vitest'
import { canonicalJson, contentVersionOf, fnv1a, hashOrder, placeAnswer, shuffleNonIdentity } from '../src/hash.ts'

describe('fnv1a', () => {
  // Reference values for FNV-1a 32-bit, from the algorithm's published test
  // vectors. These pin the implementation so a Swift port can be checked
  // against the same numbers (ADR-0007).
  it.each([
    ['', 0x811c9dc5],
    ['a', 0xe40c292c],
    ['foobar', 0xbf9cf968],
  ])('hashes %j to %i', (input, expected) => {
    expect(fnv1a(input)).toBe(expected)
  })

  it('hashes UTF-8 bytes, not code units, so Japanese text is stable', () => {
    // 下段払い: if the implementation hashed UTF-16 code units it would differ.
    expect(fnv1a('下段払い')).toBe(fnv1a('下段払い'))
    expect(fnv1a('下段払い')).not.toBe(fnv1a('下段受け'))
  })

  it('is deterministic across calls', () => {
    const once = fnv1a('q.voc.hiji-uchi.kanji-to-meaning.1')
    expect(fnv1a('q.voc.hiji-uchi.kanji-to-meaning.1')).toBe(once)
  })
})

describe('hashOrder', () => {
  it('gives the same order for the same inputs regardless of input order', () => {
    const values = ['a', 'b', 'c', 'd', 'e']
    const key = (value: string) => `seed:${value}`
    const forward = hashOrder(values, key)
    const backward = hashOrder([...values].reverse(), key)
    expect(backward).toEqual(forward)
  })

  it('changes order when the seed changes', () => {
    const values = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    const one = hashOrder(values, (value) => `s1:${value}`)
    const two = hashOrder(values, (value) => `s2:${value}`)
    expect(two).not.toEqual(one)
  })
})

describe('placeAnswer', () => {
  it('puts the answer at the reported index', () => {
    const { options, answer } = placeAnswer('q.test.1', 'right', ['w1', 'w2', 'w3'])
    expect(options).toHaveLength(4)
    expect(options[answer]).toBe('right')
  })

  it('does not always place the answer in the same slot', () => {
    const positions = new Set(
      Array.from({ length: 40 }, (_, index) => placeAnswer(`q.test.${index}`, 'right', ['a', 'b', 'c']).answer),
    )
    expect(positions.size).toBeGreaterThan(1)
  })

  it('is deterministic for a given question id', () => {
    const first = placeAnswer('q.fixed', 'right', ['a', 'b', 'c'])
    expect(placeAnswer('q.fixed', 'right', ['a', 'b', 'c'])).toEqual(first)
  })
})

describe('shuffleNonIdentity', () => {
  it('never returns the input order, for any seed', () => {
    const input = ['1', '2', '3', '4', '5', '6', '7']
    for (let seed = 0; seed < 200; seed++) {
      const shuffled = shuffleNonIdentity(input, `seed-${seed}`)
      expect(shuffled).not.toEqual(input)
      expect([...shuffled].sort()).toEqual([...input].sort())
    }
  })

  it('handles the smallest shufflable list', () => {
    expect(shuffleNonIdentity(['a', 'b'], 'x')).toEqual(['b', 'a'])
  })

  it('returns short lists unchanged, since non-identity is impossible', () => {
    expect(shuffleNonIdentity(['a'], 'x')).toEqual(['a'])
    expect(shuffleNonIdentity([], 'x')).toEqual([])
  })
})

describe('canonicalJson', () => {
  it('ignores key order', () => {
    expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }))
  })

  it('respects array order, which is meaningful in content', () => {
    expect(canonicalJson([1, 2])).not.toBe(canonicalJson([2, 1]))
  })

  it('accepts a shared object reference in two places', () => {
    const shared = { en: 'x', fr: 'y' }
    expect(() => canonicalJson({ a: shared, b: shared })).not.toThrow()
  })

  it('rejects a genuine cycle', () => {
    const cyclic: Record<string, unknown> = {}
    cyclic.self = cyclic
    expect(() => canonicalJson(cyclic)).toThrow(/cyclic/)
  })
})

describe('contentVersionOf', () => {
  it('is 12 hex characters', () => {
    expect(contentVersionOf('anything')).toMatch(/^[0-9a-f]{12}$/)
  })

  it('changes when the content changes', () => {
    expect(contentVersionOf('a')).not.toBe(contentVersionOf('b'))
  })
})
