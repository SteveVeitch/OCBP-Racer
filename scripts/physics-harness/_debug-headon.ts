import RAPIER from '@dimforge/rapier3d-compat'
import { createContext, markRapierInitialized, PHYSICS_DT } from './harness'

async function main() {
  await RAPIER.init()
  markRapierInitialized()
  const ctx = createContext('indianapolis', 1337)
  const startYaw = ctx.track.getStartRotation()
  const center = ctx.spline.getPoint(0)
  const tangent = ctx.spline.getTangent(0)
  const ahead = center.clone().add(tangent.clone().multiplyScalar(20))
  const player = ctx.spawn({ carId: 'stingray-z06', position: center, yaw: startYaw, velocityMs: 25 })
  const ai = ctx.spawn({ carId: 'weissach-gt3', position: ahead, yaw: startYaw + Math.PI, velocityMs: 25 })

  const steps = Math.round(6.0 / PHYSICS_DT)
  let braking = false
  let everFastMs = 0

  for (let i = 0; i < steps; i++) {
    const fwd = ctx.forwardSpeedMs(player.car)
    everFastMs = Math.max(everFastMs, fwd)
    if (!braking && everFastMs > 10 && fwd < 3) {
      braking = true
      player.input.brake = 1
    }
    ctx.step()
    if (i < 120 || i % 12 === 0 || i > steps - 30) {
      const pv = player.car.getVelocityRef()
      const av = ai.car.getVelocityRef()
      const pp = player.car.getPosition()
      const ap = ai.car.getPosition()
      const dist = Math.hypot(pp.x - ap.x, pp.z - ap.z)
      const f = ctx.forwardVector(player.car)
      const pfwd = pv.x * f.x + pv.z * f.z
      const aang = ai.car.getBody().angvel()
      console.log(
        `t=${(i * PHYSICS_DT).toFixed(3)} pfwd=${pfwd.toFixed(3)} pv=(${pv.x.toFixed(2)},${pv.z.toFixed(2)}) av=(${av.x.toFixed(2)},${av.z.toFixed(2)}) aang=(${aang.x.toFixed(2)},${aang.y.toFixed(2)},${aang.z.toFixed(2)}) dist=${dist.toFixed(2)} brake=${player.input.brake}`
      )
    }
  }
}

main().catch(e => { console.error(e); process.exit(1) })
