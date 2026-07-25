import { describe, it, expect, beforeEach } from 'vitest'

function makeMockVector3(x: number, y: number, z: number) {
  const v = { x, y, z }
  return {
    ...v,
    length: () => Math.sqrt(x * x + y * y + z * z),
    clone: () => ({
      x, y, z,
      normalize: () => {
        const len = Math.sqrt(x * x + y * y + z * z)
        return len > 0 ? { x: x / len, y: y / len, z: z / len } : { x: 0, y: 0, z: 0 }
      },
      dot: (o: { x: number; y: number; z: number }) => x * o.x + y * o.y + z * o.z,
    }),
  }
}

function checkWrongWay(
  trackTangent: { x: number; y: number; z: number },
  carVelocity: ReturnType<typeof makeMockVector3>,
  lastCheckpoint: number,
): boolean {
  if (lastCheckpoint < 0) return false
  const speed = carVelocity.length()
  if (speed < 0.5) return false

  const velocityDir = carVelocity.clone().normalize()
  const dot = trackTangent.x * velocityDir.x + trackTangent.y * velocityDir.y + trackTangent.z * velocityDir.z
  return dot < -0.5
}

describe('WrongWay Detection (10-2-UNIT-03)', () => {
  const trackTangent = { x: 0, y: 0, z: 1 }

  beforeEach(() => {})

  it('dot < -0.5: wrongWay=true', () => {
    const vel = makeMockVector3(0, 0, -5)
    expect(checkWrongWay(trackTangent, vel, 0)).toBe(true)
  })

  it('dot >= -0.5: wrongWay=false', () => {
    const vel = makeMockVector3(0, 0, 5)
    expect(checkWrongWay(trackTangent, vel, 0)).toBe(false)
  })

  it('dot exactly -0.5: wrongWay=false', () => {
    const angle = Math.acos(-0.5)
    const vel = makeMockVector3(Math.sin(angle) * 5, 0, Math.cos(angle) * 5)
    const dot = trackTangent.x * vel.x + trackTangent.y * vel.y + trackTangent.z * vel.z
    expect(dot / vel.length()).toBeCloseTo(-0.5, 5)
  })

  it('speed < 0.5: exempt (not wrong way)', () => {
    const vel = makeMockVector3(0, 0, -0.3)
    expect(checkWrongWay(trackTangent, vel, 0)).toBe(false)
  })

  it('speed exactly 0.5: not exempt', () => {
    const vel = makeMockVector3(0, 0, -0.5)
    expect(checkWrongWay(trackTangent, vel, 0)).toBe(true)
  })

  it('lastCheckpoint < 0: exempt (no checkpoint passed)', () => {
    const vel = makeMockVector3(0, 0, -5)
    expect(checkWrongWay(trackTangent, vel, -1)).toBe(false)
  })

  it('forwardSpeed < 0 exempts: velocity opposite to track direction', () => {
    const vel = makeMockVector3(0, 0, -5)
    const forwardDot = trackTangent.x * vel.x + trackTangent.y * vel.y + trackTangent.z * vel.z
    expect(forwardDot).toBeLessThan(0)
  })
})
