---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-04c-aggregate
lastStep: step-05-validate-and-complete
lastSaved: '2026-08-02'
storyId: '12.10'
storyKey: 12-10-fix-car-stuck-to-barrier-at-high-speed
storyFile: _bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-12-10-fix-car-stuck-to-barrier-at-high-speed.md
generatedTestFiles:
  - src/physics/CarController.test.ts (MODIFIED — add 2 red-phase tests: grip ratio >= 0.70, steering ratio >= 0.55 at max speed)
inputDocuments:
  - _bmad-output/specs/spec-12-10-fix-car-stuck-to-barrier-at-high-speed/SPEC.md
  - _bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md
  - src/physics/CarController.ts
  - src/physics/CarController.test.ts (convention reference + edit target)
  - src/cars/CarConfigs.ts
  - src/cars/CarFactory.ts
  - src/input/InputManager.ts
---

# ATDD Checklist — 12-10 Fix Car Getting Stuck to the Track Barrier at High Speed

Stack: frontend (Vite + Three.js + Rapier). Test framework: Vitest unit suite (co-located `src/physics/CarController.test.ts`, mock-body pattern with `vi.mock('@dimforge/rapier3d-compat')`). No browser E2E: the defect is a deterministic physics-tuning regression (speed-collapsed grip/steer scales), fully verifiable by impulse/rotation assertions on the existing mock body. Manual smoke test (AC 3) stays a manual item.

## Generation Mode

AI generation (default). No browser recording: acceptance is a deterministic ratio assertion on `CarController`'s `applyImpulse` (lateral grip) and `setRotation` (yaw) calls at two speeds, matching the existing mock-body unit convention.

## Test Strategy

| AC | Test scenario | Level | Priority |
|---|---|---|---|
| AC1 (CAP-1) | Identical slip conditions at 15 m/s vs max speed (65.3 m/s): lateral grip impulse at max speed is >= 70% of the impulse at 15 m/s. Currently ~62% (0.505/0.816). | Unit (Vitest, mock body) | P0 |
| AC2 (CAP-2) | Full steer at 15 m/s vs max speed: yaw change per update at max speed is >= 55% of the yaw at 15 m/s. Currently ~49% (0.338/0.690). Re-target the existing formula-derived 30 m/s steering test to the new floor behavior. | Unit (Vitest, mock body) | P0 |
| AC3 (CAP-3) | Manual smoke: top-speed barrier pin on Indianapolis; car separates on counter-steer + throttle; full lap; Rossini + Weissach | Manual (`npm run dev`) | P1 |
| AC4 (CAP-4) | Existing CarController tests still pass; `npm test` full suite green (254/20 baseline); `npm run build` clean | Unit + build | P1 |

## Red-phase scaffold (MODIFY `src/physics/CarController.test.ts`)

The two tests below assert the SPEC contract. Against baseline commit `9255c10` they FAIL: measured grip ratio = **0.619** (needs >= 0.70) and steering ratio = **0.490** (needs >= 0.55). This is INTENTIONAL (TDD red phase).

```typescript
describe('high-speed handling (12-10)', () => {
  const MAX_SPEED_MS = 235 / 3.6
  const dt = 1 / 60

  function setSlip(body: ReturnType<typeof makeMockBody>, fwdSpeed: number, slipDeg: number): void {
    const latSpeed = fwdSpeed * Math.tan(slipDeg * Math.PI / 180)
    body._setVelocity(latSpeed, 0, fwdSpeed)
  }

  function gripImpulseMagnitude(body: ReturnType<typeof makeMockBody>): number {
    const calls = body.applyImpulse.mock.calls as Array<[ { x: number; y: number; z: number } ]>
    // Grip impulse is applied along the car's right vector; at identity rotation it has
    // z === 0 and non-zero x. Drag and engine-brake impulses both carry a non-zero z
    // component (velocity is +z), so this filter isolates the lateral grip impulse.
    const grip = calls.find((c) => c[0].z === 0 && c[0].x !== 0)
    return grip ? Math.abs(grip[0].x) : 0
  }

  it('AC1: lateral grip impulse at max speed is >= 70% of the impulse at 15 m/s (red on baseline: ~0.62)', () => {
    body._setVelocity(0, 0, 15)
    const carLow = new CarController(body as any, mesh as any)
    setSlip(body, 15, 8)
    carLow.update(dt, makeInput())
    const impulseLow = gripImpulseMagnitude(body)

    body.applyImpulse.mockClear()
    const carHigh = new CarController(body as any, mesh as any)
    setSlip(body, MAX_SPEED_MS, 8)
    carHigh.update(dt, makeInput())
    const impulseHigh = gripImpulseMagnitude(body)

    expect(impulseLow).toBeGreaterThan(0)
    expect(impulseHigh / impulseLow).toBeGreaterThanOrEqual(0.7)
  })

  it('AC2: yaw change per update at max speed is >= 55% of the yaw at 15 m/s (red on baseline: ~0.49)', () => {
    body._setVelocity(0, 0, 15)
    const carLow = new CarController(body as any, mesh as any)
    carLow.update(dt, makeInput({ steer: 1.0 }))
    const yawLow = Math.abs(extractYAngle(body.setRotation))

    body.setRotation.mockClear()
    body._setVelocity(0, 0, MAX_SPEED_MS)
    const carHigh = new CarController(body as any, mesh as any)
    carHigh.update(dt, makeInput({ steer: 1.0 }))
    const yawHigh = Math.abs(extractYAngle(body.setRotation))

    expect(yawLow).toBeGreaterThan(0)
    expect(yawHigh / yawLow).toBeGreaterThanOrEqual(0.55)
  })
})
```

### Red-phase static check (AC4)

- [ ] `npx vitest run src/physics/CarController.test.ts` → the 2 new tests FAIL (grip ratio 0.619 < 0.70; steering ratio 0.490 < 0.55); all 17 existing tests still pass
- [ ] `npm run build` → still clean before implementation (scaffold only modifies a test file)

## Red-phase verification (2026-08-02, confirmed)

- [x] New tests fail against baseline `9255c10` — **2/2 red** (AC1 grip ratio measured **0.617** < 0.70; AC2 steering ratio measured **0.490** < 0.55)
- [x] Existing 17 CarController tests unaffected and passing (19 total: 2 failed + 17 passed)
- [x] `npm run build` clean before implementation (verify during dev-story)

## Green requirements (for dev-story)

1. Keep the two new tests exactly per the scaffold above (assertions must NOT be weakened).
2. Fix `src/physics/CarController.ts`: clamp `speedGripScale` (L277) to >= 0.7 and/or `highSpeedFactor` (L300) to >= 0.55 (recommended), OR retune `GRIP_SPEED_SCALE` (L50) / `HIGH_SPEED_STEER_FACTOR` (L51) so max-speed ratios satisfy AC1/AC2. Preserve 15-40 m/s feel.
3. Re-target the existing "high speed steering" test (~L181-191) so it asserts the new floor behavior instead of re-deriving the old 0.526 constant. Do NOT delete coverage.
4. Optionally soften the wall-stick mechanism (throttle slip-blend L344-357, or collider friction) only if grip/steer floors alone cannot achieve AC3.
5. `npm test` (full suite green) + `npm run build` (tsc + vite clean).
6. Manual smoke test (AC3): `npm run dev`, top-speed barrier pin on Indianapolis — car separates with counter-steer + throttle; full lap; Rossini + Weissach.

## Green-phase verification (2026-08-02, confirmed)

- [x] Fix applied: `speedGripScale = Math.max(0.7, 1/(1+speed*0.015))` (L277), `highSpeedFactor = Math.max(0.55, 1/(1+speed*0.03))` (L300) — top-end-only floors, low/mid-speed unchanged
- [x] `npx vitest run src/physics/CarController.test.ts` → **19/19 green** (red → green)
- [x] `npm test` full suite → **256/256 green** (254 baseline + 2 new tests)
- [x] `npm run build` (tsc + vite) → clean
- [ ] Manual smoke (AC3): `npm run dev`, Indianapolis top-speed barrier pin — user confirms barrier escape + full lap on Rossini 488 and Weissach GT3

## Guardrails

- Assertions assert the contract; do not lower the 0.70 grip or 0.55 steering thresholds to make red pass early.
- Do not repurpose `InputManager.setSteerSensitivity` (input-axis exponent) as a turn-rate gain.
- Do not change low/mid-speed (15-40 m/s) handling feel; the bug is exclusively the top-end collapse.
- Do not change other CarController tests except the one formula-derived high-speed steering assertion.

## Next Steps (task-by-task activation)

1. `bmad-dev-story` on `_bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md`
2. Run `npx vitest run src/physics/CarController.test.ts` → new tests red → green after the fix; full suite passes
3. Run `npm run build` → tsc + vite clean
4. Boot `npm run dev`, drive Indianapolis at top speed to confirm barrier escape (manual smoke)

## Validation Summary (step 5)

- Prerequisites: story approved (AC 1-4), spec distilled (SPEC-12-10), guardrails documented — PASS
- Red-phase scaffold generated as modifications to `src/physics/CarController.test.ts` — PASS
- Acceptance-criteria mapping table covers AC1-AC4 with priorities — PASS
- Red-phase marker: both tests fail against baseline (grip ratio 0.619 < 0.70; steering ratio 0.490 < 0.55) — PASS
- No placeholder assertions: exact `>= 0.7` / `>= 0.55` ratio assertions — PASS
- Temp artifacts stored under `_bmad-output/test-artifacts/` — PASS
- Story handoff: `_bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md` with ATDD Artifacts link — PASS
- Key risk: the grip-impulse filter relies on the grip impulse having `z === 0` at identity rotation (drag/engine-brake impulses carry non-zero z); if the developer changes the rotation or adds a z-component to the grip impulse, the filter must be revisited — but the current implementation (L279-284) applies the impulse purely along `_right`, so z is 0 at identity.
