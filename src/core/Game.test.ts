import { describe, it, expect } from 'vitest'
import { MAIN_BLOOM_THRESHOLD, createMainBloomPass, mainBloomThresholdFor } from './Game'

describe('Main bloom pass (DW-3)', () => {
  it('exports MAIN_BLOOM_THRESHOLD equal to 0.85', () => {
    expect(MAIN_BLOOM_THRESHOLD).toBe(0.85)
  })

  it('creates a pass with threshold 0.85, strength 0.4, radius 0.5', () => {
    const pass = createMainBloomPass(800, 600)
    expect(pass.threshold).toBe(0.85)
    expect(pass.strength).toBe(0.4)
    expect(pass.radius).toBe(0.5)
  })

  it('keeps threshold at 0.85 for medium quality', () => {
    expect(mainBloomThresholdFor('medium')).toBe(0.85)
  })

  it('keeps threshold at 0.85 for high quality', () => {
    expect(mainBloomThresholdFor('high')).toBe(0.85)
  })

  it('returns 0 threshold for low quality (pass disabled)', () => {
    expect(mainBloomThresholdFor('low')).toBe(0)
  })
})
