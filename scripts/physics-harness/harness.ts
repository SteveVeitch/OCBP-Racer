/**
 * Shared headless harness context: fresh Rapier world, physics-only track
 * barriers, spawned cars, and deterministic stepping that mirrors the game's
 * fixed-timestep loop (src/core/Game.ts: PHYSICS_TIMESTEP = 1/120).
 *
 * No DOM, no canvas textures, no fetch — runs under plain Node via tsx.
 */
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { Track } from '../../src/track/Track'
import { TrackBuilder } from '../../src/track/TrackBuilder'
import { CarFactory } from '../../src/cars/CarFactory'
import { CarController } from '../../src/physics/CarController'
import { getCarById } from '../../src/cars/CarConfigs'
import { InputState } from '../../src/input/InputManager'
import { AIController } from '../../src/ai/AIController'
import { SplinePath } from '../../src/track/SplinePath'
import type { AIDifficulty } from '../../src/core/StateMachine'
import { getTrackById } from '../../src/track/TrackDefinitions'
import { seedRandom, restoreRandom } from './seeded-rng'

export const PHYSICS_DT = 1 / 120

const GRID_SLOTS = 4

let rapierInitialized = false
const liveWorlds = new Set<RAPIER.World>()

/** Marks Rapier as initialized (call after `await RAPIER.init()`). */
export function markRapierInitialized(): void {
  rapierInitialized = true
}

/** Frees every world created by createContext since the last cleanup. */
export function disposeLiveWorlds(): void {
  for (const w of liveWorlds) w.free()
  liveWorlds.clear()
}

export function makeInput(partial: Partial<InputState> = {}): InputState {
  return {
    throttle: 0,
    brake: 0,
    steer: 0,
    pause: false,
    confirm: false,
    back: false,
    cameraSwitch: false,
    ...partial
  }
}

export interface CarHandle {
  car: CarController
  input: InputState
  ai?: AIController
}

export interface SpawnOptions {
  carId?: string
  gridIndex?: number
  position?: THREE.Vector3
  yaw?: number
  velocityMs?: number
  ai?: boolean
  difficulty?: AIDifficulty
  allCars?: CarController[]
}

export interface HarnessContext {
  seed: number
  world: RAPIER.World
  scene: THREE.Scene
  track: Track
  spline: SplinePath
  builder: TrackBuilder
  factory: CarFactory
  barriers: RAPIER.RigidBody[]
  groundCollider: RAPIER.Collider
  cars: CarHandle[]
  spawn(opts?: SpawnOptions): CarHandle
  setVelocity(car: CarController, mps: number, yaw: number): void
  forwardSpeedMs(car: CarController): number
  forwardVector(car: CarController): THREE.Vector3
  step(): void
}

export function createContext(trackId: string, seed: number): HarnessContext {
  if (!rapierInitialized) {
    throw new Error('call RAPIER.init() then markRapierInitialized() before createContext()')
  }
  const world = new RAPIER.World({ x: 0, y: -30, z: 0 })
  liveWorlds.add(world)
  world.timestep = PHYSICS_DT

  const scene = new THREE.Scene()
  const definition = getTrackById(trackId)
  if (!definition) throw new Error(`Unknown track: ${trackId}`)
  const track = new Track(definition)
  const builder = new TrackBuilder({
    roadColor: definition.roadColor,
    barrierColor: definition.barrierColor
  })
  const barriers = builder.buildPhysicsOnly(track.getSpline(), world, 200)

  // Frictionless ground collider covering the whole track. Top surface sits at
  // y = 0, matching the road plane; friction 0 + Multiply combine rule means the
  // car experiences zero ground friction ("ice" surface) so drag metrics are pure.
  const center = track.getCenter()
  const radius = Math.ceil(track.getRadius()) + 50
  const groundDesc = RAPIER.ColliderDesc.cuboid(radius, 0.5, radius)
  groundDesc.setTranslation(center.x, -0.5, center.z)
  groundDesc.setFriction(0)
  groundDesc.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Multiply)
  const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  const groundCollider = world.createCollider(groundDesc, groundBody)

  const factory = new CarFactory(world)
  const liveCars: CarController[] = []

  const ctx: HarnessContext = {
    seed,
    world,
    scene,
    track,
    spline: track.getSpline(),
    builder,
    factory,
    barriers,
    groundCollider,
    cars: [],
    spawn(opts: SpawnOptions = {}) {
      if (opts.gridIndex !== undefined) {
        if (!Number.isInteger(opts.gridIndex) || opts.gridIndex < 0 || opts.gridIndex >= GRID_SLOTS) {
          throw new Error(`spawn: gridIndex ${opts.gridIndex} out of range [0, ${GRID_SLOTS})`)
        }
      }
      const definition = getCarById(opts.carId ?? 'stingray-z06')
      const car = factory.createCar(definition, scene)
      const position = opts.position ?? track.getStartPosition(opts.gridIndex ?? 0)
      car.setPosition(position.clone())
      car.setLookAt(opts.yaw ?? track.getStartRotation())
      if (opts.velocityMs) {
        ctx.setVelocity(car, opts.velocityMs, opts.yaw ?? track.getStartRotation())
      }
      liveCars.push(car)
      const handle: CarHandle = { car, input: makeInput() }
      if (opts.ai) {
        handle.ai = new AIController(car, track.getSpline(), opts.difficulty ?? 'normal', liveCars)
      }
      ctx.cars.push(handle)
      for (const other of ctx.cars) other.ai?.setAllCars(liveCars)
      return handle
    },
    forwardSpeedMs(car) {
      const vel = car.getVelocityRef()
      const forward = ctx.forwardVector(car)
      return vel.x * forward.x + vel.z * forward.z
    },
    forwardVector(car) {
      return new THREE.Vector3(0, 0, 1).applyQuaternion(car.getQuaternion())
    },
    step() {
      for (const h of ctx.cars) {
        const vel = h.car.getVelocityRef()
        if (!Number.isFinite(vel.x) || !Number.isFinite(vel.y) || !Number.isFinite(vel.z)) {
          h.car.getBody().setLinvel({ x: 0, y: 0, z: 0 }, true)
          h.car.getBody().setAngvel({ x: 0, y: 0, z: 0 }, true)
        }
        h.car.setRoadHeight(track.getRoadHeight(h.car.getPosition()))
        h.car.update(PHYSICS_DT, h.input)
      }
      world.step()
    },
    setVelocity(car: CarController, mps: number, yaw: number) {
      const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(mps)
      car.getBody().setLinvel({ x: fwd.x, y: 0, z: fwd.z }, true)
    }
  }

  return ctx
}

/** Horizontal (xz) distance between two points — ignores the y-axis road-height offset. */
export function distanceXZ(a: THREE.Vector3, b: THREE.Vector3): number {
  const dx = a.x - b.x
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dz * dz)
}

/**
 * Returns the handles of non-ground colliders overlapping a car at spawn.
 * Used to verify a spawn does not start inside a barrier.
 */
export function barrierOverlapHandles(ctx: HarnessContext, car: CarController): number[] {
  const body = car.getBody()
  const hits: number[] = []
  for (let i = 0; i < body.numColliders(); i++) {
    const collider = body.collider(i)
    ctx.world.intersectionPairsWith(collider, other => {
      if (other.handle === ctx.groundCollider.handle) return
      hits.push(other.handle)
    })
  }
  return hits
}

/** Run a fixed number of 120 Hz steps. perStep(i, t) runs before car updates. */
export function runSteps(
  ctx: HarnessContext,
  steps: number,
  perStep?: (i: number, t: number) => void
): void {
  for (let i = 0; i < steps; i++) {
    if (perStep) perStep(i, i * PHYSICS_DT)
    ctx.step()
  }
}

export interface MetricThreshold {
  min?: number
  max?: number
}

export interface ScenarioResult {
  scenario: string
  track: string
  seed: number
  pass: boolean
  actuals: Record<string, number>
  thresholds: Record<string, MetricThreshold>
  failures: { metric: string; actual: number; threshold: string }[]
  durationS: number
  steps: number
}

export interface Scenario {
  id: string
  trackId: string
  durationS: number
  thresholds: Record<string, MetricThreshold>
  run(seed: number): Record<string, number>
}

export function evaluateScenario(scenario: Scenario, seed: number, actuals: Record<string, number>): ScenarioResult {
  const failures: ScenarioResult['failures'] = []
  for (const [metric, thr] of Object.entries(scenario.thresholds)) {
    if (thr.min === undefined && thr.max === undefined) {
      failures.push({ metric, actual: NaN, threshold: 'threshold has no bounds' })
      continue
    }
    const actual = actuals[metric]
    if (actual === undefined) {
      failures.push({ metric, actual: NaN, threshold: 'missing metric' })
      continue
    }
    if (!Number.isFinite(actual)) {
      failures.push({ metric, actual, threshold: 'non-finite' })
      continue
    }
    if (thr.min !== undefined && actual < thr.min) {
      failures.push({ metric, actual, threshold: `>= ${thr.min}` })
    } else if (thr.max !== undefined && actual > thr.max) {
      failures.push({ metric, actual, threshold: `<= ${thr.max}` })
    }
  }
  return {
    scenario: scenario.id,
    track: scenario.trackId,
    seed,
    pass: failures.length === 0,
    actuals,
    thresholds: scenario.thresholds,
    failures,
    durationS: scenario.durationS,
    steps: Math.round(scenario.durationS * 120)
  }
}

/** Run a scenario under a seeded Math.random, restoring the original afterwards. */
export function runScenarioDeterministic(scenario: Scenario, seed: number): ScenarioResult {
  seedRandom(seed)
  const before = Math.random
  try {
    const actuals = scenario.run(seed)
    if (Math.random !== before) {
      throw new Error(`scenario ${scenario.id} replaced Math.random; CLI --seed was overridden`)
    }
    return evaluateScenario(scenario, seed, actuals)
  } finally {
    restoreRandom()
    disposeLiveWorlds()
  }
}
