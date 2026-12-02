/**
 * The only "randomness" in Keiko (architecture 6.3).
 *
 * FNV-1a 32-bit over UTF-8 bytes. Same inputs give the same questions and the
 * same option order on every platform, which is what makes the conformance
 * vectors reproducible. Nothing here may ever use Math.random.
 */

const FNV_OFFSET_BASIS = 0x811c9dc5
const FNV_PRIME = 0x01000193

/** FNV-1a 32-bit over the UTF-8 bytes of `input`. Returns an unsigned 32-bit int. */
export function fnv1a(input: string): number {
  const bytes = new TextEncoder().encode(input)
  let hash = FNV_OFFSET_BASIS
  for (const byte of bytes) {
    hash ^= byte
    // Multiply mod 2^32 without losing precision: Math.imul is exact here.
    hash = Math.imul(hash, FNV_PRIME) >>> 0
  }
  return hash >>> 0
}

/**
 * Order `values` deterministically by the hash of a derived key.
 * Ties break on the value's own string form, so the result is a total order.
 */
export function hashOrder<T>(values: readonly T[], key: (value: T) => string): T[] {
  return [...values]
    .map((value) => ({ value, k: key(value) }))
    .map((entry) => ({ ...entry, h: fnv1a(entry.k) }))
    .sort((a, b) => (a.h - b.h) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0))
    .map((entry) => entry.value)
}

/**
 * Place the answer among its distractors deterministically.
 * Returns the full option list and the answer's index in it.
 */
export function placeAnswer(
  questionId: string,
  answer: string,
  distractors: readonly string[],
): { options: string[]; answer: number } {
  const slots = distractors.length + 1
  const index = fnv1a(`${questionId}:answer`) % slots
  const options = [...distractors]
  options.splice(index, 0, answer)
  return { options, answer: index }
}

/**
 * A deterministic shuffle that is never the identity permutation (FR-020, FR-021).
 *
 * Fisher-Yates driven by successive hashes of `seed`. A list of fewer than two
 * entries cannot be non-identity, so it is returned unchanged; callers that
 * need the guarantee must not build ordering questions that short.
 */
export function shuffleNonIdentity<T>(values: readonly T[], seed: string): T[] {
  if (values.length < 2) return [...values]
  const result = [...values]
  let counter = 0
  const next = () => fnv1a(`${seed}:${counter++}`)
  for (let i = result.length - 1; i > 0; i--) {
    const j = next() % (i + 1)
    const a = result[i] as T
    const b = result[j] as T
    result[i] = b
    result[j] = a
  }
  // If the hash happened to produce the identity, rotate by one: still
  // deterministic, and guaranteed to differ from the input for length >= 2.
  const isIdentity = result.every((value, index) => value === values[index])
  if (isIdentity) {
    const first = result.shift() as T
    result.push(first)
  }
  return result
}

/**
 * The content version: a short hash of the compiled package's meaningful
 * content, used to detect content change on both platforms (FR-072) and gated
 * in CI to be equal across the two builds (NFR-041).
 */
export function contentVersionOf(canonical: string): string {
  // Two rounds over the canonical JSON with different salts, concatenated, so
  // the 12 hex characters carry more than 32 bits of discrimination.
  const a = fnv1a(`keiko:v1:${canonical}`)
  const b = fnv1a(`keiko:v2:${canonical}`)
  return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 12)
}

/**
 * Stable JSON stringify: object keys sorted at every level, so the content
 * version does not depend on key insertion order.
 */
export function canonicalJson(value: unknown): string {
  // Tracks the current path, not every object seen: the package is a DAG, so
  // the same `{en, fr}` object legitimately appears under several keys. Only a
  // reference back into the path being walked is a real cycle.
  const path = new Set<object>()
  const walk = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object') return node
    if (path.has(node)) throw new Error('cannot canonicalise a cyclic structure')
    path.add(node)
    try {
      if (Array.isArray(node)) return node.map(walk)
      const out: Record<string, unknown> = {}
      for (const key of Object.keys(node as Record<string, unknown>).sort()) {
        const child = (node as Record<string, unknown>)[key]
        if (child !== undefined) out[key] = walk(child)
      }
      return out
    } finally {
      path.delete(node)
    }
  }
  return JSON.stringify(walk(value))
}
