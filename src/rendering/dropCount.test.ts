import { describe, it, expect } from 'vitest'
import { computeDropCount } from './dropCount'

describe('computeDropCount (12-7)', () => {
  it('high quality at intensity 1.0 renders the full 3000 drops', () => {
    expect(computeDropCount(1.0, 'high')).toBe(3000)
  })

  it('medium quality at intensity 1.0 caps at 1000 drops', () => {
    expect(computeDropCount(1.0, 'medium')).toBe(1000)
  })

  it('low quality never renders drops', () => {
    expect(computeDropCount(1.0, 'low')).toBe(0)
    expect(computeDropCount(0.5, 'low')).toBe(0)
  })

  it('medium quality scales proportionally with intensity', () => {
    expect(computeDropCount(0.5, 'medium')).toBe(500)
  })

  it('zero intensity produces zero drops at every quality', () => {
    expect(computeDropCount(0, 'high')).toBe(0)
    expect(computeDropCount(0, 'medium')).toBe(0)
    expect(computeDropCount(0, 'low')).toBe(0)
  })

  it('never produces NaN, even at low quality (regression: divide by MAX_DROPS_LOW=0)', () => {
    expect(Number.isNaN(computeDropCount(1.0, 'low'))).toBe(false)
    expect(Number.isFinite(computeDropCount(1.0, 'low'))).toBe(true)
  })

  it('recomputing from a stored intensity gives the same result after a quality change', () => {
    const intensity = 0.7
    const high = computeDropCount(intensity, 'high')
    const medium = computeDropCount(intensity, 'medium')
    expect(high).toBe(2100)
    expect(medium).toBe(700)
    expect(medium).toBeLessThan(high)
  })
})
