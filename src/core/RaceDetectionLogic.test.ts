import { describe, it, expect } from 'vitest'
import { WallHitTracker } from '../racing/WallHitTracker'

function getCountdownDisplay(timer: number): { step: number; display: string | number; transition: boolean } {
  const stepDuration = 1.0
  const step = Math.floor(timer / stepDuration)

  let display: string | number = ''
  if (step < 3) {
    display = 3 - step
  } else if (step === 4) {
    display = 'GO!'
  }

  return { step, display, transition: timer >= 5.0 }
}

describe('Race Detection Logic (10-2-UNIT-04)', () => {
  describe('wall hit detection', () => {
    it('hard braking without a barrier collision does NOT count as a wall hit', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerSpeedDrop(30, 5)
      expect(result).toBe(false)
      expect(tracker.wallHits).toBe(0)
    })

    it('driving onto grass (speed change, no collision) does NOT count as a wall hit', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerSpeedDrop(60, 30)
      expect(result).toBe(false)
      expect(tracker.wallHits).toBe(0)
    })

    it('a barrier collision event increments wall hits', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerCollision(101, 201, true, 101, new Set([201]))
      expect(result).toBe(true)
      expect(tracker.wallHits).toBe(1)
    })

    it('cooldown blocks re-detection within 0.5s', () => {
      const tracker = new WallHitTracker(0.5)
      tracker.registerCollision(101, 201, true, 101, new Set([201]))
      const second = tracker.registerCollision(101, 201, true, 101, new Set([201]))
      expect(second).toBe(false)
      expect(tracker.wallHits).toBe(1)
    })

    it('cooldown decays over time and allows a hit after 0.5s', () => {
      const tracker = new WallHitTracker(0.5)
      tracker.registerCollision(101, 201, true, 101, new Set([201]))
      tracker.update(0.5)
      const second = tracker.registerCollision(101, 201, true, 101, new Set([201]))
      expect(second).toBe(true)
      expect(tracker.wallHits).toBe(2)
    })
  })

  describe('countdown', () => {
    it('step 0 at timer=0.5: displays "3"', () => {
      const { step, display } = getCountdownDisplay(0.5)
      expect(step).toBe(0)
      expect(display).toBe(3)
    })

    it('step 1 at timer=1.5: displays "2"', () => {
      const { step, display } = getCountdownDisplay(1.5)
      expect(step).toBe(1)
      expect(display).toBe(2)
    })

    it('step 2 at timer=2.5: displays "1"', () => {
      const { step, display } = getCountdownDisplay(2.5)
      expect(step).toBe(2)
      expect(display).toBe(1)
    })

    it('step 4 at timer=4.0: displays "GO!"', () => {
      const { step, display } = getCountdownDisplay(4.0)
      expect(step).toBe(4)
      expect(display).toBe('GO!')
    })

    it('transition at timer >= 5.0', () => {
      const { transition } = getCountdownDisplay(5.0)
      expect(transition).toBe(true)
    })

    it('no transition at timer < 5.0', () => {
      const { transition } = getCountdownDisplay(4.9)
      expect(transition).toBe(false)
    })
  })
})
