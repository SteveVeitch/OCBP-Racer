import type { Scenario } from '../harness'
import { createContext, PHYSICS_DT, distanceXZ } from '../harness'

/**
 * Full AI lap scenario.
 * Single seeded AI at Normal difficulty races Indianapolis for up to 40 s.
 * Measures completed laps (derived from independent signed along-track distance,
 * NOT the AI's internal t-ratchet), longest contiguous wrong-way window, and
 * longest contiguous "wall-pin" window (slow AND far off the racing line).
 * Acceptance (story 12-11 AC4): completes >= 1 lap with no sustained wrong-way.
 */
export const fullAiLap: Scenario = {
  id: 'full-ai-lap',
  trackId: 'indianapolis',
  durationS: 40.0,
  thresholds: {
    lapsCompleted: { min: 1 },
    maxWrongWaySeconds: { max: 2.0 },
    wallPinTimeS: { max: 4.0 }
  },
  run(seed) {
    const ctx = createContext(this.trackId, seed)
    const h = ctx.spawn({ carId: 'stingray-z06', gridIndex: 0, ai: true, difficulty: 'normal' })

    const trackLength = ctx.spline.getLength()
    const steps = Math.round(this.durationS / PHYSICS_DT)
    let wrongWayRun = 0
    let maxWrongWaySeconds = 0
    let pinRun = 0
    let maxPinTimeS = 0
    let along = 0

    for (let i = 0; i < steps; i++) {
      h.input = h.ai!.update(PHYSICS_DT)
      const p = h.car.getPosition()
      const speed = h.car.getSpeed()
      const fwd = ctx.forwardVector(h.car)
      const closestT = ctx.spline.getClosestT(p, 1000)
      const tangent = ctx.spline.getTangent(closestT)
      const alignment = fwd.dot(tangent)
      const vel = h.car.getVelocityRef()

      along += (vel.x * tangent.x + vel.z * tangent.z) * PHYSICS_DT

      if (speed > 5 && alignment < -0.5) {
        wrongWayRun += PHYSICS_DT
        maxWrongWaySeconds = Math.max(maxWrongWaySeconds, wrongWayRun)
      } else {
        wrongWayRun = 0
      }

      const lateral = distanceXZ(p, ctx.spline.getPoint(closestT))
      if (speed < 15 && lateral > 5.5) {
        pinRun += PHYSICS_DT
        maxPinTimeS = Math.max(maxPinTimeS, pinRun)
      } else {
        pinRun = 0
      }
      ctx.step()
    }

    return {
      lapsCompleted: Math.floor(along / trackLength),
      maxWrongWaySeconds,
      wallPinTimeS: maxPinTimeS,
      endSpeedKmh: h.car.getSpeed(),
      alongM: along
    }
  }
}
