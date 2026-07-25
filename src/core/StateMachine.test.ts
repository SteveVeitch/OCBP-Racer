import { describe, it, expect, beforeEach, vi } from 'vitest'
import { StateMachine } from './StateMachine'

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value }),
    removeItem: vi.fn((key: string) => { delete store[key] }),
    clear: vi.fn(() => { store = {} }),
  }
})()

vi.stubGlobal('localStorage', localStorageMock)

describe('StateMachine', () => {
  let sm: StateMachine

  beforeEach(() => {
    vi.clearAllMocks()
    localStorageMock.clear()
    sm = new StateMachine()
  })

  describe('initial state', () => {
    it('starts at MENU', () => {
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('previous is MENU initially', () => {
      expect(sm.getPrevious()).toBe('MENU')
    })

    it('has default car', () => {
      expect(sm.getSelectedCar()).toBe('rossini-488')
    })

    it('has default track', () => {
      expect(sm.getSelectedTrack()).toBe('midnight-circuit')
    })
  })

  describe('transition', () => {
    it('transitions to new state', () => {
      sm.transition('CAR_SELECT')
      expect(sm.getCurrent()).toBe('CAR_SELECT')
    })

    it('updates previous state', () => {
      sm.transition('CAR_SELECT')
      expect(sm.getPrevious()).toBe('MENU')
    })

    it('ignores self-transition', () => {
      sm.transition('MENU')
      expect(sm.getCurrent()).toBe('MENU')
      expect(sm.getPrevious()).toBe('MENU')
    })

    it('fires listener on target state', () => {
      const cb = vi.fn()
      sm.on('CAR_SELECT', cb)
      sm.transition('CAR_SELECT')
      expect(cb).toHaveBeenCalledOnce()
    })

    it('does not fire listener on other states', () => {
      const cb = vi.fn()
      sm.on('MENU', cb)
      sm.transition('CAR_SELECT')
      expect(cb).not.toHaveBeenCalled()
    })

    it('fires multiple listeners', () => {
      const cb1 = vi.fn()
      const cb2 = vi.fn()
      sm.on('CAR_SELECT', cb1)
      sm.on('CAR_SELECT', cb2)
      sm.transition('CAR_SELECT')
      expect(cb1).toHaveBeenCalledOnce()
      expect(cb2).toHaveBeenCalledOnce()
    })

    it('chains multiple transitions', () => {
      sm.transition('CAR_SELECT')
      sm.transition('TRACK_SELECT')
      sm.transition('COUNTDOWN')
      sm.transition('RACING')
      expect(sm.getCurrent()).toBe('RACING')
      expect(sm.getPrevious()).toBe('COUNTDOWN')
    })
  })

  describe('race results', () => {
    it('starts with null results', () => {
      expect(sm.getRaceResults()).toBeNull()
    })

    it('stores race results', () => {
      const results = {
        position: 1,
        points: 10,
        totalTime: 65.5,
        bestLapTime: 20.1,
        lapTimes: [21.0, 22.5, 22.0],
        wallHits: 2,
        topSpeed: 235,
        carId: 'rossini-488',
        trackId: 'midnight-circuit'
      }
      sm.setRaceResults(results)
      expect(sm.getRaceResults()).toEqual(results)
    })
  })

  describe('car/track selection', () => {
    it('sets and gets car', () => {
      sm.setSelectedCar('kaiju-gt-r')
      expect(sm.getSelectedCar()).toBe('kaiju-gt-r')
    })

    it('sets and gets track', () => {
      sm.setSelectedTrack('spa-francorchamps')
      expect(sm.getSelectedTrack()).toBe('spa-francorchamps')
    })
  })

  describe('valid transition map (10-1-UNIT-01)', () => {
    it('allows MENU → CAR_SELECT', () => {
      expect(sm.transition('CAR_SELECT')).toBe(true)
      expect(sm.getCurrent()).toBe('CAR_SELECT')
    })

    it('allows MENU → SETTINGS', () => {
      expect(sm.transition('SETTINGS')).toBe(true)
      expect(sm.getCurrent()).toBe('SETTINGS')
    })

    it('allows MENU → LEADERBOARD', () => {
      expect(sm.transition('LEADERBOARD')).toBe(true)
      expect(sm.getCurrent()).toBe('LEADERBOARD')
    })

    it('allows MENU → DEMO', () => {
      expect(sm.transition('DEMO')).toBe(true)
      expect(sm.getCurrent()).toBe('DEMO')
    })

    it('allows DEMO → MENU', () => {
      sm.transition('DEMO')
      expect(sm.transition('MENU')).toBe(true)
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('allows CAR_SELECT → CAR_PREVIEW', () => {
      sm.transition('CAR_SELECT')
      expect(sm.transition('CAR_PREVIEW')).toBe(true)
      expect(sm.getCurrent()).toBe('CAR_PREVIEW')
    })

    it('allows CAR_SELECT → TRACK_SELECT', () => {
      sm.transition('CAR_SELECT')
      expect(sm.transition('TRACK_SELECT')).toBe(true)
      expect(sm.getCurrent()).toBe('TRACK_SELECT')
    })

    it('allows CAR_SELECT → MENU (back)', () => {
      sm.transition('CAR_SELECT')
      expect(sm.transition('MENU')).toBe(true)
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('allows CAR_PREVIEW → CAR_SELECT (back)', () => {
      sm.transition('CAR_SELECT')
      sm.transition('CAR_PREVIEW')
      expect(sm.transition('CAR_SELECT')).toBe(true)
    })

    it('allows CAR_PREVIEW → TRACK_SELECT', () => {
      sm.transition('CAR_SELECT')
      sm.transition('CAR_PREVIEW')
      expect(sm.transition('TRACK_SELECT')).toBe(true)
      expect(sm.getCurrent()).toBe('TRACK_SELECT')
    })

    it('allows full race flow: MENU → CAR_SELECT → TRACK_SELECT → COUNTDOWN → RACING → RESULTS → MENU', () => {
      sm.transition('CAR_SELECT')
      sm.transition('TRACK_SELECT')
      sm.transition('COUNTDOWN')
      sm.transition('RACING')
      sm.transition('RESULTS')
      sm.transition('MENU')
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('allows RACING → PAUSED → RACING', () => {
      sm.transition('CAR_SELECT')
      sm.transition('TRACK_SELECT')
      sm.transition('COUNTDOWN')
      sm.transition('RACING')
      expect(sm.transition('PAUSED')).toBe(true)
      expect(sm.transition('RACING')).toBe(true)
      expect(sm.getCurrent()).toBe('RACING')
    })

    it('allows PAUSED → SETTINGS', () => {
      sm.transition('CAR_SELECT')
      sm.transition('TRACK_SELECT')
      sm.transition('COUNTDOWN')
      sm.transition('RACING')
      sm.transition('PAUSED')
      expect(sm.transition('SETTINGS')).toBe(true)
      expect(sm.getCurrent()).toBe('SETTINGS')
    })

    it('allows RESULTS → CAR_SELECT', () => {
      sm.transition('CAR_SELECT')
      sm.transition('TRACK_SELECT')
      sm.transition('COUNTDOWN')
      sm.transition('RACING')
      sm.transition('RESULTS')
      expect(sm.transition('CAR_SELECT')).toBe(true)
      expect(sm.getCurrent()).toBe('CAR_SELECT')
    })
  })

  describe('invalid transition rejection (10-1-UNIT-01)', () => {
    it('rejects MENU → RACING', () => {
      expect(sm.transition('RACING')).toBe(false)
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('rejects MENU → COUNTDOWN', () => {
      expect(sm.transition('COUNTDOWN')).toBe(false)
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('rejects MENU → RESULTS', () => {
      expect(sm.transition('RESULTS')).toBe(false)
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('rejects MENU → CAR_PREVIEW', () => {
      expect(sm.transition('CAR_PREVIEW')).toBe(false)
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('rejects MENU → PAUSED', () => {
      expect(sm.transition('PAUSED')).toBe(false)
      expect(sm.getCurrent()).toBe('MENU')
    })

    it('rejects RACING → CAR_SELECT', () => {
      sm.transition('CAR_SELECT')
      sm.transition('TRACK_SELECT')
      sm.transition('COUNTDOWN')
      sm.transition('RACING')
      expect(sm.transition('CAR_SELECT')).toBe(false)
      expect(sm.getCurrent()).toBe('RACING')
    })

    it('rejects RESULTS → RACING', () => {
      sm.transition('CAR_SELECT')
      sm.transition('TRACK_SELECT')
      sm.transition('COUNTDOWN')
      sm.transition('RACING')
      sm.transition('RESULTS')
      expect(sm.transition('RACING')).toBe(false)
      expect(sm.getCurrent()).toBe('RESULTS')
    })

    it('returns false for rejected transitions', () => {
      expect(sm.transition('RACING')).toBe(false)
    })

    it('does not update previous state on rejection', () => {
      sm.transition('CAR_SELECT')
      sm.transition('RACING') // invalid
      expect(sm.getPrevious()).toBe('MENU')
    })

    it('does not fire listener on rejected transition', () => {
      const cb = vi.fn()
      sm.on('RACING', cb)
      sm.transition('RACING')
      expect(cb).not.toHaveBeenCalled()
    })
  })

  describe('state tracking (10-1-UNIT-01)', () => {
    it('tracks state through full race cycle', () => {
      const states: string[] = []
      states.push(sm.getCurrent())

      sm.transition('CAR_SELECT')
      states.push(sm.getCurrent())
      sm.transition('TRACK_SELECT')
      states.push(sm.getCurrent())
      sm.transition('COUNTDOWN')
      states.push(sm.getCurrent())
      sm.transition('RACING')
      states.push(sm.getCurrent())
      sm.transition('RESULTS')
      states.push(sm.getCurrent())
      sm.transition('MENU')
      states.push(sm.getCurrent())

      expect(states).toEqual(['MENU', 'CAR_SELECT', 'TRACK_SELECT', 'COUNTDOWN', 'RACING', 'RESULTS', 'MENU'])
    })
  })

  describe('settings', () => {
    it('returns default settings', () => {
      const settings = sm.getSettings()
      expect(settings.masterVolume).toBe(1.0)
      expect(settings.engineVolume).toBe(0.6)
      expect(settings.speedUnit).toBe('mph')
      expect(settings.graphicsQuality).toBe('high')
      expect(settings.releaseChannel).toBe('green')
    })

    it('updates settings partially', () => {
      sm.updateSettings({ speedUnit: 'kph' })
      expect(sm.getSettings().speedUnit).toBe('kph')
      expect(sm.getSettings().masterVolume).toBe(1.0)
    })

    it('persists to localStorage', () => {
      sm.updateSettings({ masterVolume: 0.5 })
      expect(localStorage.setItem).toHaveBeenCalled()
    })
  })
})
