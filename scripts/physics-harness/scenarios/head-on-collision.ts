import type { Scenario } from '../harness'
import { createContext, PHYSICS_DT } from '../harness'

/**
 * Head-on collision scenario.
 * Player and AI collide head-on at 20 m/s each (40 m/s closing speed).
 * On impact the player applies brake; measures backward slide and recovery.
 * Acceptance (story 12-11 AC3): backward slide stops (forwardSpeed >= 0)
 * within 3 s of braking; max backward speed >= -3.6 km/h (-1 m/s).
 */
export const headOnCollision: Scenario = {
  id: 'head-on-collision',
  trackId: 'indianapolis',
  durationS: 6.0,
  thresholds: {
    timeToRecoverS: { max: 3.0 },
    minForwardSpeedKmh: { min: -3.6 }
  },
  run(seed) {
    const ctx = createContext(this.trackId, seed)
    const startYaw = ctx.track.getStartRotation()
    const center = ctx.spline.getPoint(0)
    const tangent = ctx.spline.getTangent(0)
    const ahead = center.clone().add(tangent.clone().multiplyScalar(20))
    const player = ctx.spawn({ carId: 'stingray-z06', position: center, yaw: startYaw, velocityMs: 25 })
    ctx.spawn({ carId: 'weissach-gt3', position: ahead, yaw: startYaw + Math.PI, velocityMs: 25 })

    const steps = Math.round(this.durationS / PHYSICS_DT)
    let braking = false
    let brakingStep = -1
    let recoverStep = -1
    let hasGoneNegative = false
    let minForwardSpeedKmh = Infinity
    let everFastMs = 0

    for (let i = 0; i < steps; i++) {
      const fwd = ctx.forwardSpeedMs(player.car)
      everFastMs = Math.max(everFastMs, fwd)
      if (!braking) {
        if (everFastMs > 10 && fwd < 3) {
          braking = true
          brakingStep = i
          player.input.brake = 1
        }
      } else {
        minForwardSpeedKmh = Math.min(minForwardSpeedKmh, fwd * 3.6)
        if (fwd < 0) hasGoneNegative = true
        if (recoverStep < 0 && hasGoneNegative && fwd >= 0) {
          recoverStep = i
        }
      }
      ctx.step()
    }

    const timeToRecoverS =
      brakingStep >= 0 && recoverStep >= 0 ? (recoverStep - brakingStep) * PHYSICS_DT : this.durationS
    return {
      timeToRecoverS,
      minForwardSpeedKmh: Number.isFinite(minForwardSpeedKmh) ? minForwardSpeedKmh : 0,
      brakingStartedS: brakingStep >= 0 ? brakingStep * PHYSICS_DT : -1,
      endForwardSpeedKmh: ctx.forwardSpeedMs(player.car) * 3.6
    }
  }
}
