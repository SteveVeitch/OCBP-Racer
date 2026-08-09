/**
 * Deterministic seeded PRNG (mulberry32). The harness patches Math.random so
 * AI behavior is bit-reproducible across runs and commits.
 */
export type PRNG = () => number

export function mulberry32(seed: number): PRNG {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let originalRandom: (() => number) | null = null

/** Patch Math.random with a seeded PRNG. Restores the previous patch if any. */
export function seedRandom(seed: number): void {
  if (originalRandom === null) {
    originalRandom = Math.random
  }
  Math.random = mulberry32(seed)
}

/** Restore the original Math.random (no-op if it was never patched). */
export function restoreRandom(): void {
  if (originalRandom !== null) {
    Math.random = originalRandom
    originalRandom = null
  }
}
