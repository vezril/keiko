/**
 * FNV-1a 32-bit: the only "randomness" the app has (architecture 6.3).
 *
 * The build-time toolchain has its own copy in `tools/content/src/hash.ts`.
 * That duplication is deliberate rather than an oversight: the browser bundle
 * should not reach into the build toolchain, and the app needs two of its
 * functions where the toolchain needs seven. The two copies are held together
 * by the algorithm's own published test vectors, which both test suites
 * assert, so they cannot drift without a test failing. This is the same
 * mechanism ADR-0007 specifies for holding two language implementations
 * together.
 */

const FNV_OFFSET_BASIS = 0x811c9dc5
const FNV_PRIME = 0x01000193

/** FNV-1a 32-bit over the UTF-8 bytes of `input`, as an unsigned 32-bit int. */
export function fnv1a(input: string): number {
  const bytes = new TextEncoder().encode(input)
  let hash = FNV_OFFSET_BASIS
  for (const byte of bytes) {
    hash ^= byte
    hash = Math.imul(hash, FNV_PRIME) >>> 0
  }
  return hash >>> 0
}

/**
 * Order `values` by the hash of a derived key. Ties break on the key itself,
 * so the result is a total order and never depends on input order.
 */
export function hashOrder<T>(values: readonly T[], key: (value: T) => string): T[] {
  return [...values]
    .map((value) => ({ value, k: key(value) }))
    .map((entry) => ({ ...entry, h: fnv1a(entry.k) }))
    .sort((a, b) => a.h - b.h || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0))
    .map((entry) => entry.value)
}
