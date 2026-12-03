import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { createContext, markRapierInitialized, PHYSICS_DT } from './harness'

async function main() {
  await RAPIER.init()
  markRapierInitialized()
  const ctx = createContext('indianapolis', 1337)
  const h = ctx.spawn({ carId: 'stingray-z06', gridIndex: 0, ai: true, difficulty: 'normal' })

  const trackLength = ctx.spline.getLength()
  const steps = Math.round(40.0 / PHYSICS_DT)
  let along = 0
  let lastLogT = 0

  for (let i = 0; i < steps; i++) {
    h.input = h.ai!.update(PHYSICS_DT)
    const p = h.car.getPosition()
    const speed = h.car.getSpeed()
    const fwd = ctx.forwardVector(h.car)
    const accurateT = ctx.spline.getClosestT(p, 1000)
    const tangent = ctx.spline.getTangent(accurateT)
    const alignment = fwd.dot(tangent)
    const vel = h.car.getVelocityRef()
    along += (vel.x * tangent.x + vel.z * tangent.z) * PHYSICS_DT

    const t = i * PHYSICS_DT
    const aiT = h.ai!.getCurrentT()
    if (alignment < -0.5 && speed > 5) {
      console.log(
        `t=${t.toFixed(3)} WRONGWAY align=${alignment.toFixed(2)} spd=${speed.toFixed(1)} aiT=${aiT.toFixed(3)} accT=${accurateT.toFixed(3)} dT=${((aiT - accurateT + 1.5) % 1 - 0.5).toFixed(3)} in=${h.input.throttle.toFixed(2)} br=${h.input.brake.toFixed(2)} st=${h.input.steer.toFixed(2)}`
      )
    }
    if (t >= lastLogT + 1.0) {
      lastLogT = t
      if (i % 120 === 0) {
        console.log(
          `t=${t.toFixed(1)} speed=${speed.toFixed(1)} kmh along=${along.toFixed(0)} m align=${alignment.toFixed(2)} aiT=${aiT.toFixed(3)} accT=${accurateT.toFixed(3)}`
        )
      }
    }
    ctx.step()
  }
  console.log(`FINAL along=${along.toFixed(1)} laps=${Math.floor(along / trackLength)} trackLen=${trackLength.toFixed(1)}`)
}

main().catch(e => { console.error(e); process.exit(1) })
