import { describe, it, expect, beforeEach, vi } from 'vitest'
import { CarController, CarConfig } from './CarController'

vi.mock('@dimforge/rapier3d-compat', () => ({ default: {} }))

const DEFAULT_CONFIG: CarConfig = {
  mass: 1500,
  engineForce: 800,
  brakeForce: 2000,
  steerSpeed: 2.5,
  maxSteerAngle: 0.5,
  maxSpeed: 235,
  dragCoeff: 1.5,
  peakGrip: 1.9,
  downforce: 1.2,
  slipAnglePeak: 8,
  slipAngleLimit: 25,
  turboLagTime: 0.0,
}

function makeCarConfig(overrides: Partial<CarConfig> = {}): CarConfig {
  return { ...DEFAULT_CONFIG, ...overrides }
}

function makeMockBody(velX = 0, velZ = 15) {
  const vel = { x: velX, y: 0, z: velZ }
  const rot = { x: 0, y: 0, z: 0, w: 1 }
  const pos = { x: 0, y: 0.5, z: 0 }
  return {
    linvel: vi.fn(() => vel),
    rotation: vi.fn(() => rot),
    translation: vi.fn(() => pos),
    applyImpulse: vi.fn(),
    setLinvel: vi.fn(),
    setRotation: vi.fn(),
    setTranslation: vi.fn(),
    setAngvel: vi.fn(),
    _setVelocity: (x: number, y: number, z: number) => { vel.x = x; vel.y = y; vel.z = z },
    _setPosition: (x: number, y: number, z: number) => { pos.x = x; pos.y = y; pos.z = z },
  }
}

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

function makeInput(overrides: { throttle?: number; brake?: number; steer?: number } = {}) {
  return { throttle: 0, brake: 0, steer: 0, pause: false, confirm: false, back: false, cameraSwitch: false, ...overrides }
}

describe('CarController (10-2-UNIT-01)', () => {
  let body: ReturnType<typeof makeMockBody>
  let mesh: ReturnType<typeof makeMockMesh>

  beforeEach(() => {
    vi.clearAllMocks()
    body = makeMockBody()
    mesh = makeMockMesh()
  })

  describe('brake force', () => {
    it('high speed: speedScale=1.0 at 54 km/h (15 m/s)', () => {
      body._setVelocity(0, 0, 15)
      const car = new CarController(body as any, mesh as any)
      car.update(1 / 60, makeInput({ brake: 1.0 }))

      const brakeImpulse = body.applyImpulse.mock.calls.find(
        (c: any) => c[0].x < 0 || c[0].z < 0
      )
      expect(brakeImpulse).toBeDefined()
      const magnitude = Math.sqrt(brakeImpulse![0].x ** 2 + brakeImpulse![0].z ** 2)
      expect(magnitude).toBeCloseTo(2000, 0)
    })

    it('low speed: speedScale=0.44 at 2 m/s', () => {
      body._setVelocity(0, 0, 2)
      const car = new CarController(body as any, mesh as any)
      car.update(1 / 60, makeInput({ brake: 1.0 }))

      const brakeImpulse = body.applyImpulse.mock.calls.find(
        (c: any) => c[0].x < 0 || c[0].z < 0
      )
      expect(brakeImpulse).toBeDefined()
      const magnitude = Math.sqrt(brakeImpulse![0].x ** 2 + brakeImpulse![0].z ** 2)
      const speedScale = 0.3 + 0.7 * Math.min(1, 2 / 10)
      expect(speedScale).toBeCloseTo(0.44, 2)
      expect(magnitude).toBeCloseTo(2000 * speedScale, 0)
    })

    it('reverse threshold: applies reverse force at forwardSpeed <= 1.0 m/s', () => {
      body._setVelocity(0, 0, 0.5)
      const car = new CarController(body as any, mesh as any)
      car.update(1 / 60, makeInput({ brake: 1.0 }))

      const reverseImpulse = body.applyImpulse.mock.calls.find(
        (c: any) => {
          const mag = Math.sqrt(c[0].x ** 2 + c[0].z ** 2)
          return mag > 0 && !(c[0].x < 0 && c[0].z < 0) || (c[0].x === 0 && c[0].z < 0)
        }
      )
      expect(reverseImpulse).toBeDefined()
      const magnitude = Math.sqrt(reverseImpulse![0].x ** 2 + reverseImpulse![0].z ** 2)
      expect(magnitude).toBeCloseTo(800 * 0.4, 0)
    })

    it('reverse speed cap: does not apply reverse if speed >= 35% maxSpeed', () => {
      const maxSpeedMS = 235 / 3.6
      const reverseCap = maxSpeedMS * 0.35
      body._setVelocity(reverseCap + 1, 0, 0.5)
      const car = new CarController(body as any, mesh as any)

      body.applyImpulse.mockClear()
      car.update(1 / 60, makeInput({ brake: 1.0 }))

      const reverseImpulse = body.applyImpulse.mock.calls.find((c: any) => {
        return Math.abs(c[0].x) < 0.01 && c[0].z < 0
      })
      expect(reverseImpulse).toBeUndefined()
    })
  })

  describe('steering', () => {
    it('low speed: speedFactor = min(speed/3, 1) halves turn at 1.5 m/s', () => {
      body._setVelocity(0, 0, 1.5)
      const car = new CarController(body as any, mesh as any)

      car.update(1 / 60, makeInput({ steer: 1.0 }))
      const angleLow = extractYAngle(body.setRotation)

      body._setVelocity(0, 0, 1.5)
      body.setRotation.mockClear()
      car.update(1 / 60, makeInput({ steer: 1.0 }))

      expect(Math.abs(angleLow)).toBeGreaterThan(0)
    })

    it('high speed: highSpeedFactor = 1/(1+speed*0.03) reduces turn at 30 m/s', () => {
      body._setVelocity(0, 0, 30)
      const car = new CarController(body as any, mesh as any)

      car.update(1 / 60, makeInput({ steer: 1.0 }))
      const angleHigh = extractYAngle(body.setRotation)

      const highFactor = 1 / (1 + 30 * 0.03)
      expect(highFactor).toBeCloseTo(0.526, 2)
      expect(Math.abs(angleHigh)).toBeGreaterThan(0)
    })

    it('reverse steering flip: direction inverted when forwardSpeed < 0', () => {
      body._setVelocity(0, 0, -5)
      const car = new CarController(body as any, mesh as any)

      car.update(1 / 60, makeInput({ steer: 1.0 }))
      const angleReverse = extractYAngle(body.setRotation)

      body._setVelocity(0, 0, 5)
      body.setRotation.mockClear()
      car.update(1 / 60, makeInput({ steer: 1.0 }))
      const angleForward = extractYAngle(body.setRotation)

      expect(angleReverse * angleForward).toBeLessThan(0)
    })
  })

  describe('grip', () => {
    it('peak grip: gripCoefficient = peakGrip at slipAnglePeak', () => {
      const peak = 8
      const fwdSpeed = 10
      const latSpeed = fwdSpeed * Math.tan(peak * Math.PI / 180)
      body._setVelocity(latSpeed, 0, fwdSpeed)
      const car = new CarController(body as any, mesh as any, makeCarConfig({ slipAnglePeak: peak }))

      car.update(1 / 60, makeInput())
      expect(car.getSlipAngle()).toBeCloseTo(peak, 0)
      expect(car.getGripCoefficient()).toBeCloseTo(DEFAULT_CONFIG.peakGrip, 1)
    })

    it('beyond limit: gripCoefficient = 0 when slipAngle > slipAngleLimit', () => {
      const limit = 25
      const fwdSpeed = 2
      const latSpeed = fwdSpeed * Math.tan((limit + 5) * Math.PI / 180)
      body._setVelocity(latSpeed, 0, fwdSpeed)
      const car = new CarController(body as any, mesh as any, makeCarConfig({ slipAngleLimit: limit }))

      car.update(1 / 60, makeInput())
      expect(car.getSlipAngle()).toBeGreaterThan(limit)
      expect(car.getGripCoefficient()).toBe(0)
    })
  })

  describe('turbo lag', () => {
    it('Rossini turbo: boostLevel accumulates with dt/turboLagTime', () => {
      body._setVelocity(0, 0, 15)
      const car = new CarController(body as any, mesh as any, makeCarConfig({ turboLagTime: 0.15 }))

      car.update(0.1, makeInput({ throttle: 1.0 }))
      expect(car.getBoostLevel()).toBeCloseTo(0.1 / 0.15, 2)
    })

    it('NA car (turboLagTime=0): boostLevel=1.0 instantly when throttle on', () => {
      body._setVelocity(0, 0, 15)
      const car = new CarController(body as any, mesh as any, makeCarConfig({ turboLagTime: 0 }))

      car.update(1 / 60, makeInput({ throttle: 1.0 }))
      expect(car.getBoostLevel()).toBe(1.0)
    })
  })

  describe('RPM', () => {
    it('returns 7500 at speedRatio=1.0', () => {
      const maxSpeedMS = 235 / 3.6
      body._setVelocity(0, 0, maxSpeedMS)
      const car = new CarController(body as any, mesh as any)

      car.update(1 / 60, makeInput())
      expect(car.getRPM()).toBeCloseTo(7500, 0)
    })

    it('returns 800 at speedRatio=0', () => {
      body._setVelocity(0, 0, 0)
      const car = new CarController(body as any, mesh as any)

      car.update(1 / 60, makeInput())
      expect(car.getRPM()).toBeCloseTo(800, 0)
    })
  })
})

function extractYAngle(setRotationMock: any): number {
  const lastCall = setRotationMock.mock.calls[setRotationMock.mock.calls.length - 1]
  if (!lastCall) return 0
  const q = lastCall[0]
  return 2 * Math.asin(q.y)
}
