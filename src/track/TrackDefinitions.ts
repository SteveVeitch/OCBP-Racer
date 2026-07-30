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
  lapCount?: number
}

export const TRACKS: TrackDefinition[] = [
  {
    id: 'drag-strip',
    name: 'Drag Strip',
    difficulty: 'Easy',
    distanceKm: 1.609,
    terrain: 'urban',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, -80),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 400),
      new THREE.Vector3(0, 0, 800),
      new THREE.Vector3(0, 0, 1200),
      new THREE.Vector3(0, 0, 1609),
      new THREE.Vector3(0, 0, 1650),
      new THREE.Vector3(25, 0, 1680),
      new THREE.Vector3(50, 0, 1695),
      new THREE.Vector3(75, 0, 1680),
      new THREE.Vector3(100, 0, 1650),
      new THREE.Vector3(100, 0, 1609),
      new THREE.Vector3(100, 0, 1200),
      new THREE.Vector3(100, 0, 800),
      new THREE.Vector3(100, 0, 400),
      new THREE.Vector3(100, 0, 0),
      new THREE.Vector3(100, 0, -50),
      new THREE.Vector3(75, 0, -80),
      new THREE.Vector3(50, 0, -95),
      new THREE.Vector3(25, 0, -80),
    ],
    roadColor: 0x444444,
    barrierColor: 0x666666,
    checkpointCount: 6,
    buildingDensity: 0,
    streetLightDensity: 0,
    releaseChannel: 'green',
    lapCount: 1
  },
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
    distanceKm: 1.87,
    terrain: 'coastal',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(5, 0, 70),
      new THREE.Vector3(25, 0, 140),
      new THREE.Vector3(90, 0, 210),
      new THREE.Vector3(180, 0, 270),
      new THREE.Vector3(290, 0, 310),
      new THREE.Vector3(400, 0, 310),
      new THREE.Vector3(460, 0, 260),
      new THREE.Vector3(490, 0, 190),
      new THREE.Vector3(510, 0, 110),
      new THREE.Vector3(525, 0, 30),
      new THREE.Vector3(510, 0, -40),
      new THREE.Vector3(460, 0, -100),
      new THREE.Vector3(390, 0, -150),
      new THREE.Vector3(310, 0, -200),
      new THREE.Vector3(230, 0, -250),
      new THREE.Vector3(140, 0, -290),
      new THREE.Vector3(60, 0, -280),
      new THREE.Vector3(0, 0, -230),
      new THREE.Vector3(-30, 0, -160),
      new THREE.Vector3(-30, 0, -90),
      new THREE.Vector3(-10, 0, -40),
    ],
    roadColor: 0x3a3a3a,
    roadColorWet: 0x2a2a3a,
    barrierColor: 0x889977,
    checkpointCount: 12,
    buildingDensity: 10,
    streetLightDensity: 12,
    releaseChannel: 'blue'
  },
  {
    id: 'suzuka-circuit',
    name: 'Suzuka Circuit',
    difficulty: 'Hard',
    distanceKm: 1.85,
    terrain: 'mountain',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 50),
      new THREE.Vector3(50, 0, 85),
      new THREE.Vector3(120, 0, 105),
      new THREE.Vector3(185, 0, 90),
      new THREE.Vector3(230, 0, 60),
      new THREE.Vector3(260, 0, 20),
      new THREE.Vector3(270, 0, -20),
      new THREE.Vector3(250, 0, -60),
      new THREE.Vector3(210, 0, -90),
      new THREE.Vector3(160, 0, -110),
      new THREE.Vector3(110, 0, -100),
      new THREE.Vector3(60, 0, -70),
      new THREE.Vector3(0, 0, -50),
      new THREE.Vector3(-50, 0, -70),
      new THREE.Vector3(-110, 0, -100),
      new THREE.Vector3(-160, 0, -110),
      new THREE.Vector3(-210, 0, -90),
      new THREE.Vector3(-250, 0, -60),
      new THREE.Vector3(-270, 0, -20),
      new THREE.Vector3(-260, 0, 20),
      new THREE.Vector3(-230, 0, 60),
      new THREE.Vector3(-185, 0, 90),
      new THREE.Vector3(-120, 0, 105),
      new THREE.Vector3(-50, 0, 85),
    ],
    roadColor: 0x3d3d3d,
    roadColorWet: 0x2d2d3d,
    barrierColor: 0x777777,
    checkpointCount: 14,
    buildingDensity: 8,
    streetLightDensity: 10,
    releaseChannel: 'blue'
  },
  {
    id: 'nurburgring',
    name: 'Nürburgring',
    difficulty: 'Hard',
    distanceKm: 1.75,
    terrain: 'mountain',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1.2, 80),
      new THREE.Vector3(-30, 2.5, 150),
      new THREE.Vector3(-100, 4.0, 200),
      new THREE.Vector3(-195, 5.5, 220),
      new THREE.Vector3(-280, 6.0, 190),
      new THREE.Vector3(-330, 4.5, 130),
      new THREE.Vector3(-340, 2.0, 60),
      new THREE.Vector3(-320, 0.5, -10),
      new THREE.Vector3(-280, -0.5, -60),
      new THREE.Vector3(-220, 0, -100),
      new THREE.Vector3(-150, 1.0, -140),
      new THREE.Vector3(-80, 2.0, -180),
      new THREE.Vector3(-30, 1.0, -140),
      new THREE.Vector3(10, 0.2, -90),
      new THREE.Vector3(15, 0, -40),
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
    distanceKm: 1.32,
    terrain: 'urban',
    defaultTimeOfDay: 'night',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(5, 0, 55),
      new THREE.Vector3(-25, 0, 100),
      new THREE.Vector3(-70, 0, 120),
      new THREE.Vector3(-120, 0, 140),
      new THREE.Vector3(-150, 0, 105),
      new THREE.Vector3(-165, 0, 50),
      new THREE.Vector3(-155, 0, 0),
      new THREE.Vector3(-120, 0, -35),
      new THREE.Vector3(-80, 0, -60),
      new THREE.Vector3(-40, 0, -80),
      new THREE.Vector3(-10, 0, -110),
      new THREE.Vector3(20, 0, -145),
      new THREE.Vector3(40, 0, -175),
      new THREE.Vector3(30, 0, -195),
      new THREE.Vector3(5, 0, -185),
      new THREE.Vector3(-15, 0, -155),
      new THREE.Vector3(-20, 0, -110),
      new THREE.Vector3(-15, 0, -60),
      new THREE.Vector3(-5, 0, -25),
    ],
    roadColor: 0x2a2a2a,
    roadColorWet: 0x1a1a2a,
    barrierColor: 0x888888,
    checkpointCount: 14,
    buildingDensity: 35,
    streetLightDensity: 28,
    releaseChannel: 'blue'
  },
  {
    id: 'indianapolis',
    name: 'Indianapolis',
    difficulty: 'Expert',
    distanceKm: 2.15,
    terrain: 'industrial',
    defaultTimeOfDay: 'day',
    defaultWeather: 'clear',
    controlPoints: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(80, 0, 70),
      new THREE.Vector3(160, 0, 110),
      new THREE.Vector3(225, 0, 80),
      new THREE.Vector3(250, 0, 25),
      new THREE.Vector3(240, 0, -30),
      new THREE.Vector3(190, 0, -80),
      new THREE.Vector3(120, 0, -100),
      new THREE.Vector3(50, 0, -80),
      new THREE.Vector3(0, 0, -50),
      new THREE.Vector3(-30, 0, -20),
      new THREE.Vector3(-50, 0, 10),
      new THREE.Vector3(-40, 0, 40),
      new THREE.Vector3(0, 0, 50),
      new THREE.Vector3(50, 0, 60),
      new THREE.Vector3(100, 0, 50),
      new THREE.Vector3(150, 0, 30),
      new THREE.Vector3(180, 0, 0),
      new THREE.Vector3(180, 0, -30),
      new THREE.Vector3(140, 0, -60),
      new THREE.Vector3(80, 0, -70),
      new THREE.Vector3(30, 0, -55),
      new THREE.Vector3(0, 0, -30),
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
