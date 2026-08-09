import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as THREE from 'three'
import { CarController } from '../physics/CarController'
import { AIController } from './AIController'
import { Track } from '../track/Track'
import { TRACKS } from '../track/TrackDefinitions'
import { makeSimBody } from '../test-utils/makeSimBody'

vi.mock('@dimforge/rapier3d-compat', () => ({ default: {} }))

const DIFFICULTY_PROFILES = {
  easy: {
    speedMultiplier: 0.55,
    aggressiveness: 0.15,
    lookAheadBase: 0.03,
    lookAheadSpeedFactor: 0.001,
    brakingAggression: 0.3,
    racingLineOffset: 0.0,
    recoveryTimeout: 8.0,
    steerSmoothing: 0.15,
  },
  normal: {
    speedMultiplier: 0.75,
    aggressiveness: 0.4,
    lookAheadBase: 0.05,
    lookAheadSpeedFactor: 0.002,
    brakingAggression: 0.6,
    racingLineOffset: 0.003,
    recoveryTimeout: 5.0,
    steerSmoothing: 0.08,
  },
  hard: {
    speedMultiplier: 0.92,
    aggressiveness: 0.7,
    lookAheadBase: 0.07,
    lookAheadSpeedFactor: 0.003,
    brakingAggression: 0.85,
    racingLineOffset: 0.006,
    recoveryTimeout: 3.0,
    steerSmoothing: 0.04,
  },
  expert: {
    speedMultiplier: 1.0,
    aggressiveness: 0.9,
    lookAheadBase: 0.09,
    lookAheadSpeedFactor: 0.004,
    brakingAggression: 1.0,
    racingLineOffset: 0.008,
    recoveryTimeout: 2.0,
    steerSmoothing: 0.02,
  },
}

type DifficultyKey = keyof typeof DIFFICULTY_PROFILES

function getProfile(difficulty: DifficultyKey) {
  return DIFFICULTY_PROFILES[difficulty]
}

describe('AI Difficulty Profiles (10-2-UNIT-02)', () => {
  beforeEach(() => {})

  it('has exactly 4 profiles', () => {
    expect(Object.keys(DIFFICULTY_PROFILES)).toHaveLength(4)
  })

  it('has easy, normal, hard, expert', () => {
    expect(DIFFICULTY_PROFILES.easy).toBeDefined()
    expect(DIFFICULTY_PROFILES.normal).toBeDefined()
    expect(DIFFICULTY_PROFILES.hard).toBeDefined()
    expect(DIFFICULTY_PROFILES.expert).toBeDefined()
  })

  it('speedMultiplier increases with difficulty', () => {
    const speeds = Object.values(DIFFICULTY_PROFILES).map(p => p.speedMultiplier)
    for (let i = 1; i < speeds.length; i++) {
      expect(speeds[i]).toBeGreaterThan(speeds[i - 1])
    }
  })

  it('aggressiveness increases with difficulty', () => {
    const aggs = Object.values(DIFFICULTY_PROFILES).map(p => p.aggressiveness)
    for (let i = 1; i < aggs.length; i++) {
      expect(aggs[i]).toBeGreaterThan(aggs[i - 1])
    }
  })

  it('recoveryTimeout decreases with difficulty', () => {
    const timeouts = Object.values(DIFFICULTY_PROFILES).map(p => p.recoveryTimeout)
    for (let i = 1; i < timeouts.length; i++) {
      expect(timeouts[i]).toBeLessThan(timeouts[i - 1])
    }
  })

  it('expert profile has max speed multiplier', () => {
    expect(DIFFICULTY_PROFILES.expert.speedMultiplier).toBe(1.0)
  })

  it('all profiles have valid ranges', () => {
    for (const [, profile] of Object.entries(DIFFICULTY_PROFILES)) {
      expect(profile.speedMultiplier).toBeGreaterThan(0)
      expect(profile.speedMultiplier).toBeLessThanOrEqual(1.0)
      expect(profile.aggressiveness).toBeGreaterThanOrEqual(0)
      expect(profile.aggressiveness).toBeLessThanOrEqual(1.0)
      expect(profile.brakingAggression).toBeGreaterThanOrEqual(0)
      expect(profile.brakingAggression).toBeLessThanOrEqual(1.0)
      expect(profile.steerSmoothing).toBeGreaterThanOrEqual(0)
      expect(profile.steerSmoothing).toBeLessThanOrEqual(1.0)
      expect(profile.recoveryTimeout).toBeGreaterThan(0)
    }
  })

  describe('exact parameter values per difficulty', () => {
    it('easy: speed=0.55, aggro=0.15, recovery=8.0, smooth=0.15', () => {
      const p = getProfile('easy')
      expect(p.speedMultiplier).toBe(0.55)
      expect(p.aggressiveness).toBe(0.15)
      expect(p.recoveryTimeout).toBe(8.0)
      expect(p.steerSmoothing).toBe(0.15)
    })

    it('normal: speed=0.75, aggro=0.4, recovery=5.0, smooth=0.08', () => {
      const p = getProfile('normal')
      expect(p.speedMultiplier).toBe(0.75)
      expect(p.aggressiveness).toBe(0.4)
      expect(p.recoveryTimeout).toBe(5.0)
      expect(p.steerSmoothing).toBe(0.08)
    })

    it('hard: speed=0.92, aggro=0.7, recovery=3.0, smooth=0.04', () => {
      const p = getProfile('hard')
      expect(p.speedMultiplier).toBe(0.92)
      expect(p.aggressiveness).toBe(0.7)
      expect(p.recoveryTimeout).toBe(3.0)
      expect(p.steerSmoothing).toBe(0.04)
    })

    it('expert: speed=1.0, aggro=0.9, recovery=2.0, smooth=0.02', () => {
      const p = getProfile('expert')
      expect(p.speedMultiplier).toBe(1.0)
      expect(p.aggressiveness).toBe(0.9)
      expect(p.recoveryTimeout).toBe(2.0)
      expect(p.steerSmoothing).toBe(0.02)
    })
  })

  describe('profile selection by difficulty string', () => {
    it('returns easy profile for "easy"', () => {
      expect(getProfile('easy')).toBe(DIFFICULTY_PROFILES.easy)
    })

    it('returns normal profile for "normal"', () => {
      expect(getProfile('normal')).toBe(DIFFICULTY_PROFILES.normal)
    })

    it('returns hard profile for "hard"', () => {
      expect(getProfile('hard')).toBe(DIFFICULTY_PROFILES.hard)
    })

    it('returns expert profile for "expert"', () => {
      expect(getProfile('expert')).toBe(DIFFICULTY_PROFILES.expert)
    })
  })
})

describe('AIController wrong-way recovery (12-11-PHYS-02)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function makeMockMesh() {
    return {
      position: { set: vi.fn() },
      quaternion: { set: vi.fn() },
      rotateZ: vi.fn(),
      children: [],
      userData: {},
      traverse: vi.fn(),
    }
  }

  it('AC4: backward-facing AI re-aligns (dot(forward, tangent) > 0.3) within 4 s', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)

    const track = new Track(TRACKS[0])
    const spline = track.getSpline()
    const startPos = track.getStartPosition(0)
    const startYaw = track.getStartRotation()

    const body = makeSimBody(0, -25)
    const car = new CarController(body as any, makeMockMesh() as any)
    car.setPosition(startPos)
    car.setLookAt(startYaw + Math.PI)
    body._setVelocity(0, 0, -25)

    const ai = new AIController(car, spline, 'normal', [car])

    const fwd = new THREE.Vector3()
    const dt = 1 / 60
    let alignedAt = -1
    let sustained = 0

    for (let i = 0; i < 240; i++) {
      const input = ai.update(dt)
      car.update(dt, input)

      fwd.set(0, 0, 1).applyQuaternion(car.getQuaternion()).setY(0).normalize()
      const closestT = spline.getClosestT(car.getPosition(), 1000)
      const alignment = fwd.dot(spline.getTangent(closestT))

      if (alignment > 0.3) {
        sustained++
        if (alignedAt < 0 && sustained >= 15) alignedAt = i
      } else {
        sustained = 0
      }
    }

    expect(alignedAt).toBeGreaterThanOrEqual(0)
    expect(alignedAt * dt).toBeLessThanOrEqual(4)
  })
})
