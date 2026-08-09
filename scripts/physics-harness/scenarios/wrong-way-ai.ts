import type { Scenario } from '../harness'
import { createContext, PHYSICS_DT } from '../harness'

/**
 * AI wrong-way recovery scenario.
 * AI spawned facing backward with strong backward velocity (-25 m/s) and driven
 * by the seeded AIController. Measures time until the car is forward-aligned with
 * the track tangent (dot > 0.5 sustained for 0.5 s). Tightened per code review:
 * the un-reworked AI must genuinely stay backward (FAIL on HEAD) so 12-11's
 * AC4 gate has a red phase.
 * Acceptance (story 12-11 AC4): recovers to forward-aligned within 4 s.
 */
export const wrongWayAi: Scenario = {
  id: 'wrong-way-ai',
  trackId: 'indianapolis',
  durationS: 6.0,
  thresholds: {
    timeToForwardAlignedS: { max: 4.0 }
  },
  run(seed) {
    const ctx = createContext(this.trackId, seed)
    const startYaw = ctx.track.getStartRotation()
    const h = ctx.spawn({
      carId: 'stingray-z06',
      gridIndex: 0,
      yaw: startYaw + Math.PI,
      velocityMs: -25,
      ai: true,
      difficulty: 'normal'
    })

    const steps = Math.round(this.durationS / PHYSICS_DT)
    const sustainFrames = Math.round(0.5 / PHYSICS_DT)
    let sustained = 0
    let alignedAt = -1

    for (let i = 0; i < steps; i++) {
      h.input = h.ai!.update(PHYSICS_DT)
      const p = h.car.getPosition()
      const fwd = ctx.forwardVector(h.car)
      const tangent = ctx.spline.getTangent(ctx.spline.getClosestT(p, 1000))
      const alignment = fwd.dot(tangent)

      if (alignment > 0.5) {
        sustained++
        if (alignedAt < 0 && sustained >= sustainFrames) {
          alignedAt = i
        }
      } else {
        sustained = 0
      }
      ctx.step()
    }

    const timeToForwardAlignedS = alignedAt >= 0 ? alignedAt * PHYSICS_DT : this.durationS
    return {
      timeToForwardAlignedS,
      endAlignment: ctx.forwardVector(h.car).dot(
        ctx.spline.getTangent(ctx.spline.getClosestT(h.car.getPosition(), 1000))
      ),
      endSpeedKmh: h.car.getSpeed()
    }
  }
}
