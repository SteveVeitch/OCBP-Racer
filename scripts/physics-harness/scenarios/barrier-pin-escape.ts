import type { Scenario } from '../harness'
import { createContext, PHYSICS_DT } from '../harness'

/**
 * Barrier pin-escape scenario.
 * Car launched at 60 m/s and steered into the outer barrier, then straightened
 * with full throttle. Reproduces the "stuck against barrier at top speed" bug.
 * Measures the longest contiguous window pinned below 8 km/h and final speed.
 * Acceptance (story 12-11 AC5): no sustained pin (<= 3 s) and escapes (>= 20 km/h).
 */
export const barrierPinEscape: Scenario = {
  id: 'barrier-pin-escape',
  trackId: 'indianapolis',
  durationS: 6.0,
  thresholds: {
    maxPinTimeS: { max: 3.0 },
    endSpeedKmh: { min: 20 }
  },
  run(seed) {
    const ctx = createContext(this.trackId, seed)
    const player = ctx.spawn({ carId: 'stingray-z06', gridIndex: 1, velocityMs: 60 })

    const steps = Math.round(this.durationS / PHYSICS_DT)
    const steerSteps = Math.round(1.5 / PHYSICS_DT)
    let curPin = 0
    let maxPinTimeS = 0
    let minSpeedKmh = Infinity

    for (let i = 0; i < steps; i++) {
      if (i < steerSteps) {
        player.input.steer = 1
        player.input.throttle = 0
      } else {
        player.input.steer = 0
        player.input.throttle = 1
      }

      const speed = player.car.getSpeed()
      minSpeedKmh = Math.min(minSpeedKmh, speed)
      if (speed < 8) {
        curPin += PHYSICS_DT
        maxPinTimeS = Math.max(maxPinTimeS, curPin)
      } else {
        curPin = 0
      }
      ctx.step()
    }

    return {
      maxPinTimeS,
      endSpeedKmh: player.car.getSpeed(),
      minSpeedKmh
    }
  }
}
