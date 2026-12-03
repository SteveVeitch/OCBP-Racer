import RAPIER from '@dimforge/rapier3d-compat'
import { createContext, markRapierInitialized, PHYSICS_DT } from './harness'

async function main(): Promise<void> {
  await RAPIER.init()
  markRapierInitialized()

  const ctx = createContext('indianapolis', 1337)
  const startYaw = ctx.track.getStartRotation()
  const center = ctx.spline.getPoint(0)
  const tangent = ctx.spline.getTangent(0)
  const ahead = center.clone().add(tangent.clone().multiplyScalar(20))
  const player = ctx.spawn({ carId: 'stingray-z06', position: center, yaw: startYaw, velocityMs: 25 })
  const ai = ctx.spawn({ carId: 'weissach-gt3', position: ahead, yaw: startYaw + Math.PI, velocityMs: 25 })

  const steps = Math.round(2.0 / PHYSICS_DT)
  for (let i = 0; i < steps; i++) {
    const fwd = ctx.forwardSpeedMs(player.car)
    if (i % 6 === 0 || Math.abs(fwd) > 5) {
      const p = player.car.getPosition()
      const pa = ai.car.getPosition()
      const sep = Math.hypot(p.x - pa.x, p.z - pa.z)
      console.log(
        `t=${(i * PHYSICS_DT).toFixed(3)}s fwd=${fwd.toFixed(2)}m/s sep=${sep.toFixed(2)}m pos=(${p.x.toFixed(1)},${p.z.toFixed(1)})`
      )
    }
    ctx.step()
  }
}

main().catch(e => { console.error(e); process.exit(1) })
