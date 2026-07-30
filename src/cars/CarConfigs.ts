import { CarConfig, GearboxConfig } from '../physics/CarController'

export interface EngineDefinition {
  type: string
  displacement: string
  horsepower: number
  redline: number
  baseFrequency: number
  maxFrequency: number
  primaryWaveform: OscillatorType
  secondaryWaveform: OscillatorType
}

export interface CarDefinition {
  id: string
  name: string
  subtitle: string
  color: number
  config: CarConfig
  description: string
  engine: EngineDefinition
  gearbox?: GearboxConfig
  releaseChannel: 'green' | 'blue'
}

// Rossini 488 — 7-speed DCT (Ferrari 488 Pista)
const ROSSINI_GB: GearboxConfig = {
  gearRatios: [3.08, 2.19, 1.63, 1.27, 1.03, 0.87, 0.75],
  finalDrive: 4.131,
  shiftUpRPM: 7000,
  shiftDownRPM: 3500,
  idleRPM: 800,
  redlineRPM: 8000
}

// Weissach GT3 — 7-speed PDK (Porsche 911 GT3 RS)
const WEISSACH_GB: GearboxConfig = {
  gearRatios: [3.91, 2.29, 1.74, 1.41, 1.18, 1.02, 0.88],
  finalDrive: 3.862,
  shiftUpRPM: 8000,
  shiftDownRPM: 3500,
  idleRPM: 800,
  redlineRPM: 9000
}

// Kaiju GT-R — 6-speed dual-clutch (Nissan GT-R)
const KAIJU_GB: GearboxConfig = {
  gearRatios: [4.06, 2.30, 1.60, 1.25, 1.00, 0.80],
  finalDrive: 3.921,
  shiftUpRPM: 6500,
  shiftDownRPM: 3000,
  idleRPM: 800,
  redlineRPM: 7200
}

// Stingray Z06 — 8-speed DCT (Chevrolet Corvette Z06)
const STINGRAY_GB: GearboxConfig = {
  gearRatios: [2.97, 2.07, 1.43, 1.12, 0.91, 0.77, 0.67, 0.59],
  finalDrive: 4.434,
  shiftUpRPM: 7500,
  shiftDownRPM: 3500,
  idleRPM: 800,
  redlineRPM: 8600
}

export const CARS: CarDefinition[] = [
  {
    id: 'rossini-488',
    name: 'Rossini 488',
    subtitle: 'The Prancing Horse',
    color: 0xdc143c,
    description: 'Balanced, stable, beginner-friendly. Italian mid-engine exotic with twin-turbo V8.',
    engine: {
      type: 'Twin-Turbo V8',
      displacement: '3.9L',
      horsepower: 661,
      redline: 8000,
      baseFrequency: 35,
      maxFrequency: 220,
      primaryWaveform: 'sawtooth',
      secondaryWaveform: 'sawtooth'
    },
    config: {
      mass: 1550,
      engineForce: 800,
      brakeForce: 130,
      steerSpeed: 2.2,
      maxSteerAngle: 0.45,
      maxSpeed: 280,
      dragCoeff: 1.5,
      peakGrip: 1.9,
      downforce: 1.2,
      slipAnglePeak: 8,
      slipAngleLimit: 25,
      turboLagTime: 0.15
    },
    gearbox: ROSSINI_GB,
    releaseChannel: 'green'
  },
  {
    id: 'weissach-gt3',
    name: 'Weissach GT3',
    subtitle: 'The Scalpel',
    color: 0x1a5c1a,
    description: 'High grip, precise, rewards skill. German track-focused sports car with naturally aspirated flat-6.',
    engine: {
      type: 'NA Flat-6',
      displacement: '4.0L',
      horsepower: 502,
      redline: 8500,
      baseFrequency: 40,
      maxFrequency: 260,
      primaryWaveform: 'triangle',
      secondaryWaveform: 'sawtooth'
    },
    config: {
      mass: 1400,
      engineForce: 850,
      brakeForce: 140,
      steerSpeed: 2.8,
      maxSteerAngle: 0.42,
      maxSpeed: 275,
      dragCoeff: 1.4,
      peakGrip: 2.4,
      downforce: 1.8,
      slipAnglePeak: 6,
      slipAngleLimit: 20,
      turboLagTime: 0.0
    },
    gearbox: WEISSACH_GB,
    releaseChannel: 'blue'
  },
  {
    id: 'kaiju-gt-r',
    name: 'Kaiju GT-R',
    subtitle: 'The Monster',
    color: 0x2d1b4e,
    description: 'High power, loose rear, drifts easily. Japanese turbocharged super-GT with twin-turbo V6.',
    engine: {
      type: 'Twin-Turbo V6',
      displacement: '3.8L',
      horsepower: 565,
      redline: 7200,
      baseFrequency: 30,
      maxFrequency: 200,
      primaryWaveform: 'square',
      secondaryWaveform: 'sawtooth'
    },
    config: {
      mass: 1500,
      engineForce: 950,
      brakeForce: 110,
      steerSpeed: 2.6,
      maxSteerAngle: 0.48,
      maxSpeed: 270,
      dragCoeff: 1.6,
      peakGrip: 1.6,
      downforce: 0.8,
      slipAnglePeak: 12,
      slipAngleLimit: 35,
      turboLagTime: 0.25
    },
    gearbox: KAIJU_GB,
    releaseChannel: 'blue'
  },
  {
    id: 'stingray-z06',
    name: 'Stingray Z06',
    subtitle: 'The Arrow',
    color: 0x1155cc,
    description: 'Agile, responsive, top speed focused. American mid-engine exotic with naturally aspirated V8.',
    engine: {
      type: 'NA V8',
      displacement: '5.5L',
      horsepower: 670,
      redline: 8600,
      baseFrequency: 32,
      maxFrequency: 240,
      primaryWaveform: 'sawtooth',
      secondaryWaveform: 'triangle'
    },
    config: {
      mass: 1250,
      engineForce: 750,
      brakeForce: 125,
      steerSpeed: 3.2,
      maxSteerAngle: 0.44,
      maxSpeed: 285,
      dragCoeff: 1.3,
      peakGrip: 2.1,
      downforce: 1.5,
      slipAnglePeak: 7,
      slipAngleLimit: 22,
      turboLagTime: 0.0
    },
    gearbox: STINGRAY_GB,
    releaseChannel: 'blue'
  }
]

export function getCarById(id: string): CarDefinition {
  const car = CARS.find(c => c.id === id)
  if (!car) throw new Error(`Unknown car: ${id}`)
  return car
}

export function getCarsForReleaseChannel(channel: 'green' | 'blue'): CarDefinition[] {
  if (channel === 'blue') return CARS
  return CARS.filter(c => c.releaseChannel === 'green')
}
