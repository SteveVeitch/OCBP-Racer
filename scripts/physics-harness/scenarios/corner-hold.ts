import type { Scenario } from '../harness'
import { createContext, PHYSICS_DT, distanceXZ } from '../harness'

/**
 * Corner-hold / velocity-tracking grip scenario.
 * Car launched at the highest-curvature corner in the central track span
 * (t in [0.05, 0.85]) at 25 m/s, full throttle, no steering. Measures maximum
 * lateral deviation from the racing line over 5 s.
 * Acceptance (story 12-11 AC2): grip holds the corner (deviation <= 6 m,
 * the road half-width; failure = washing wide off the line).
 */
export const cornerHold: Scenario = {
  id: 'corner-hold',
  trackId: 'indianapolis',
  durationS: 5.0,
  thresholds: {
    maxLateralDeviationM: { max: 6.0 }
  },
  run(seed) {
    const ctx = createContext(this.trackId, seed)

    let bestT = 0.5
    let bestAngle = -1
    const scanStep = 0.02
    for (let t = 0.05; t <= 0.85; t += scanStep) {
      const a = ctx.spline.getTangent(t).normalize()
      const b = ctx.spline.getTangent(t + scanStep).normalize()
      const angle = 1 - Math.abs(a.dot(b))
      if (angle > bestAngle) {
        bestAngle = angle
        bestT = t
      }
    }

    const pos = ctx.spline.getPoint(bestT)
    pos.y = 0.5
    const tangent = ctx.spline.getTangent(bestT)
    const yaw = Math.atan2(tangent.x, tangent.z)
    const h = ctx.spawn({ carId: 'stingray-z06', position: pos, yaw, velocityMs: 25 })

    const steps = Math.round(this.durationS / PHYSICS_DT)
    let maxLateralDeviationM = 0
    let maxForwardSpeedKmh = 0

    for (let i = 0; i < steps; i++) {
      h.input.throttle = 1
      h.input.steer = 0
      const p = h.car.getPosition()
      const nearest = ctx.spline.getPoint(ctx.spline.getClosestT(p, 1000))
      maxLateralDeviationM = Math.max(maxLateralDeviationM, distanceXZ(p, nearest))
      maxForwardSpeedKmh = Math.max(maxForwardSpeedKmh, h.car.getSpeed())
      ctx.step()
    }

    return {
      maxLateralDeviationM,
      maxForwardSpeedKmh,
      cornerT: bestT,
      cornerSharpness: bestAngle
    }
  }
}
