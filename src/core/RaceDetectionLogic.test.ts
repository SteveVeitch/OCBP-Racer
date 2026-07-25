import { describe, it, expect, beforeEach } from 'vitest'

interface RaceState {
  wallHits: number
  wallHitCooldown: number
  lastSpeed: number
}

function detectWallHit(state: RaceState, currentSpeed: number): RaceState {
  const speedDelta = state.lastSpeed - currentSpeed
  let wallHits = state.wallHits
  let wallHitCooldown = state.wallHitCooldown

  if (wallHitCooldown <= 0 && state.lastSpeed > 5 && speedDelta > 20) {
    wallHits++
    wallHitCooldown = 0.5
  }
  wallHitCooldown = Math.max(0, wallHitCooldown - 1 / 60)

  return { wallHits, wallHitCooldown, lastSpeed: currentSpeed }
}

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
    it('triggers when lastSpeed=30, speedDelta=25, cooldown=0', () => {
      const state: RaceState = { wallHits: 0, wallHitCooldown: 0, lastSpeed: 30 }
      const result = detectWallHit(state, 5)

      expect(result.wallHits).toBe(1)
      expect(result.wallHitCooldown).toBeCloseTo(0.5 - 1 / 60, 4)
    })

    it('cooldown blocks re-detection at cd=0.3', () => {
      const state: RaceState = { wallHits: 1, wallHitCooldown: 0.3, lastSpeed: 30 }
      const result = detectWallHit(state, 5)

      expect(result.wallHits).toBe(1)
      expect(result.wallHitCooldown).toBeCloseTo(0.3 - 1 / 60, 4)
    })

    it('cooldown decays by 1/60 per frame', () => {
      const state: RaceState = { wallHits: 0, wallHitCooldown: 0.5, lastSpeed: 10 }
      const result = detectWallHit(state, 10)

      expect(result.wallHitCooldown).toBeCloseTo(0.5 - 1 / 60, 4)
    })

    it('does not trigger when lastSpeed <= 5', () => {
      const state: RaceState = { wallHits: 0, wallHitCooldown: 0, lastSpeed: 4 }
      const result = detectWallHit(state, 0)

      expect(result.wallHits).toBe(0)
    })

    it('does not trigger when speedDelta <= 20', () => {
      const state: RaceState = { wallHits: 0, wallHitCooldown: 0, lastSpeed: 30 }
      const result = detectWallHit(state, 11)

      expect(result.wallHits).toBe(0)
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
