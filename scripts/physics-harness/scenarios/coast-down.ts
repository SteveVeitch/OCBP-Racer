import type { Scenario } from '../harness'
import { createContext, runSteps, PHYSICS_DT, barrierOverlapHandles } from '../harness'

/**
 * Coast-down / drag scenario.
 * Car launched at 60 m/s on the road centerline at exact tangent heading with
 * throttle released; measures deceleration over 2 s on the frictionless ground
 * collider (pure drag + damping + engine brake — no barrier contacts).
 * Acceptance (story 12-11 AC1): deceleration >= 3.6 km/h (1 m/s) over 2 s —
 * a car on "ice" (near-zero decel) fails.
 */
export const coastDown: Scenario = {
  id: 'coast-down',
  trackId: 'indianapolis',
  durationS: 2.0,
  thresholds: {
    decelKmh: { min: 3.6 },
    minSpeedKmh: { min: 0 }
  },
  run(seed) {
    const ctx = createContext(this.trackId, seed)
    const center = ctx.spline.getPoint(0)
    center.y = 0.5
    const tangent = ctx.spline.getTangent(0)
    const yaw = Math.atan2(tangent.x, tangent.z)
    const h = ctx.spawn({ carId: 'stingray-z06', position: center, yaw, velocityMs: 60 })
    const overlaps = barrierOverlapHandles(ctx, h.car)
    if (overlaps.length > 0) {
      throw new Error(`coast-down: spawn overlaps ${overlaps.length} barrier collider(s)`)
    }
    const startSpeedKmh = h.car.getSpeed()
    let minSpeedKmh = Infinity
    runSteps(ctx, Math.round(this.durationS / PHYSICS_DT), () => {
      minSpeedKmh = Math.min(minSpeedKmh, h.car.getSpeed())
    })
    const endSpeedKmh = h.car.getSpeed()
    return {
      startSpeedKmh,
      endSpeedKmh,
      decelKmh: startSpeedKmh - endSpeedKmh,
      minSpeedKmh
    }
  }
}
