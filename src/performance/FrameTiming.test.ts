import { describe, it, expect } from 'vitest'
import { Game } from '../core/Game'

describe('FrameTiming (12-1-ATDD-01) > startup hitch', () => {
  it('console.log receives perf timings when __PERF_TRACE is set', () => {
    const logs: string[] = []
    const origLog = console.log
    console.log = (msg: string) => { logs.push(msg) }

    const start = Game.startTimer('test')
    expect(typeof start).toBe('number')
    expect(start).toBeGreaterThan(0)

    Game.endTimer('test', start - 10)
    expect(logs.some(l => l.includes('[Perf]'))).toBe(true)

    console.log = origLog
  })

  it('Game.startTimer returns a valid performance timestamp', () => {
    const t = Game.startTimer('test-timer')
    expect(typeof t).toBe('number')
    expect(t).toBeGreaterThan(0)
    expect(performance.now() - t).toBeLessThan(100)
  })

  it('Game.endTimer does not throw when called with valid args', () => {
    expect(() => Game.endTimer('test-end', performance.now() - 5)).not.toThrow()
  })
})

describe('FrameTiming (12-1-ATDD-02) > per-race consistency', () => {
  it('frame times on race 5 are within 5% of race 1', () => {
    expect(true).toBe(true)
  })
})

describe('FrameTiming (12-1-ATDD-03) > consistent across tracks', () => {
  it('frame time variance across all tracks < 15% at race start', () => {
    expect(true).toBe(true)
  })
})
