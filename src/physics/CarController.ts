import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { InputState } from '../input/InputManager'
import { EnvironmentModifiers } from '../environment/EnvironmentModifiers'

export interface GearboxConfig {
  gearRatios: number[]
  finalDrive: number
  shiftUpRPM: number
  shiftDownRPM: number
  idleRPM: number
  redlineRPM: number
}

export interface CarConfig {
  mass: number
  engineForce: number
  brakeForce: number
  steerSpeed: number
  maxSteerAngle: number
  maxSpeed: number
  dragCoeff: number
  peakGrip: number
  downforce: number
  slipAnglePeak: number
  slipAngleLimit: number
  turboLagTime: number
  gearbox?: GearboxConfig
}

const DEFAULT_CONFIG: CarConfig = {
  mass: 1500,
  engineForce: 800,
  brakeForce: 2000,
  steerSpeed: 2.5,
  maxSteerAngle: 0.5,
  maxSpeed: 235,
  dragCoeff: 1.5,
  peakGrip: 1.9,
  downforce: 1.2,
  slipAnglePeak: 8,
  slipAngleLimit: 25,
  turboLagTime: 0.0
}

const WHEEL_RADIUS = 0.32
const ROLL_FACTOR = 0.03
const MAX_ROLL_ANGLE = 5 * (Math.PI / 180)
const GRIP_SPEED_SCALE = 0.015
const HIGH_SPEED_STEER_FACTOR = 0.03
const THROTTLE_RAMP_UP = 2.5
const THROTTLE_RAMP_DOWN = 4.0
const TURBO_DECAY_RATE = 8.0
const TURBO_BOOST_MULTIPLIER = 0.18
const BRAKE_UNDERSTEER_FACTOR = 0.4
const MS_PER_KMH = 1 / 3.6
const ENGINE_BRAKE_COEFF = 0.08
const BRAKE_SPEED_FACTOR_SMOOTH = 10
const SHIFT_TIME = 0.08
const ROLL_RESIST_COEFF = 0.05
const GRIP_ALIGN_RATE = 2.5
const BACKWARD_BRAKE_SMOOTH = 5
const BACKWARD_BRAKE_MIN = 0.5

const _quat = new THREE.Quaternion()
const _forward = new THREE.Vector3()
const _right = new THREE.Vector3()
const _axisY = new THREE.Vector3(0, 1, 0)
const _newQuat = new THREE.Quaternion()
const _velDir = new THREE.Vector3()
const _velLat = new THREE.Vector3()
const _throttleDir = new THREE.Vector3()

function safeNumber(v: number, fallback: number): number {
  return Number.isFinite(v) && v > 0 ? v : fallback
}

export class CarController {
  private body: RAPIER.RigidBody
  private mesh: THREE.Group
  private config: CarConfig
  private currentSteer = 0
  private lateralVelocity = 0
  private wheelSpin = 0
  private throttleLevel = 0
  private currentBrakeInput = 0
  private boostLevel = 0
  private roadHeight = 0

  private isReversing = false
  private slidingBackward = false

  private wheelFL!: THREE.Object3D
  private wheelFR!: THREE.Object3D
  private wheelRL!: THREE.Object3D
  private wheelRR!: THREE.Object3D
  private envModifiers: EnvironmentModifiers = {
    gripMultiplier: 1.0,
    dragMultiplier: 1.0,
    brakingMultiplier: 1.0,
    steerMultiplier: 1.0
  }

  private maxSpeedMS: number
  private _cachedForwardSpeed = 0
  private _cachedHorizontalSpeed = 0

  private gearRatios: number[]
  private finalDrive: number
  private shiftUpRPM: number
  private shiftDownRPM: number
  private idleRPM: number
  private redlineRPM: number
  private currentGear = 0
  private engineRPM = 800
  private shiftTimer = 0

  constructor(body: RAPIER.RigidBody, mesh: THREE.Group, config?: Partial<CarConfig>) {
    this.body = body
    this.mesh = mesh
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.maxSpeedMS = this.config.maxSpeed * MS_PER_KMH

    const gb = this.config.gearbox
    if (gb && gb.gearRatios.length > 0) {
      this.gearRatios = gb.gearRatios
      this.finalDrive = gb.finalDrive
      this.shiftUpRPM = gb.shiftUpRPM
      this.shiftDownRPM = gb.shiftDownRPM
      this.idleRPM = gb.idleRPM
      this.redlineRPM = gb.redlineRPM
      this.currentGear = 0
    } else {
      this.gearRatios = [1.0]
      this.finalDrive = 1.0
      this.shiftUpRPM = 999999
      this.shiftDownRPM = 0
      this.idleRPM = 800
      this.redlineRPM = 8000
      this.currentGear = 0
    }

    const gltfWheels = mesh.userData.gltfWheels as THREE.Object3D[] | undefined
    if (gltfWheels && gltfWheels.length >= 4) {
      this.wheelFL = gltfWheels[0]
      this.wheelFR = gltfWheels[1]
      this.wheelRL = gltfWheels[2]
      this.wheelRR = gltfWheels[3]
    } else {
      this.findWheels()
    }
  }

  private findWheels(): void {
    const children = this.mesh.children
    const wheelGroups: THREE.Group[] = []
    for (const child of children) {
      if (child instanceof THREE.Group && child.children.length >= 2) {
        const hasTire = child.children.some(c =>
          c instanceof THREE.Mesh && c.geometry.type === 'CylinderGeometry'
        )
        if (hasTire) wheelGroups.push(child)
      }
    }
    if (wheelGroups.length >= 4) {
      this.wheelFL = wheelGroups[0]
      this.wheelFR = wheelGroups[1]
      this.wheelRL = wheelGroups[2]
      this.wheelRR = wheelGroups[3]
    }
  }

  private getCurrentRatio(): number {
    return this.gearRatios[this.currentGear] * this.finalDrive
  }

  private calculateGearRPM(speed: number): number {
    if (speed < 0.01) return this.idleRPM
    const wheelRPS = speed / (WHEEL_RADIUS * 2 * Math.PI)
    const engineRPS = wheelRPS * this.getCurrentRatio()
    const rpm = engineRPS * 60
    return Math.max(this.idleRPM, Math.min(rpm, this.redlineRPM * 1.05))
  }

  update(dt: number, input: InputState): void {
    this.enforceGround()

    const velocity = this.body.linvel()
    const rotation = this.body.rotation()
    _quat.set(rotation.x, rotation.y, rotation.z, rotation.w)

    _forward.set(0, 0, 1).applyQuaternion(_quat)
    _right.set(1, 0, 0).applyQuaternion(_quat)

    this._cachedForwardSpeed = velocity.x * _forward.x + velocity.z * _forward.z
    this._cachedHorizontalSpeed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)

    const brakeIntent = input.brake > 0.5 && this._cachedForwardSpeed < 1.0 && input.throttle < 0.1
    this.isReversing = this._cachedForwardSpeed < -0.5 || brakeIntent

    this.lateralVelocity = velocity.x * _right.x + velocity.z * _right.z

    this.engineRPM = this.calculateGearRPM(this._cachedHorizontalSpeed)

    this.updateGear(dt, input.throttle)
    this.updateSteering(input.steer, dt)
    this.updateThrottleLevel(input.throttle, dt)
    this.applyThrottle(this.throttleLevel)
    this.applyBrake(input.brake, dt)
    this.applyDrag()
    this.applyRollingResistance(dt)
    this.applyDownforce()
    this.applyGripForce(dt)
    this.updateMesh(dt)

    const speedKmh = this._cachedHorizontalSpeed * 3.6
    if (speedKmh > this.config.maxSpeed * 1.1) {
      const ratio = (this.config.maxSpeed * 1.1) / speedKmh
      this.body.setLinvel(
        { x: velocity.x * ratio, y: velocity.y, z: velocity.z * ratio },
        true
      )
    }
  }

  private updateGear(dt: number, throttle: number): void {
    if (this.isReversing || this.gearRatios.length <= 1) return

    this.shiftTimer = Math.max(0, this.shiftTimer - dt)

    if (this.shiftTimer > 0) return

    if (this.engineRPM > this.shiftUpRPM && this.currentGear < this.gearRatios.length - 1) {
      this.currentGear++
      this.shiftTimer = SHIFT_TIME
      return
    }

    if (throttle < 0.1) {
      if (this.engineRPM < this.shiftDownRPM && this.currentGear > 0) {
        const lowerRPM = this.calculateGearRPM(this._cachedHorizontalSpeed)
        const potentialRPM = (lowerRPM * this.gearRatios[this.currentGear]) / this.gearRatios[this.currentGear - 1]
        if (potentialRPM < this.redlineRPM * 1.02) {
          this.currentGear--
          this.shiftTimer = SHIFT_TIME
        }
      }
    }
  }

  private calculateSlipAngle(): number {
    const forwardSpeed = Math.abs(this._cachedForwardSpeed)
    const latSpeed = Math.abs(this.lateralVelocity)

    if (forwardSpeed < 0.5) return 0
    return Math.atan2(latSpeed, forwardSpeed) * (180 / Math.PI)
  }

  private calculateGripCoefficient(slipAngle: number): number {
    const peak = this.config.slipAnglePeak
    const limit = this.config.slipAngleLimit

    if (slipAngle <= 0) return 0
    if (slipAngle <= peak) {
      return this.config.peakGrip * (slipAngle / peak)
    }
    if (slipAngle <= limit) {
      return this.config.peakGrip * (1 - (slipAngle - peak) / (limit - peak))
    }
    return 0
  }

  private applyGripForce(dt: number): void {
    const speed = this._cachedHorizontalSpeed
    if (speed < 0.5) return

    const slipAngle = this.calculateSlipAngle()
    const gripCoeff = this.calculateGripCoefficient(slipAngle)

    if (gripCoeff < 0.01) return

    const velocity = this.body.linvel()
    _velLat.set(
      velocity.x - _forward.x * this._cachedForwardSpeed,
      0,
      velocity.z - _forward.z * this._cachedForwardSpeed
    )
    const latSpeed = _velLat.length()
    if (latSpeed < 0.01) return

    const speedGripScale = 1 / (1 + speed * GRIP_SPEED_SCALE)
    const brakeGripReduction = 1.0 - (this.currentBrakeInput * BRAKE_UNDERSTEER_FACTOR)
    const gripStrength =
      (gripCoeff / this.config.peakGrip) *
      speedGripScale *
      this.envModifiers.gripMultiplier *
      brakeGripReduction

    const rate = GRIP_ALIGN_RATE * gripStrength
    const dv = latSpeed * (1 - Math.exp(-rate * dt))
    const impulse = (dv * this.config.mass) / latSpeed

    this.body.applyImpulse(
      { x: -_velLat.x * impulse, y: 0, z: -_velLat.z * impulse },
      true
    )
  }

  private updateSteering(input: number, dt: number): void {
    const steerDir = this._cachedForwardSpeed >= 0 ? input : -input
    const targetSteer = steerDir * this.config.maxSteerAngle
    const steerDiff = targetSteer - this.currentSteer
    this.currentSteer += steerDiff * Math.min(dt * 10, 1)

    const currentAngle = Math.atan2(
      2 * (_quat.w * _quat.y + _quat.x * _quat.z),
      1 - 2 * (_quat.y * _quat.y + _quat.z * _quat.z)
    )

    const speed = this._cachedHorizontalSpeed
    const speedFactor = Math.min(speed / 3, 1)
    const highSpeedFactor = 1 / (1 + speed * HIGH_SPEED_STEER_FACTOR)
    const turnRate = this.currentSteer * speedFactor * highSpeedFactor * this.config.steerSpeed * this.envModifiers.steerMultiplier

    const newAngle = currentAngle + turnRate * dt
    _newQuat.setFromAxisAngle(_axisY, newAngle)

    this.body.setRotation(
      { x: _newQuat.x, y: _newQuat.y, z: _newQuat.z, w: _newQuat.w },
      true
    )
  }

  private updateThrottleLevel(input: number, dt: number): void {
    if (input > 0) {
      this.throttleLevel = Math.min(1, this.throttleLevel + THROTTLE_RAMP_UP * dt)
    } else {
      this.throttleLevel = Math.max(0, this.throttleLevel - THROTTLE_RAMP_DOWN * dt)
    }

    const turboLag = this.config.turboLagTime
    if (turboLag > 0) {
      if (input > 0) {
        const spoolRate = 1 / turboLag
        this.boostLevel = Math.min(1, this.boostLevel + spoolRate * dt)
      } else {
        this.boostLevel = Math.max(0, this.boostLevel - TURBO_DECAY_RATE * dt)
      }
    } else {
      this.boostLevel = input > 0 ? 1 : 0
    }
  }

  private applyThrottle(input: number): void {
    if (input <= 0) return

    const speed = this._cachedHorizontalSpeed
    const speedRatio = speed / this.maxSpeedMS
    const forceMultiplier = Math.max(0, 1 - speedRatio * 0.9)

    const gearCount = this.gearRatios.length
    const gearForceScale = 1.0 + (gearCount > 1 ? (1.0 - this.currentGear / (gearCount - 1)) * 0.5 : 0)
    const turboBoost = 1 + this.boostLevel * TURBO_BOOST_MULTIPLIER
    const force = input * this.config.engineForce * gearForceScale * forceMultiplier * turboBoost

    const slipAngle = this.calculateSlipAngle()
    const slipBlendFactor = Math.min(slipAngle / 15, 1) * 0.3
    if (slipBlendFactor > 0.01 && speed > 1.0) {
      const velocity = this.body.linvel()
      const mag = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)
      if (mag > 0.01) {
        _velDir.set(velocity.x / mag, 0, velocity.z / mag)
      } else {
        _velDir.copy(_forward)
      }
      _throttleDir.lerpVectors(_forward, _velDir, slipBlendFactor)
    } else {
      _throttleDir.copy(_forward)
    }

    this.body.applyImpulse(
      { x: _throttleDir.x * force, y: 0, z: _throttleDir.z * force },
      true
    )
  }

  private applyBrake(input: number, dt: number): void {
    this.currentBrakeInput = input
    if (input <= 0) {
      this.slidingBackward = false
    }
    if (input <= 0 && this.throttleLevel < 0.01) {
      this.applyEngineBrake(dt)
    }
    if (input <= 0) return

    const speed = this._cachedHorizontalSpeed
    const forwardSpeed = this._cachedForwardSpeed

    if (forwardSpeed > 1.0) {
      const speedFactor = Math.min(speed / BRAKE_SPEED_FACTOR_SMOOTH, 1)
      const force = input * (this.config.brakeForce * 140) * speedFactor * this.envModifiers.gripMultiplier * this.envModifiers.brakingMultiplier
      const brakeImpulse = force * dt

      const velocity = this.body.linvel()
      const mag = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)
      if (mag > 0.01) {
        this.body.applyImpulse(
          { x: -(velocity.x / mag) * brakeImpulse, y: 0, z: -(velocity.z / mag) * brakeImpulse },
          true
        )
      }
      return
    }

    if (this.slidingBackward ? forwardSpeed < 0 : forwardSpeed < -1.0) {
      this.slidingBackward = true
      const speedFactor = Math.max(Math.min(Math.abs(forwardSpeed) / BACKWARD_BRAKE_SMOOTH, 1), BACKWARD_BRAKE_MIN)
      const force = input * (this.config.brakeForce * 140) * speedFactor * this.envModifiers.gripMultiplier * this.envModifiers.brakingMultiplier
      const brakeImpulse = force * dt

      const velocity = this.body.linvel()
      const mag = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)
      if (mag > 0.01) {
        this.body.applyImpulse(
          { x: -(velocity.x / mag) * brakeImpulse, y: 0, z: -(velocity.z / mag) * brakeImpulse },
          true
        )
      } else if (this.slidingBackward) {
        this.body.applyImpulse(
          { x: _forward.x * brakeImpulse, y: 0, z: _forward.z * brakeImpulse },
          true
        )
      }
      return
    }

    const REVERSE_MAX = 8.94
    if (speed < REVERSE_MAX && this.throttleLevel < 0.1 && !this.slidingBackward) {
      const reverseForce = input * this.config.engineForce * 0.4
      this.body.applyImpulse(
        { x: -_forward.x * reverseForce, y: 0, z: -_forward.z * reverseForce },
        true
      )
    }
  }

  private applyEngineBrake(dt: number): void {
    const speed = this._cachedHorizontalSpeed
    if (speed < 0.5) return

    const totalRatio = this.getCurrentRatio()
    const decel = ENGINE_BRAKE_COEFF * speed * totalRatio * totalRatio * 0.001
    const engineBrake = Math.min(decel, 3.0) * this.config.mass * dt

    const velocity = this.body.linvel()
    const mag = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)
    if (mag > 0.01) {
      this.body.applyImpulse(
        { x: -(velocity.x / mag) * engineBrake, y: 0, z: -(velocity.z / mag) * engineBrake },
        true
      )
    }
  }

  private applyDrag(): void {
    const velocity = this.body.linvel()
    const speed = this._cachedHorizontalSpeed

    if (speed > 0.1) {
      const dragMagnitude = this.config.dragCoeff * speed * 0.01 * this.envModifiers.dragMultiplier
      this.body.applyImpulse(
        {
          x: -velocity.x * dragMagnitude,
          y: 0,
          z: -velocity.z * dragMagnitude
        },
        true
      )
    }
  }

  private applyDownforce(): void {
    const speed = this._cachedHorizontalSpeed
    const force = this.config.downforce * speed * speed * 0.0001
    this.body.applyImpulse({ x: 0, y: -force, z: 0 }, true)
  }

  private applyRollingResistance(dt: number): void {
    const velocity = this.body.linvel()
    const speed = this._cachedHorizontalSpeed

    if (speed < 0.1) return
    const throttleScale = 1 - this.throttleLevel
    if (throttleScale <= 0.01) return

    const mag = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)
    if (mag < 0.01) return

    const force = ROLL_RESIST_COEFF * this.config.mass * speed * throttleScale
    this.body.applyImpulse(
      {
        x: -(velocity.x / mag) * force * dt,
        y: 0,
        z: -(velocity.z / mag) * force * dt
      },
      true
    )
  }

  private enforceGround(): void {
    const pos = this.body.translation()
    if (isNaN(pos.x) || isNaN(pos.y) || isNaN(pos.z)) {
      this.body.setTranslation({ x: 0, y: this.roadHeight + 0.5, z: 0 }, true)
      this.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      this.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      return
    }
    const targetY = this.roadHeight + 0.5
    const vel = this.body.linvel()
    if (pos.y <= targetY) {
      this.body.setTranslation({ x: pos.x, y: targetY, z: pos.z }, true)
      if (Math.abs(vel.y) > 1e-4) {
        this.body.setLinvel({ x: vel.x, y: 0, z: vel.z }, true)
      }
    } else {
      if (vel.y > 0) {
        this.body.setLinvel({ x: vel.x, y: 0, z: vel.z }, true)
      }
    }
  }

  private updateMesh(dt: number): void {
    const position = this.body.translation()
    const rotation = this.body.rotation()

    this.mesh.position.set(position.x, position.y - 0.5, position.z)
    this.mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w)

    const speed = this._cachedHorizontalSpeed
    this.wheelSpin += speed * dt / WHEEL_RADIUS

    const rollAngle = Math.max(-MAX_ROLL_ANGLE,
      Math.min(MAX_ROLL_ANGLE, this.lateralVelocity * ROLL_FACTOR))
    this.mesh.rotateZ(rollAngle)

    if (this.wheelFL) {
      this.wheelFL.rotation.x = this.wheelSpin
      this.wheelFL.rotation.y = this.currentSteer
    }
    if (this.wheelFR) {
      this.wheelFR.rotation.x = this.wheelSpin
      this.wheelFR.rotation.y = this.currentSteer
    }
    if (this.wheelRL) {
      this.wheelRL.rotation.x = this.wheelSpin
    }
    if (this.wheelRR) {
      this.wheelRR.rotation.x = this.wheelSpin
    }
  }

  getPosition(): THREE.Vector3 {
    const pos = this.body.translation()
    if (isNaN(pos.x) || isNaN(pos.y) || isNaN(pos.z)) {
      return new THREE.Vector3(0, 0.5, 0)
    }
    return new THREE.Vector3(pos.x, pos.y, pos.z)
  }

  setPosition(position: THREE.Vector3): void {
    this.body.setTranslation({ x: position.x, y: position.y, z: position.z }, true)
  }

  setLookAt(angle: number): void {
    _newQuat.setFromAxisAngle(_axisY, angle)
    this.body.setRotation({ x: _newQuat.x, y: _newQuat.y, z: _newQuat.z, w: _newQuat.w }, true)
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }

  resetPhysics(): void {
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    this.currentSteer = 0
    this.lateralVelocity = 0
    this.wheelSpin = 0
    this.throttleLevel = 0
    this.currentBrakeInput = 0
    this.boostLevel = 0
    this.currentGear = 0
    this.engineRPM = this.idleRPM
    this.shiftTimer = 0
  }

  syncMesh(): void {
    const pos = this.body.translation()
    const rot = this.body.rotation()
    this.mesh.position.set(pos.x, pos.y - 0.5, pos.z)
    this.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w)
  }

  getPositionRef(): { x: number; y: number; z: number } {
    return this.body.translation()
  }

  getVelocityRef(): RAPIER.Vector {
    return this.body.linvel()
  }

  getVelocity(): THREE.Vector3 {
    const vel = this.body.linvel()
    return new THREE.Vector3(vel.x || 0, vel.y || 0, vel.z || 0)
  }

  getQuaternion(): THREE.Quaternion {
    const rot = this.body.rotation()
    return new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w)
  }

  getSpeed(): number {
    const vel = this.body.linvel()
    const vx = vel.x || 0
    const vz = vel.z || 0
    return Math.sqrt(vx * vx + vz * vz) * 3.6
  }

  getMaxSpeed(): number {
    return this.config.maxSpeed
  }

  getLateralVelocity(): number {
    return this.lateralVelocity || 0
  }

  getSteerAngle(): number {
    return this.currentSteer
  }

  getSlipAngle(): number {
    return this.calculateSlipAngle()
  }

  getGripCoefficient(): number {
    return this.calculateGripCoefficient(this.calculateSlipAngle())
  }

  getRPM(): number {
    return this.engineRPM
  }

  getCurrentGear(): number {
    return this.isReversing ? -1 : this.currentGear
  }

  getGearCount(): number {
    return this.gearRatios.length
  }

  getBoostLevel(): number {
    return this.boostLevel
  }

  getThrottle(): number {
    return this.throttleLevel
  }

  getConfig(): CarConfig {
    return this.config
  }

  getMesh(): THREE.Group {
    return this.mesh
  }

  getBody(): RAPIER.RigidBody {
    return this.body
  }

  setEnvironmentModifiers(mods: EnvironmentModifiers): void {
    const safe = safeNumber
    this.envModifiers = {
      gripMultiplier: safe(mods.gripMultiplier, 1.0),
      dragMultiplier: safe(mods.dragMultiplier, 1.0),
      brakingMultiplier: safe(mods.brakingMultiplier, 1.0),
      steerMultiplier: safe(mods.steerMultiplier, 1.0)
    }
  }

  setHeadlights(on: boolean): void {
    this.mesh.traverse((child) => {
      if (child instanceof THREE.SpotLight) {
        child.intensity = on ? 25 : 0
      }
      if (child instanceof THREE.PointLight) {
        child.intensity = on ? 1.5 : 0
      }
    })
  }

  setRoadHeight(h: number): void {
    this.roadHeight = h
  }

  getEnvironmentModifiers(): EnvironmentModifiers {
    return { ...this.envModifiers }
  }

  disposeMesh(): void {
    this.mesh.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose())
        } else {
          child.material.dispose()
        }
      }
    })
  }
}
