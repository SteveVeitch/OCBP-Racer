import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { TRACKS } from './TrackDefinitions'
import { SplinePath } from './SplinePath'

const ROAD_HALF_WIDTH = 6
const BARRIER_OFFSET = 0.5
const BARRIER_DISTANCE = ROAD_HALF_WIDTH + BARRIER_OFFSET // 6.5m, matches TrackBuilder
const MIN_CLEARANCE = ROAD_HALF_WIDTH // 6.0m — barrier box edge must not touch the road surface
const BARRIER_DIVISIONS = 800 // matches TrackBuilder.createBarrierCollision divisions * 4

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
