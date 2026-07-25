interface RaceResult {
  position: number
  points: number
  totalTime: number
  bestLapTime: number
  wallHits: number
  topSpeed: number
}

interface RaceInput {
  position: number
  totalTime: number
  bestLapTime: number
  wallHits: number
  topSpeed: number
  lapTimes: number[]
}

export const DNF_SENTINEL = Infinity

export interface RacerEntry {
  time: number
  id: string
}

export interface ResolvedEntry {
  id: string
  position: number
  points: number
}

export class ScoreCalculator {
  private pointsMap: Record<number, number> = {
    1: 10,
    2: 7,
    3: 5,
    4: 2,
  }

  getPoints(position: number): number {
    return this.pointsMap[position] ?? 0
  }

  calculateResults(input: RaceInput): RaceResult {
    return {
      position: input.position,
      points: this.getPoints(input.position),
      totalTime: input.totalTime,
      bestLapTime: input.bestLapTime,
      wallHits: input.wallHits,
      topSpeed: input.topSpeed,
    }
  }

  resolvePositions(racers: RacerEntry[]): ResolvedEntry[] {
    if (racers.length === 0) return []
    const filtered = racers.map(r => ({ ...r, time: Number.isNaN(r.time) ? DNF_SENTINEL : r.time }))
    const sorted = filtered.sort((a, b) => a.time - b.time)
    const results: ResolvedEntry[] = []
    let currentPos = 1
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i].time !== sorted[i - 1].time) {
        currentPos = i + 1
      }
      const isDNF = sorted[i].time === DNF_SENTINEL
      results.push({
        id: sorted[i].id,
        position: isDNF ? sorted.length : currentPos,
        points: isDNF ? 0 : this.getPoints(currentPos),
      })
    }
    return results
  }

  formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toFixed(3).padStart(6, '0')}`
  }

  getOrdinal(n: number): string {
    const s = ['th', 'st', 'nd', 'rd']
    const v = n % 100
    return n + (s[(v - 20) % 10] || s[v] || s[0])
  }

  convertSpeed(kmh: number, unit: 'mph' | 'kph'): number {
    return unit === 'mph' ? Math.round(kmh * 0.621371) : Math.round(kmh)
  }

  speedUnitLabel(unit: 'mph' | 'kph'): string {
    return unit.toUpperCase()
  }
}
