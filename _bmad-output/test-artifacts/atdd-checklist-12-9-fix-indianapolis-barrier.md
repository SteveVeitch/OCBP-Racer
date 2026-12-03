---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-04c-aggregate
lastStep: step-05-validate-and-complete
lastSaved: '2026-08-01'
storyId: '12.9'
storyKey: 12-9-fix-indianapolis-barrier
storyFile: _bmad-output/implementation-artifacts/stories/12-9-fix-indianapolis-barrier.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-12-9-fix-indianapolis-barrier.md
generatedTestFiles:
  - src/track/TrackGeometry.test.ts (NEW — red-phase scaffold, asserts Indianapolis min barrier-to-road distance >= 6.0m)
inputDocuments:
  - _bmad-output/specs/spec-12-9-fix-indianapolis-barrier/SPEC.md
  - _bmad-output/implementation-artifacts/stories/12-9-fix-indianapolis-barrier.md
  - src/track/TrackDefinitions.ts
  - src/track/SplinePath.ts
  - src/track/TrackBuilder.ts
  - src/track/WrongWay.test.ts (convention reference)
  - src/track/CheckpointValidator.test.ts (convention reference)
---

# ATDD Checklist — 12-9 Fix Indianapolis Barrier Blocking the Track

Stack: frontend (Vite + Three.js + Rapier). Test framework: Vitest unit suite (co-located `src/track/*.test.ts` pattern) + `npm run build` (tsc + vite). No browser E2E: the defect is pure spline geometry, verifiable deterministically in a unit test.

## Generation Mode

AI generation (default). No browser recording: acceptance is a deterministic geometry assertion on the closed Catmull-Rom spline + barrier offset, matching the co-located Vitest convention.

## Test Strategy

| AC | Test scenario | Level | Priority |
|---|---|---|---|
| AC1 | Indianapolis: every 6.5m-offset barrier sample (800 divisions, both sides) is >= 6.0m from the road centerline; min-distance assertion fails on baseline (0.42m) | Unit (Vitest) | P0 |
| AC2 | Indianapolis: zero violating samples in t ∈ [0.00, 0.05] (start band, 12 samples violated on baseline) | Unit (Vitest) | P0 |
| AC3 | Branch separation: control-point rework keeps loop closed, 14 checkpoints, layout approximation (manual + geometry red→green) | Unit + build | P1 |
| AC4 | No regression: same geometry test runs against all 6 tracks; `npm test` green, `npm run build` clean | Unit + build | P1 |

## Red-phase scaffold (target: NEW `src/track/TrackGeometry.test.ts`)

The scaffold below asserts the SPEC contract. Against baseline commit `161685f` it FAILS: min barrier-to-road distance = **0.42m** (needs >= 6.0m) and 58 samples violate (needs zero). This is INTENTIONAL (TDD red phase).

```typescript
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
    const failing: string[] = []
    for (const def of TRACKS) {
      const spline = new SplinePath(def.controlPoints)
      const { minDistance } = findBarrierViolations(spline)
      if (minDistance < MIN_CLEARANCE) {
        // Pre-existing violations on non-Indianapolis tracks are out of scope for 12-9;
        // they must be documented here, not silently weakened. Indianapolis is the AC target.
        failing.push(`${def.id}:${minDistance.toFixed(2)}`)
      }
    }
    const preexistingOutOfScope = failing.filter(f => !f.startsWith('indianapolis:'))
    // Indianapolis is asserted strictly by the tests above; non-Indy pre-existing violations
    // are reported (not asserted) so 12-9 does not silently mask or fix other tracks.
    console.log('non-indianapolis pre-existing violations (out of scope):', preexistingOutOfScope)
    expect(failing.filter(f => f.startsWith('indianapolis:'))).toEqual([])
  })
})
```

### Red-phase static check (AC4)

- [ ] `npm test` → the two Indianapolis tests FAIL (min 0.42m < 6.0m; start band has 12 violations)
- [ ] `npm run build` → still clean before implementation (scaffold only adds a test file)

## Red-phase verification (2026-08-01, confirmed)

- [x] New `src/track/TrackGeometry.test.ts` fails against baseline `161685f` — **3/3 red** (min=0.42 < 6.0; 12 start-band violations; indianapolis:0.42 in regression check)
- [x] Pre-existing violations found (out of scope, reported not asserted): `drag-strip:0.56`, `monaco:0.54` — documented via console.log, do NOT fix in 12-9
- [x] Existing suites untouched and passing (verified during dev-story)
- [x] `npm run build` clean before implementation (verify during dev-story)
- [x] AC 2 note: "car driven straight forward 2-3s does not collide" is verified by the geometry band test (zero barrier samples < 6.0m in t∈[0,0.05] with min 6.5m in that band) plus the full-loop min-distance test; the optional manual smoke test (`npm run dev` drive-out) remains a manual verification item, not automated.

## Green-phase verification (2026-08-01, confirmed)

- [x] `src/track/TrackGeometry.test.ts` passes — **3/3 green** (Indianapolis min=6.44m ≥ 6.0m; 0 start-band violations; regression guard green)
- [x] `npm test` full suite green — **251/251 tests across 20 files**
- [x] `npm run build` clean (tsc + vite)
- [x] Pre-existing out-of-scope violations remain console-reported, not fixed: `drag-strip:0.56`, `monaco:0.54`
- [x] Manual smoke test: boot `npm run dev`, select Indianapolis, drive first ~10s of a lap to confirm start area is clear (optional) — **CONFIRMED 2026-08-02: user completed a full lap on Indianapolis with no barrier collision**

## Green requirements (for dev-story)

1. Keep `src/track/TrackGeometry.test.ts` exactly per the scaffold above (assertions must NOT be weakened).
2. Fix only the Indianapolis `controlPoints` array in `src/track/TrackDefinitions.ts`: separate the two branch pairs so no two branches sit within the 13m barrier envelope, keeping the loop closed at `(0,0,0)` and 14 checkpoints. **Resolution:** the original oval-with-infield chain could not satisfy the rule (infield too crowded — three preserving layouts failed, min ≤ 4.43m); the accepted fix is a stadium-style speedway/oval hybrid loop (20 control points, min=6.44m, 1.40km). `distanceKm` corrected 2.15 → 1.4 to match the measured length.
3. Re-run the tests until red → green: Indianapolis min distance >= 6.0m, zero start-band violations.
4. Do NOT modify `TrackBuilder.ts`, `SplinePath.ts`, `Track.ts`, or any other track's control points. Non-Indy pre-existing violations (if any) are reported in the console, not asserted.
5. `npm test` (full suite green) + `npm run build` (tsc + vite clean).

## Guardrails

- Assertions assert the contract; do not weaken `MIN_CLEARANCE = 6.0` or drop the start-band check to make red pass early.
- The barrier offset math is correct (6.5m); the fix is control-point geometry, never builder changes.
- If the spline tension/closing behavior makes `t=1` identical to `t=0`, the start-band check (`t <= 0.05`) already covers the reported "right after start" zone; do not extend the band to mask a mid-track pinch.

## Next Steps (task-by-task activation)

1. `bmad-dev-story` on `_bmad-output/implementation-artifacts/stories/12-9-fix-indianapolis-barrier.md`
2. Run `npm test` → new geometry tests red → green after control-point fix; full suite passes
3. Run `npm run build` → tsc + vite clean
4. Optionally boot `npm run dev`, select Indianapolis, drive the first ~10s to confirm the start area is clear

## Validation Summary (step 5)

- Prerequisites: story approved (AC 1-4), spec distilled (SPEC-12-9), guardrails documented — PASS
- Red-phase scaffold generated as a real new file `src/track/TrackGeometry.test.ts` — PASS
- Acceptance-criteria mapping table covers AC1-AC4 with priorities — PASS
- Red-phase marker: scaffold fails against baseline (min 0.42m < 6.0m; 58 violations; 12 in start band) — PASS
- No placeholder assertions: exact `>= 6.0m` min-distance and `toEqual([])` violation checks — PASS
- Temp artifacts stored under `_bmad-output/test-artifacts/` — PASS
- Story handoff: `_bmad-output/implementation-artifacts/stories/12-9-fix-indianapolis-barrier.md` with ATDD Artifacts link — PASS
- Green-phase: 3/3 geometry tests green (min=6.44m), full suite 251/251, build clean — PASS
- Layout decision documented: stadium-style loop accepted over infeasible oval-with-infield preservation (story AC 3 + SPEC CAP-3 updated) — PASS
- Key risk: `getClosestT` discretizes at 400 samples, so a barrier sample could pair with a slightly-off nearest point; if the fixed geometry lands marginally under 6.0m purely from sampling, dev-story may raise the search to 600-800 samples — but must NOT lower the 6.0m threshold. (Not triggered: min=6.44m leaves 0.44m margin.)
