import * as THREE from 'three'
import { TimeOfDayPreset, TimeOfDayPresets } from '../environment/TimeOfDayPresets'
import { WeatherPreset, WeatherPresets } from '../environment/WeatherPresets'

export type TerrainType = 'urban' | 'coastal' | 'mountain' | 'industrial'

export interface TrackDefinition {
  id: string
  name: string
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Expert'
  distanceKm: number
  terrain: TerrainType
  defaultTimeOfDay: string
  defaultWeather: string
  controlPoints: THREE.Vector3[]
  roadColor: number
  roadColorWet?: number
  barrierColor: number
  checkpointCount: number
  buildingDensity: number
  streetLightDensity: number
  releaseChannel: 'green' | 'blue'
}

export const TRACKS: TrackDefinition[] = [
  {
    id: 'midnight-circuit',
    name: 'Midnight Circuit',
    difficulty: 'Easy',
    distanceKm: 0.22,
    terrain: 'urban',
    defaultTimeOfDay: 'night',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 25),
      new THREE.Vector3(-8, 0, 45),
      new THREE.Vector3(-25, 0, 50),
      new THREE.Vector3(-42, 0, 45),
      new THREE.Vector3(-50, 0, 25),
      new THREE.Vector3(-50, 0, 0),
      new THREE.Vector3(-50, 0, -25),
      new THREE.Vector3(-42, 0, -45),
      new THREE.Vector3(-25, 0, -50),
      new THREE.Vector3(-8, 0, -45),
      new THREE.Vector3(0, 0, -25)
    ],
    roadColor: 0x333333,
    roadColorWet: 0x222233,
    barrierColor: 0x888888,
    checkpointCount: 8,
    buildingDensity: 25,
    streetLightDensity: 20,
    releaseChannel: 'green'
  },
  {
    id: 'spa-francorchamps',
    name: 'Spa-Francorchamps',
    difficulty: 'Medium',
    distanceKm: 0.45,
    terrain: 'coastal',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 35),
      new THREE.Vector3(-8, 2, 65),
      new THREE.Vector3(-25, 4, 80),
      new THREE.Vector3(-50, 2.5, 85),
      new THREE.Vector3(-75, 0.5, 70),
      new THREE.Vector3(-85, 0, 45),
      new THREE.Vector3(-78, 0, 18),
      new THREE.Vector3(-58, 0, 0),
      new THREE.Vector3(-35, 0, -10),
      new THREE.Vector3(-12, 0, -8),
    ],
    roadColor: 0x3a3a3a,
    roadColorWet: 0x2a2a3a,
    barrierColor: 0x889977,
    checkpointCount: 10,
    buildingDensity: 10,
    streetLightDensity: 12,
    releaseChannel: 'blue'
  },
  {
    id: 'suzuka-circuit',
    name: 'Suzuka Circuit',
    difficulty: 'Hard',
    distanceKm: 0.70,
    terrain: 'mountain',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(25, 0, 25),
      new THREE.Vector3(55, 0, 40),
      new THREE.Vector3(85, 0, 35),
      new THREE.Vector3(105, 0, 15),
      new THREE.Vector3(110, 0, -15),
      new THREE.Vector3(95, 0, -40),
      new THREE.Vector3(70, 0, -50),
      new THREE.Vector3(40, 0, -45),
      new THREE.Vector3(15, 0, -55),
      new THREE.Vector3(-10, 0, -45),
      new THREE.Vector3(-15, 0, -20),
      new THREE.Vector3(-8, 0, 5),
    ],
    roadColor: 0x3d3d3d,
    roadColorWet: 0x2d2d3d,
    barrierColor: 0x777777,
    checkpointCount: 12,
    buildingDensity: 8,
    streetLightDensity: 10,
    releaseChannel: 'blue'
  },
  {
    id: 'nurburgring',
    name: 'Nürburgring',
    difficulty: 'Hard',
    distanceKm: 0.65,
    terrain: 'mountain',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(20, 0, 30),
      new THREE.Vector3(45, 0.5, 55),
      new THREE.Vector3(75, 1.5, 65),
      new THREE.Vector3(100, 1, 50),
      new THREE.Vector3(110, 0, 25),
      new THREE.Vector3(100, 0, 0),
      new THREE.Vector3(80, 0, -20),
      new THREE.Vector3(55, 0, -35),
      new THREE.Vector3(25, 0, -40),
      new THREE.Vector3(0, 0, -30),
      new THREE.Vector3(-15, 0, -15),
      new THREE.Vector3(-8, 0, 5),
    ],
    roadColor: 0x3a3a3a,
    roadColorWet: 0x2a2a3a,
    barrierColor: 0x777777,
    checkpointCount: 12,
    buildingDensity: 2,
    streetLightDensity: 4,
    releaseChannel: 'blue'
  },
  {
    id: 'monaco',
    name: 'Monaco',
    difficulty: 'Expert',
    distanceKm: 0.55,
    terrain: 'urban',
    defaultTimeOfDay: 'night',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(15, 0, 15),
      new THREE.Vector3(35, 0, 25),
      new THREE.Vector3(55, 0, 20),
      new THREE.Vector3(65, 0, 5),
      new THREE.Vector3(60, 0, -15),
      new THREE.Vector3(45, 0, -30),
      new THREE.Vector3(25, 0, -35),
      new THREE.Vector3(5, 0, -30),
      new THREE.Vector3(-10, 0, -15),
      new THREE.Vector3(-8, 0, 0),
    ],
    roadColor: 0x2a2a2a,
    roadColorWet: 0x1a1a2a,
    barrierColor: 0x888888,
    checkpointCount: 10,
    buildingDensity: 35,
    streetLightDensity: 28,
    releaseChannel: 'blue'
  },
  {
    id: 'indianapolis',
    name: 'Indianapolis',
    difficulty: 'Expert',
    distanceKm: 0.85,
    terrain: 'industrial',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(30, 0, 30),
      new THREE.Vector3(65, 0, 50),
      new THREE.Vector3(100, 0, 55),
      new THREE.Vector3(130, 0, 40),
      new THREE.Vector3(145, 0, 15),
      new THREE.Vector3(140, 0, -15),
      new THREE.Vector3(115, 0, -40),
      new THREE.Vector3(80, 0, -55),
      new THREE.Vector3(45, 0, -55),
      new THREE.Vector3(15, 0, -45),
      new THREE.Vector3(-5, 0, -25),
      new THREE.Vector3(-8, 0, 0),
    ],
    roadColor: 0x333333,
    roadColorWet: 0x222233,
    barrierColor: 0x666666,
    checkpointCount: 14,
    buildingDensity: 20,
    streetLightDensity: 16,
    releaseChannel: 'blue'
  }
]

export function getTrackById(id: string): TrackDefinition | undefined {
  return TRACKS.find(t => t.id === id)
}

export function getTrackTimeOfDay(trackDef: TrackDefinition, override?: string): TimeOfDayPreset {
  const key = override && override !== 'auto' ? override : trackDef.defaultTimeOfDay
  return TimeOfDayPresets[key] || TimeOfDayPresets.night
}

export function getTrackWeather(trackDef: TrackDefinition, override?: string): WeatherPreset {
  const key = override && override !== 'auto' ? override : trackDef.defaultWeather
  return WeatherPresets[key] || WeatherPresets.clear
}

export function getTracksForReleaseChannel(channel: 'green' | 'blue'): TrackDefinition[] {
  if (channel === 'blue') return TRACKS
  return TRACKS.filter(t => t.releaseChannel === 'green')
}
