---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-05-validate-and-complete
lastStep: step-05-validate-and-complete
lastSaved: '2026-08-09'
storyId: '12.11'
storyKey: 12-11-physics-model-rework
storyFile: _bmad-output/implementation-artifacts/stories/12-11-physics-model-rework.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-12-11-physics-model-rework.md
generatedTestFiles:
  - src/physics/CarController.test.ts (EXTENDED — 4 new red-phase tests: coast-down, backward-slide-stop, backward-brake-impulse, grip-tracks-velocity)
  - src/ai/AIController.test.ts (EXTENDED — 1 new red-phase test: wrong-way recovery)
  - src/test-utils/makeSimBody.ts (NEW — physics-simulating body mock shared by both test files)
inputDocuments:
  - _bmad-output/specs/spec-12-11-physics-model-rework/SPEC.md
  - _bmad-output/specs/spec-12-11-physics-model-rework/implementation-map.md
  - _bmad-output/specs/spec-12-12-physics-scenario-harness/scenario-catalog.md
  - _bmad-output/implementation-artifacts/stories/12-11-physics-model-rework.md
  - _bmad-output/implementation-artifacts/deferred-work.md
  - src/physics/CarController.ts
  - src/physics/CarController.test.ts
  - src/ai/AIController.ts
  - src/track/Track.ts
  - src/track/SplinePath.ts
  - scripts/physics-harness/harness.ts
  - scripts/physics-harness/scenarios/wrong-way-ai.ts
---

# ATDD Checklist — 12-11 Physics Model Rework

Stack: Vitest 4 (node env, `src/**/*.test.ts`). The five red-phase regression tests are Vitest unit tests in `src/physics/CarController.test.ts` (extended) and `src/ai/AIController.test.ts` (extended). They must FAIL on baseline `9255c10`, go green with the structural rework. The 12-12 harness (`npm run harness`) is a separate real-physics gate (not a Vitest file) — see Harness Gate below.

## Generation Mode

AI generation. Red-phase scaffolds follow the existing `CarController.test.ts` mock conventions (mock body + mock mesh + `makeInput`) — extended with a physics-simulating body mock (see Mock Requirements), because the existing passive mock cannot represent velocity/heading change.

## ⚠️ Key ATDD Design Decision: Simulating mock body required

The existing `makeMockBody` (`CarController.test.ts:34-50`) has **no-op `applyImpulse`/`setRotation`/`setLinvel`** (`vi.fn()`s that record but never mutate state). Three of the five tests assert on **velocity magnitude change** (coast-down, backward-slide-stop, grip-tracks-velocity) and the AI test asserts on **heading change** (rotation). With a passive mock those assertions can NEVER go green regardless of implementation.

**Therefore the red-phase scaffolds must add a `makeSimBody(...)` helper** whose `applyImpulse(i)` integrates `dv = i/mass` into the mocked velocity, whose `setRotation(q)` stores the quaternion (so `rotation()` reflects steering), and whose `setLinvel`/`setTranslation` mutate state. `makeSimBody` must be additive — the existing 254 baseline tests keep using the passive `makeMockBody` untouched (constraint: existing tests pass unmodified).

## Test Strategy

| AC | Test scenario | File | Level | Priority |
|---|---|---|---|---|
| AC1 | Coast-down: from 60 m/s, no input, decel ≥ 8 m/s over 2 s (net ≥ 4 m/s/s) | `CarController.test.ts` | Unit (sim body) | P0 |
| AC1 | Backward-slide-stop: -15 m/s with brake held → `forwardSpeed ≥ -1` in 3 s | `CarController.test.ts` | Unit (sim body) | P0 |
| AC2 | Backward-brake-impulse: `applyBrake` opposes velocity when `forwardSpeed < -1` at ANY magnitude (no `REVERSE_MAX` gate) | `CarController.test.ts` | Unit (mock inspection) | P0 |
| AC3 | Grip-tracks-velocity: at 30 m/s with 3 m/s lateral slip, lateral velocity reduced ≥ 25% in 0.5 s | `CarController.test.ts` | Unit (sim body) | P0 |
| AC4 | AI wrong-way: backward-facing AI (180° from tangent) + backward velocity reaches `dot(forward, tangent) > 0.3` within 4 s | `AIController.test.ts` (NEW) | Unit (sim body + real SplinePath) | P0 |
| AC4/AC5 | Reverse-drive preserved (throttle from stationary, capped 35% maxSpeed); `calculateGripCoefficient` slip-peak/limit preserved | existing tests | Unit | P0 |
| AC5 | Full suite green (259/259), `npm run build` clean | — | Vitest + tsc/vite | P0 |
| AC5/SPEC | Harness gate: `head-on-collision`, `wrong-way-ai`, `full-ai-lap` go green; `coast-down`, `barrier-pin-escape`, `corner-hold` stay green; re-derive `--baseline` | `npm run harness` | Node (real physics) | P0 |

## Red-phase scaffolds

### 1. Coast-down (`CarController.test.ts`) — RED on baseline

```ts
it('AC1 coast-down: decelerates >= 8 m/s over 2 s from 60 m/s with no input', () => {
  const body = makeSimBody(0, 60)
  const car = new CarController(body as any, makeMockMesh() as any)
  for (let i = 0; i < 120; i++) car.update(1 / 60, makeInput())
  const v = body.linvel()
  const speed = Math.hypot(v.x, v.z)
  expect(60 - speed).toBeGreaterThanOrEqual(8)
})
```

Baseline: engine brake + drag ≈ 0.08 m/s total → **fails** (60 − ~60 = 0 < 8). Requires `applyGroundFriction()`.

### 2. Backward-slide-stop (`CarController.test.ts`) — RED on baseline

```ts
it('AC1 backward slide: brake stops a -15 m/s backward slide within 3 s', () => {
  const body = makeSimBody(0, -15)
  const car = new CarController(body as any, makeMockMesh() as any)
  for (let i = 0; i < 180; i++) car.update(1 / 60, makeInput({ brake: 1 }))
  expect(body.linvel().z).toBeGreaterThanOrEqual(-1)
})
```

Baseline: brake is a no-op above `REVERSE_MAX` (8.94) → velocity stays ≈ −15 → **fails**. Requires the backward-brake branch fix.

### 3. Backward-brake-impulse (`CarController.test.ts`) — RED on baseline

> NOTE: `applyDrag` also emits a +z impulse on baseline (dragMagnitude 0.225 × 15 = +3.375),
> so a naive `find(z > 0)` would PASS on baseline. The assertion uses a brake-scale
> threshold (`> 1000`) that only a real braking impulse can satisfy (brake impulse at
> dt=1/60 speedFactor=1 = 2000×140/60 ≈ 4667).

```ts
it('AC2 backward braking: applies opposing impulse when forwardSpeed < -1 at any speed', () => {
  const body = makeSimBody(0, -15) // forwardSpeed < -1 AND |speed| > REVERSE_MAX
  const car = new CarController(body as any, makeMockMesh() as any)

  car.update(1 / 60, makeInput({ brake: 1 }))

  const opposing = body.applyImpulse.mock.calls.find((c: any) => c[0].z > 1000)
  expect(opposing).toBeDefined()
})
```

Baseline: reverse branch skipped (`speed 15 > REVERSE_MAX 8.94`), forward branch skipped (`forwardSpeed -15 < 1`) → no impulse → **fails**. Forward-drive reverse cap stays (existing tests).

### 4. Grip-tracks-velocity (`CarController.test.ts`) — RED on baseline

```ts
it('AC3 grip: lateral velocity reduced >= 25% within 0.5 s at 30 m/s', () => {
  const body = makeSimBody(3, 30) // lateral 3, forward 30 (slip ~5.7 deg)
  const car = new CarController(body as any, makeMockMesh() as any)
  for (let i = 0; i < 30; i++) car.update(1 / 60, makeInput())
  expect(Math.abs(body.linvel().x)).toBeLessThanOrEqual(2.25)
})
```

Baseline: grip kick ≈ 0.34 m/s/s → lateral ≈ 2.83 after 0.5 s > 2.25 → **fails**. Requires velocity-tracking grip (structural, not clamp floors). `calculateGripCoefficient` + slip-peak/limit curve preserved (existing tests at `:209-233`).

### 5. AI wrong-way recovery (`AIController.test.ts`, NEW file) — RED on baseline

```ts
import { Track, TRACKS } from '../track/Track'           // TRACKS re-exported via Track.ts
import { SplinePath } from '../track/SplinePath'
import { CarController } from '../physics/CarController'
import { AIController } from './AIController'
import * as THREE from 'three'
vi.mock('@dimforge/rapier3d-compat', () => ({ default: {} }))

it('AC4 wrong-way: backward-facing AI re-aligns (dot > 0.3) within 4 s', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.5)          // deterministic startDelay
  const track = new Track(TRACKS[0])
  const spline = track.getSpline()
  const startRot = track.getStartRotation()
  const startPos = track.getStartPosition(0)
  const body = makeSimBody(...)                          // position/rotation-returning sim body
  const mesh = makeMockMesh()
  const car = new CarController(body as any, mesh as any)
  car.setPosition(startPos.clone())
  car.setLookAt(startRot + Math.PI)                     // facing backward
  body._setVelocity(0, 0, -25)                          // strong backward velocity
  const ai = new AIController(car, spline, 'normal', [car])

  let alignedAt = -1
  let sustained = 0
  for (let i = 0; i < 240; i++) {
    const input = ai.update(1 / 60)
    car.update(1 / 60, input)
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(car.getQuaternion())
    const t = spline.getClosestT(car.getPosition(), 1000)
    const tangent = spline.getTangent(t)
    const dot = fwd.dot(tangent)
    if (dot > 0.3) { sustained++; if (sustained >= 15 && alignedAt < 0) alignedAt = i }
    else sustained = 0
  }
  expect(alignedAt).toBeGreaterThanOrEqual(0)
  expect(alignedAt * (1 / 60)).toBeLessThanOrEqual(4)
})
```

Baseline: AI throttles along backward heading, `checkCrashRecovery` never fires, `updateTargetT` stays forward-biased → stays backward → **fails**. Requires wrong-way detection entering recovery. Determinism: seed `Math.random` before constructing the AI (mirrors harness `seedRandom`). Alternative acceptable implementation: mirror the harness `createContext` real-physics pattern — but the sim-body + real `SplinePath` approach needs no Rapier WASM and matches existing conventions (preferred).

## Mock Requirements

### `makeSimBody(velX, velZ, mass=1500)` (NEW helper, `CarController.test.ts` + shared by `AIController.test.ts`)

- `linvel()` returns a live `{x,y,z}` object; `_setVelocity(x,y,z)` mutates it.
- `applyImpulse(i)` — `vi.fn` that ALSO integrates `vel += i/mass` (so `dv = impulse/mass`).
- `setRotation(q)` — `vi.fn` that stores the quaternion; `rotation()` returns the live object (so steering changes heading).
- `setLinvel(v)`/`setTranslation(p)` — mutate state; `translation()` returns live `{x,y,z}`.
- `setAngvel`, `_setPosition` — same shape as `makeMockBody`.
- Mass must match the car config used (`DEFAULT_CONFIG.mass = 1500` in `CarController.test.ts`).
- DO NOT change `makeMockBody` — baseline tests rely on passive spies.

### Math.random seeding (`AIController.test.ts`)

- `vi.spyOn(Math, 'random').mockReturnValue(0.5)` before constructing the AI (fixes `startDelay = 0.2 + Math.random() * 0.6`); `vi.restoreAllMocks()` in `afterEach`.

## Guardrails

- **Structural fix only** — do NOT weaken thresholds; the new tests must pass via longitudinal friction + backward braking + velocity-tracking grip + wrong-way detection, NOT by re-introducing the 12-10 clamp floors (`GRIP_SPEED_SCALE`/`HIGH_SPEED_STEER_FACTOR`).
- `calculateGripCoefficient` + slip-peak/limit curve preserved; reverse-drive capped at 35% maxSpeed preserved (existing reverse tests `:108-138` stay green).
- Ground friction is XZ-plane only; `applyEngineBrake`/`applyDrag` stay as-is (friction additive).
- All existing `CarController.test.ts` tests pass unmodified; full suite 254 → 259.
- Harness thresholds stay per `scenario-catalog.md` — do NOT weaken them to pass.
- `npm run harness` must stay deterministic (byte-identical `latest.json`) and non-bundled in `dist/`.
- DW-7: `world.timestep = PHYSICS_TIMESTEP` in `src/physics/PhysicsWorld.ts:36-40` lands in this story; harness README notes the dependency.

## Next Steps (task-by-task activation)

1. ✅ `makeSimBody` helper written (`src/test-utils/makeSimBody.ts`)
2. ✅ 4 CarController red-phase tests + 1 AIController red-phase test written
3. ✅ Run `npx vitest run src/physics/CarController.test.ts src/ai/AIController.test.ts` → 5 NEW tests FAIL on baseline `9255c10`, all 32 existing tests PASS
4. ▶ `bmad-dev-story` on `_bmad-output/implementation-artifacts/stories/12-11-physics-model-rework.md` → implement structural rework (ground friction, backward brake, grip, wrong-way) until new tests go green
5. `npm test` → 259/259; `npm run build` → clean
6. `npm run harness` → red scenarios flip green, guardrails stay green; `npm run harness -- --baseline` re-derives golden baseline

## Running Tests

```bash
# Red/green phase (per story task 1)
npx vitest run src/physics/CarController.test.ts src/ai/AIController.test.ts

# Full suite
npm test

# Real-physics gate
npm run harness
npm run harness -- --baseline
```

## Red-phase verification (confirmed 2026-08-09)

- [x] 5 new tests FAIL on baseline `9255c10` with the expected failure reasons above (coast-down 4.04 < 8, backward-slide-stop stayed -14.6, backward-brake-impulse none > 1000, grip-tracks-velocity 2.93 > 2.25, AI wrong-way never aligned)
- [x] All existing `CarController.test.ts` tests still PASS with `makeSimBody` added (passive `makeMockBody` untouched)
- [x] `npm test` — 259 total, 254 passed, 5 failed (exactly the new red-phase tests)
- [ ] `npm run build` — clean (to confirm during dev-story green phase)

## Validation Summary (step 5)

- Prerequisites: story ready-for-dev (AC 1-5), spec distilled (SPEC-12-11 + implementation-map companion), DW-7 deferred item included, harness gate catalog adopted — PASS
- Red-phase scaffolds: 5 tests mapped 1:1 to AC1-AC4, real acceptance-threshold assertions (no placeholder/skip bodies), sim-body helper identified as the load-bearing mock requirement — PASS
- Acceptance-criteria mapping: AC1×2, AC2×1 (+preservation), AC3×1 (+preservation), AC4×1 (+full-lap harness gate), AC5×1 (suite/build) — PASS
- No-placeholder rule: every scaffold asserts the AC threshold directly; zero `test.skip()` — PASS
- Guardrails: structural-only, no clamp re-introduction, no threshold weakening, existing tests unmodified, harness deterministic + unbundled — PASS
- Key risk: passive `makeMockBody` cannot represent velocity/heading change → mitigated by additive `makeSimBody` (documented above)
- Key risk: AI test determinism (startDelay) → mitigated by `vi.spyOn(Math, 'random')` seeding
- Key risk: harness determinism after physics change → verify byte-identical `latest.json` before `--baseline`
- Key risk: full-ai-lap 40 s simulated budget unaffected by rework → verify harness wall-clock < 60 s
