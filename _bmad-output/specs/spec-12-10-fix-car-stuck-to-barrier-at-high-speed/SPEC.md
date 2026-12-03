---
id: SPEC-12-10-fix-car-stuck-to-barrier-at-high-speed
companions:
  - ../implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md
sources: []
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Fix Car Getting Stuck to the Track Barrier at High Speed

## Why

A pain to solve, reported by the user (2026-08-02): "Once the car hits top speed it understeers into the barrier on the first turn and gets STUCK to the barrier. It stays pinned to the wall through the corner and even after the track straightens. Only by slowing to ~70mph can it pull away, but accelerating re-creates the sticking." Both the Rossini 488 and Weissach GT3 are affected. The root cause is a speed-based collapse of lateral recovery in `src/physics/CarController.ts`: at 235 km/h the lateral-grip scale is 0.505× and the steering factor is 0.338× of their low-speed values, so a car pinned against a barrier cannot generate enough force to separate, and the throttle slip-blend shoves it along the wall. This makes racing unviable at full throttle.

## Capabilities

- **CAP-1** — High-speed lateral grip does not collapse
  - **intent:** A player's car retains most of its low-speed lateral grip at top speed so it can generate enough lateral force to separate from a barrier.
  - **success:** A Vitest regression test (existing mock-body pattern in `CarController.test.ts`) asserts that, for identical slip conditions, the lateral grip impulse applied at the car's max speed is **≥ 70%** of the impulse at 15 m/s (right-vector component of `applyImpulse`). Currently ≈ 62%; fails on baseline, passes after the fix.
- **CAP-2** — High-speed steering authority does not collapse
  - **intent:** A player's car retains enough steering authority at top speed to turn in for corners and rotate its nose away from a barrier.
  - **success:** A Vitest regression test asserts the yaw change per update under full steer at max speed is **≥ 55%** of the yaw change at 15 m/s (via `body.setRotation` and the `extractYAngle` helper). Currently ≈ 49%; fails on baseline, passes after the fix.
- **CAP-3** — Barrier escape at top speed
  - **intent:** A car pinned against a barrier at top speed can drive away once the track straightens.
  - **success:** Manual smoke test in `npm run dev` — counter-steering + throttle separates the car from the wall on both Rossini 488 and Weissach GT3, and a normal full lap on Indianapolis completes without the car becoming permanently pinned to the barrier.
- **CAP-4** — No regression
  - **intent:** Existing physics behavior at low/mid speed and the rest of the codebase remain intact.
  - **success:** All existing `CarController.test.ts` tests pass (brake, reverse, gearing, steering flip, grip, turbo, RPM) — only the one formula-derived high-speed steering assertion may be re-targeted; `npm test` full suite green (254 tests / 20 files baseline); `npm run build` (tsc + vite) clean.

## Constraints

- The defect is in `src/physics/CarController.ts`: `speedGripScale = 1/(1+speed*0.015)` (`GRIP_SPEED_SCALE` L50, used L277) falls to 0.505× at 235 km/h; `highSpeedFactor = 1/(1+speed*0.03)` (`HIGH_SPEED_STEER_FACTOR` L51, used L300) falls to 0.338×. Grip impulse (L279) = `sign*gripCoeff*mass*0.0015*speedGripScale*gripMultiplier*brakeGripReduction`; turn rate (L301) = `currentSteer*speedFactor*highSpeedFactor*steerSpeed*steerMultiplier`. The fix clamps floors or retunes the constants so the top end does not collapse; low/mid-speed (15-40 m/s) handling feel must remain unchanged.
- Primary edit surface: `CarController.ts` (constants L50-51; uses L277/279/300/301) and `CarController.test.ts` (two new regression tests + re-target the one formula-derived steering assertion, ~L181-191). `CarFactory.ts:368` (car friction 0.8) and `TrackBuilder.ts:363` (barrier friction) are optional tuning ONLY if the grip/steer floors alone cannot achieve barrier escape (CAP-3); if changed, full suite + smoke test required.
- `InputManager.setSteerSensitivity` (`:193-200`) maps 0-2 to an input-axis exponent (`STEER_EXPONENT = 2.0 - sens*0.6`); it is NOT a turn-rate multiplier and must not be repurposed as a force gain in this story. This is why 160% sensitivity did not help.
- Steering rotates the body directly via `setRotation` (`:306-309`, no lateral slip limiting of the heading); the stuck state is an impulse balance — weak grip + throttle-along-wall `slipBlendFactor` (L344-357) + friction — not a locked heading. The throttle slip-blend may be softened only as a secondary measure.
- CarConfig defaults (`CarController.ts:31-44`): mass 1500, maxSpeed 235 km/h, peakGrip 1.9, maxSteerAngle 0.5, steerSpeed 2.5. Per-car (`CarConfigs.ts`): Rossini engineForce 800 / maxSteerAngle 0.45 / peakGrip 1.9; Weissach 850 / 0.42 / 2.4. Tests use the mock-body pattern (`makeMockBody`) with `dt = 1/60`, inspecting `applyImpulse` and `setRotation` `vi.fn()` calls; physics runs at a 120 Hz fixed step.

## Non-goals

- No repurposing of the steering-sensitivity slider as a turn-rate gain; no changes to AI controllers, tracks, or other gameplay systems; no changes to low/mid-speed handling feel; no changes to other CarController tests beyond the one formula-derived steering assertion.

## Success signal

A developer runs `npm test`: the two new `CarController.test.ts` regression tests pass (max-speed grip impulse ≥ 70% of 15 m/s, max-speed yaw change ≥ 55% of 15 m/s), and the full Vitest suite is green (254/20 baseline) with `npm run build` clean. Driving in `npm run dev` at top speed, the car no longer sticks to the barrier: it turns in for corners, and if it does contact a wall it can separate once the track straightens — verified on Rossini 488 and Weissach GT3 with a full Indianapolis lap.

## Assumptions

- Assumed the user wants an arcade-tunable fix (clamp floors or constant retune) that preserves overall driving feel, not a full physics rewrite; the recommended clamp (`speedGripScale ≥ 0.7`, `highSpeedFactor ≥ 0.55`) is a starting point the developer may adjust while still satisfying CAP-1/CAP-2.
