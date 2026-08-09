import { vi } from 'vitest'

export interface SimVector {
  x: number
  y: number
  z: number
}

export interface SimQuaternion {
  x: number
  y: number
  z: number
  w: number
}

/**
 * Physics-simulating mock rigid body for CarController unit tests.
 * Unlike the passive makeMockBody in CarController.test.ts, applyImpulse()
 * actually integrates `dv = impulse / mass` into the live velocity and
 * setRotation() stores the quaternion — required for red/green assertions
 * on velocity magnitude and heading.
 */
export function makeSimBody(velX = 0, velZ = 0, mass = 1500) {
  const vel: SimVector = { x: velX, y: 0, z: velZ }
  const pos: SimVector = { x: 0, y: 0.5, z: 0 }
  const rot: SimQuaternion = { x: 0, y: 0, z: 0, w: 1 }

  return {
    mass,
    linvel: vi.fn(() => vel),
    rotation: vi.fn(() => rot),
    translation: vi.fn(() => pos),
    applyImpulse: vi.fn((impulse: SimVector) => {
      vel.x += impulse.x / mass
      vel.y += impulse.y / mass
      vel.z += impulse.z / mass
    }),
    setLinvel: vi.fn((v: SimVector) => {
      vel.x = v.x
      vel.y = v.y
      vel.z = v.z
    }),
    setRotation: vi.fn((q: SimQuaternion) => {
      rot.x = q.x
      rot.y = q.y
      rot.z = q.z
      rot.w = q.w
    }),
    setTranslation: vi.fn((p: SimVector) => {
      pos.x = p.x
      pos.y = p.y
      pos.z = p.z
    }),
    setAngvel: vi.fn(),
    _setVelocity: (x: number, y: number, z: number) => {
      vel.x = x
      vel.y = y
      vel.z = z
    },
    _setPosition: (x: number, y: number, z: number) => {
      pos.x = x
      pos.y = y
      pos.z = z
    },
  }
}
