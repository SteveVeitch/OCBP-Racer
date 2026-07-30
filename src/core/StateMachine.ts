export type GameState =
  | 'MENU'
  | 'CAR_SELECT'
  | 'CAR_PREVIEW'
  | 'TRACK_SELECT'
  | 'COUNTDOWN'
  | 'RACING'
  | 'PAUSED'
  | 'RESULTS'
  | 'SETTINGS'
  | 'DEMO'
  | 'LEADERBOARD'

export interface RaceResults {
  position: number
  points: number
  totalTime: number
  bestLapTime: number
  lapTimes: number[]
  wallHits: number
  topSpeed: number
  carId: string
  trackId: string
}

export type AIDifficulty = 'easy' | 'normal' | 'hard' | 'expert'

export interface GameSettings {
  masterVolume: number
  engineVolume: number
  steerSensitivity: number
  speedUnit: 'mph' | 'kph'
  graphicsQuality: 'low' | 'medium' | 'high'
  weatherOverride: string
  todOverride: string
  demoEnabled: boolean
  cameraDefault: 'chase' | 'cockpit' | 'windscreen' | 'hood' | 'bumper'
  fogEnabled: boolean
  aiDifficulty: AIDifficulty
  releaseChannel: 'green' | 'blue'
}

const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 1.0,
  engineVolume: 0.6,
  steerSensitivity: 1.0,
  speedUnit: 'mph',
  graphicsQuality: 'high',
  weatherOverride: 'auto',
  todOverride: 'auto',
  demoEnabled: true,
  cameraDefault: 'chase',
  fogEnabled: true,
  aiDifficulty: 'normal',
  releaseChannel: 'blue'
}

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem('ocbp-settings')
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...DEFAULT_SETTINGS, ...parsed }
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_SETTINGS }
}

function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem('ocbp-settings', JSON.stringify(settings))
  } catch { /* ignore */ }
}

const VALID_TRANSITIONS: Record<GameState, GameState[]> = {
  MENU: ['CAR_SELECT', 'SETTINGS', 'LEADERBOARD', 'DEMO'],
  CAR_SELECT: ['CAR_PREVIEW', 'TRACK_SELECT', 'MENU'],
  CAR_PREVIEW: ['CAR_SELECT', 'TRACK_SELECT'],
  TRACK_SELECT: ['COUNTDOWN', 'CAR_SELECT', 'CAR_PREVIEW', 'SETTINGS'],
  COUNTDOWN: ['RACING', 'PAUSED', 'MENU'],
  RACING: ['PAUSED', 'RESULTS', 'MENU'],
  PAUSED: ['RACING', 'COUNTDOWN', 'MENU', 'SETTINGS'],
  RESULTS: ['MENU', 'CAR_SELECT'],
  SETTINGS: ['MENU', 'TRACK_SELECT', 'PAUSED'],
  DEMO: ['MENU'],
  LEADERBOARD: ['MENU'],
}

export class StateMachine {
  private current: GameState = 'MENU'
  private previous: GameState = 'MENU'
  private listeners: Map<GameState, (() => void)[]> = new Map()
  private raceResults: RaceResults | null = null
  private selectedCarId = 'rossini-488'
  private selectedTrackId = 'drag-strip'
  private settings: GameSettings = loadSettings()

  getCurrent(): GameState {
    return this.current
  }

  getPrevious(): GameState {
    return this.previous
  }

  transition(next: GameState): boolean {
    if (this.current === next) {
      console.warn(`[StateMachine] transition ignored: already in ${next}`)
      return false
    }
    const allowed = VALID_TRANSITIONS[this.current]
    if (!allowed || !allowed.includes(next)) {
      console.warn(`[StateMachine] invalid transition: ${this.current} → ${next}`)
      return false
    }
    this.previous = this.current
    this.current = next
    this.notify(next)
    return true
  }

  on(state: GameState, callback: () => void): void {
    if (!this.listeners.has(state)) {
      this.listeners.set(state, [])
    }
    this.listeners.get(state)!.push(callback)
  }

  private notify(state: GameState): void {
    const callbacks = this.listeners.get(state)
    if (callbacks) {
      callbacks.forEach(cb => cb())
    }
  }

  setRaceResults(results: RaceResults): void {
    this.raceResults = results
  }

  getRaceResults(): RaceResults | null {
    return this.raceResults
  }

  setSelectedCar(id: string): void {
    this.selectedCarId = id
  }

  getSelectedCar(): string {
    return this.selectedCarId
  }

  setSelectedTrack(id: string): void {
    this.selectedTrackId = id
  }

  getSelectedTrack(): string {
    return this.selectedTrackId
  }

  getSettings(): GameSettings {
    return this.settings
  }

  updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial }
    saveSettings(this.settings)
  }
}
