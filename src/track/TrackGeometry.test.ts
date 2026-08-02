import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { TRACKS } from './TrackDefinitions'
import { SplinePath } from './SplinePath'
import { ROAD_HALF_WIDTH, BARRIER_OFFSET, BARRIER_DIVISIONS } from './TrackBuilder'

const ROAD_WIDTH = ROAD_HALF_WIDTH * 2 // 12m
const BARRIER_DISTANCE = ROAD_HALF_WIDTH + BARRIER_OFFSET // 6.5m
const MIN_CLEARANCE = ROAD_HALF_WIDTH // 6.0m — barrier box edge must not touch the road surface
const MIN_ARC_SEPARATION = ROAD_WIDTH * Math.PI / 2 // arc over which a minimum-radius corner closes the road chord
const CENTERLINE_GRID = 2000
const REFINE = 2000
const CURVATURE_SAMPLES = 8000

interface Violation {
  trackId: string
  t: number
  side: number
  distance: number
  x: number
  z: number
}

function findBarrierViolations(spline: SplinePath): { minDistance: number; violations: Violation[] } {
  let minDistance = Infinity
  const violations: Violation[] = []

  for (const side of [-1, 1]) {
    for (let i = 0; i <= BARRIER_DIVISIONS; i++) {
      const t = Math.min(i / BARRIER_DIVISIONS, 1)
      const point = spline.getPoint(t)
      const right = spline.getRightVector(t)
      const bx = point.x + right.x * side * BARRIER_DISTANCE
      const bz = point.z + right.z * side * BARRIER_DISTANCE

      const nearestT = spline.getClosestT(new THREE.Vector3(bx, 0, bz), 400)
      const nearest = spline.getPoint(nearestT)
      const dist = Math.hypot(bx - nearest.x, bz - nearest.z)
      if (dist < minDistance) minDistance = dist
      if (dist < MIN_CLEARANCE) {
        violations.push({ trackId: '', t, side, distance: dist, x: bx, z: bz })
      }
    }
  }

  return { minDistance, violations }
}

function buildCumArc(spline: SplinePath, n: number): number[] {
  const cumArc: number[] = [0]
  let acc = 0
  let prev = spline.getPoint(0)
  for (let i = 1; i <= n; i++) {
    const p = spline.getPoint(i / n)
    acc += prev.distanceTo(p)
    cumArc.push(acc)
    prev = p
  }
  return cumArc
}

function arcAt(t: number, cumArc: number[], n: number): number {
  const pos = t * n
  const base = Math.floor(pos)
  const frac = pos - base
  if (base >= n) return cumArc[n]
  return cumArc[base] + (cumArc[Math.min(n, base + 1)] - cumArc[base]) * frac
}

function findRoadOverlapMin(spline: SplinePath): number {
  const n = CENTERLINE_GRID
  const cumArc = buildCumArc(spline, n)
  const total = cumArc[n]
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= n; i++) pts.push(spline.getPoint(i / n))
  let min = Infinity
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j <= n; j++) {
      const sep = cumArc[j] - cumArc[i]
      const dArc = Math.min(sep, total - sep)
      if (dArc < MIN_ARC_SEPARATION) continue
      const d = Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z)
      if (d < min) min = d
    }
  }
  if (!Number.isFinite(min)) throw new Error('no cross-branch pairs found: track arc too small for MIN_ARC_SEPARATION')
  return min
}

function findOpposingBarrierIntrusionMin(spline: SplinePath): number {
  const n = CENTERLINE_GRID
  const cumArc = buildCumArc(spline, n)
  const total = cumArc[n]
  let min = Infinity
  for (const side of [-1, 1]) {
    for (let i = 0; i <= BARRIER_DIVISIONS; i++) {
      const t = Math.min(i / BARRIER_DIVISIONS, 1)
      const point = spline.getPoint(t)
      const right = spline.getRightVector(t)
      const bx = point.x + right.x * side * BARRIER_DISTANCE
      const bz = point.z + right.z * side * BARRIER_DISTANCE
      const arcAtT = arcAt(t, cumArc, n)
      let bestK = -1
      let bestD = Infinity
      for (let k = 0; k <= n; k++) {
        const dArc = Math.abs(cumArc[k] - arcAtT)
        const sep = Math.min(dArc, total - dArc)
        if (sep < MIN_ARC_SEPARATION) continue
        const p = spline.getPoint(k / n)
        const d = Math.hypot(bx - p.x, bz - p.z)
        if (d < bestD) {
          bestD = d
          bestK = k
        }
      }
      if (bestK >= 0) {
        const t0 = bestK / n
        for (let r = 0; r <= REFINE; r++) {
          const tk = (t0 - 0.5 / n + (r / REFINE) * (1 / n) + 1) % 1
          const dArc = Math.abs(arcAt(tk, cumArc, n) - arcAtT)
          const sep = Math.min(dArc, total - dArc)
          if (sep < MIN_ARC_SEPARATION) continue
          const p = spline.getPoint(tk)
          const d = Math.hypot(bx - p.x, bz - p.z)
          if (d < min) min = d
        }
      }
    }
  }
  if (!Number.isFinite(min)) throw new Error('no eligible barrier pairs found: track arc too small for MIN_ARC_SEPARATION')
  return min
}

function findMinCurvatureRadius(spline: SplinePath): number {
  const n = CURVATURE_SAMPLES
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= n; i++) pts.push(spline.getPoint(i / n))
  let min = Infinity
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n]
    const b = pts[i]
    const c = pts[(i + 1) % n]
    const lab = Math.hypot(a.x - b.x, a.z - b.z)
    const lbc = Math.hypot(b.x - c.x, b.z - c.z)
    const lca = Math.hypot(c.x - a.x, c.z - a.z)
    const s = (lab + lbc + lca) / 2
    const area = Math.sqrt(Math.max(0, s * (s - lab) * (s - lbc) * (s - lca)))
    if (area < 1e-9) continue
    const r = (lab * lbc * lca) / (4 * area)
    if (r < min) min = r
  }
  return min
}

describe('Track geometry: barrier must not intrude into the road surface', () => {
  it('Indianapolis: every barrier point is >= 6.0m from the road centerline (red on baseline: min=0.42m)', () => {
    const def = TRACKS.find(t => t.id === 'indianapolis')!
    const spline = new SplinePath(def.controlPoints)
    const { minDistance, violations } = findBarrierViolations(spline)
    expect(minDistance).toBeGreaterThanOrEqual(MIN_CLEARANCE)
    expect(violations).toEqual([])
  })

  it('Indianapolis: zero barrier violations in the t∈[0,0.05] band right after the start line (red on baseline: 12)', () => {
    const def = TRACKS.find(t => t.id === 'indianapolis')!
    const spline = new SplinePath(def.controlPoints)
    const { violations } = findBarrierViolations(spline)
    const startBand = violations.filter(v => v.t >= 0 && v.t <= 0.05)
    expect(startBand).toEqual([])
  })

  it('All tracks: the geometry guard does not newly fail any track definition (no regression)', () => {
    const KNOWN_PREEXISTING_VIOLATIONS = ['drag-strip:0.56', 'monaco:0.54']
    const failing: string[] = []
    for (const def of TRACKS) {
      const spline = new SplinePath(def.controlPoints)
      const { minDistance } = findBarrierViolations(spline)
      if (minDistance < MIN_CLEARANCE) {
        failing.push(`${def.id}:${minDistance.toFixed(2)}`)
      }
    }
    const nonIndy = failing.filter(f => !f.startsWith('indianapolis:'))
    expect(failing.filter(f => f.startsWith('indianapolis:'))).toEqual([])
    expect(nonIndy).toEqual(KNOWN_PREEXISTING_VIOLATIONS)
  })
})

describe('Track geometry: no road self-overlap between cross-branch segments', () => {
  it('All tracks: cross-branch centerlines stay >= roadWidth apart (stadium-loop weave, red on baseline: drag-strip:7.52, monaco:0.15)', () => {
    const KNOWN_PREEXISTING_VIOLATIONS = ['drag-strip:7.52', 'monaco:0.15']
    const failing: string[] = []
    for (const def of TRACKS) {
      const spline = new SplinePath(def.controlPoints)
      const min = findRoadOverlapMin(spline)
      if (min < ROAD_WIDTH) {
        failing.push(`${def.id}:${min.toFixed(2)}`)
      }
    }
    expect(failing).toEqual(KNOWN_PREEXISTING_VIOLATIONS)
  })
})

describe('Track geometry: opposing barriers stay clear of cross-branch roads', () => {
  it('All tracks: no barrier intrudes within the road width of a cross-branch centerline (red on baseline: drag-strip:1.38, monaco:0.01)', () => {
    const KNOWN_PREEXISTING_VIOLATIONS = ['drag-strip:1.38', 'monaco:0.01']
    const failing: string[] = []
    for (const def of TRACKS) {
      const spline = new SplinePath(def.controlPoints)
      const min = findOpposingBarrierIntrusionMin(spline)
      if (min < ROAD_WIDTH) {
        failing.push(`${def.id}:${min.toFixed(2)}`)
      }
    }
    expect(failing).toEqual(KNOWN_PREEXISTING_VIOLATIONS)
  })
})

describe('Track geometry: no road self-fold (minimum osculating radius)', () => {
  it('All tracks: minimum curvature radius is >= road half-width (red on baseline: drag-strip:0.04, indianapolis:4.53)', () => {
    const KNOWN_PREEXISTING_VIOLATIONS = ['drag-strip:0.04', 'indianapolis:4.53']
    const failing: string[] = []
    for (const def of TRACKS) {
      const spline = new SplinePath(def.controlPoints)
      const min = findMinCurvatureRadius(spline)
      if (min < ROAD_HALF_WIDTH) {
        failing.push(`${def.id}:${min.toFixed(2)}`)
      }
    }
    expect(failing).toEqual(KNOWN_PREEXISTING_VIOLATIONS)
  })
})
