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
    distanceKm: 1.75,
    terrain: 'coastal',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 210),
      new THREE.Vector3(-48, 0, 390),
      new THREE.Vector3(-150, 0, 480),
      new THREE.Vector3(-300, 0, 510),
      new THREE.Vector3(-450, 0, 420),
      new THREE.Vector3(-510, 0, 270),
      new THREE.Vector3(-468, 0, 108),
      new THREE.Vector3(-348, 0, 0),
      new THREE.Vector3(-210, 0, -60),
      new THREE.Vector3(-72, 0, -48),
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
    distanceKm: 1.77,
    terrain: 'mountain',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(125, 0, 125),
      new THREE.Vector3(275, 0, 200),
      new THREE.Vector3(425, 0, 175),
      new THREE.Vector3(525, 0, 75),
      new THREE.Vector3(550, 0, -75),
      new THREE.Vector3(475, 0, -200),
      new THREE.Vector3(350, 0, -250),
      new THREE.Vector3(200, 0, -225),
      new THREE.Vector3(75, 0, -275),
      new THREE.Vector3(-50, 0, -225),
      new THREE.Vector3(-75, 0, -100),
      new THREE.Vector3(-50, 0, -50),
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
    distanceKm: 1.72,
    terrain: 'mountain',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(100, 0, 150),
      new THREE.Vector3(225, 0, 275),
      new THREE.Vector3(375, 0, 325),
      new THREE.Vector3(500, 0, 250),
      new THREE.Vector3(550, 0, 125),
      new THREE.Vector3(500, 0, 0),
      new THREE.Vector3(400, 0, -100),
      new THREE.Vector3(275, 0, -175),
      new THREE.Vector3(125, 0, -200),
      new THREE.Vector3(0, 0, -150),
      new THREE.Vector3(-60, 0, -90),
      new THREE.Vector3(-40, 0, -60),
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
    distanceKm: 1.24,
    terrain: 'urban',
    defaultTimeOfDay: 'night',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(90, 0, 90),
      new THREE.Vector3(210, 0, 150),
      new THREE.Vector3(330, 0, 120),
      new THREE.Vector3(390, 0, 30),
      new THREE.Vector3(360, 0, -90),
      new THREE.Vector3(270, 0, -180),
      new THREE.Vector3(150, 0, -210),
      new THREE.Vector3(30, 0, -180),
      new THREE.Vector3(-48, 0, -90),
      new THREE.Vector3(-36, 0, -36),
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
    distanceKm: 2.06,
    terrain: 'industrial',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(150, 0, 150),
      new THREE.Vector3(325, 0, 250),
      new THREE.Vector3(500, 0, 275),
      new THREE.Vector3(650, 0, 200),
      new THREE.Vector3(725, 0, 75),
      new THREE.Vector3(700, 0, -75),
      new THREE.Vector3(575, 0, -200),
      new THREE.Vector3(400, 0, -275),
      new THREE.Vector3(225, 0, -275),
      new THREE.Vector3(75, 0, -225),
      new THREE.Vector3(-25, 0, -125),
      new THREE.Vector3(-40, 0, -50),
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
