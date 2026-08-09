# Implementation Map

Companion to SPEC-12-11. Verified code locations, defect mechanics, and test recipes for the physics rework. All line references verified on baseline commit `9255c10`.

## Code map

| Concern | File | Lines |
|---|---|---|
| Car update path (forces, steering, ground) | `src/physics/CarController.ts` | `update()` `:180-218` |
| Constants block (`GRIP_SPEED_SCALE`, `HIGH_SPEED_STEER_FACTOR`, `REVERSE_MAX`, engine params) | `src/physics/CarController.ts` | `:46-60` |
| Lateral grip kick (`applyGripForce`) | `src/physics/CarController.ts` | `:267-285` |
| Heading steering (`updateSteering`, direct `setRotation`) | `src/physics/CarController.ts` | `:287-310` |
| Throttle impulse along `_forward` | `src/physics/CarController.ts` | `:332-363` |
| Brake (`applyBrake`, forward branch + `REVERSE_MAX` reverse branch) | `src/physics/CarController.ts` | `:365-399` |
| Engine brake (`applyEngineBrake`, `ENGINE_BRAKE_COEFF = 0.08`, capped `3.0·mass·dt`) | `src/physics/CarController.ts` | `:401-417` |
| Drag (`applyDrag`, `dragCoeff·speed·0.01`) | `src/physics/CarController.ts` | `:419-434` |
| Downforce (`applyDownforce`, vertical) | `src/physics/CarController.ts` | `:436-440` |
| Ground snap (`enforceGround`, XZ-only) | `src/physics/CarController.ts` | `:442-462` |
| `getSpeed()` returns km/h (`× 3.6`) | `src/physics/CarController.ts` | `:551-556` |
| AI difficulty profiles (`speedMultiplier`, `aggressiveness`, `recoveryTimeout`, `steerSmoothing`) | `src/ai/AIController.ts` | `:20-61` |
| AI racing update (`updateRacing`) | `src/ai/AIController.ts` | `:155-185` |
| AI recovery (`updateRecovering`) | `src/ai/AIController.ts` | `:187-222` |
| AI crash detection (`checkCrashRecovery`) | `src/ai/AIController.ts` | `:329-344` |
| AI target search (`updateTargetT`, forward-biased window) | `src/ai/AIController.ts` | `:393-422` |
| Car body damping / contact friction | `src/cars/CarFactory.ts` | `setLinearDamping(0.03)` `:362`, `setFriction(0.8)` `:368` |
| Start grid positions / rotation (spawn heading correct) | `src/track/Track.ts` | `:93-110` |
| Browser real-physics construction pattern (Phase 8) to mirror in tests | `src/test-harness.ts` | `:410-519` |
| Shipped physics world (DW-7: `step(_dt)` ignores dt; no `world.timestep` set) | `src/physics/PhysicsWorld.ts` | `:36-40` |

## Defect mechanics (verified)

- **Defect 1 — no longitudinal friction.** Only three opposing forces exist, all negligible vs. momentum at speed: `applyDrag` `≈0.9` impulse at 60 m/s (`dv ≈ 0.0006 m/s` per tick), engine brake `≤ 0.8` impulse (`dv ≈ 0.0005` per tick), and Rapier `setLinearDamping(0.03)` (3%/s). Momentum at 60 m/s ≈ 90,000 (1500 kg). Rolling resistance exists only at wall contact (`setFriction(0.8)`), not on the driving surface.
- **Defect 2 — brake no-op for backward motion > 8.94 m/s.** `applyBrake` `:365-399`: `forwardSpeed > 1.0` → brake opposes velocity (good); else reverse branch fires only when `speed < REVERSE_MAX (8.94)` and `throttleLevel < 0.1`, pushing along `-forward`. A backward slide at > 8.94 m/s (`forwardSpeed < 0`) gets zero brake force.
- **Defect 3 — grip is a fixed kick.** `applyGripForce` changes lateral velocity by `gripCoeff·0.0015 ≈ 0.0028 m/s` per tick (~0.34 m/s/s) at peak grip — negligible against collision impulse — while `updateSteering` sets heading directly via `setRotation` with no coupling to velocity. Nothing pulls the velocity vector toward the heading ("ice mode").
- **Defect 4 — AI wrong-way acquired.** `applyThrottle` always applies impulse along `_forward` (never track-relative); `checkCrashRecovery` `:329-344` only checks lateral velocity (> 4), low-speed+off-track, and speed-ratio — never "moving backward fast"; `updateTargetT` uses a forward-biased closest-search window (`targetT + i/50`, i in 0..49), steering toward a target ahead of a reversed position while throttling backward.

## Design constraints from the story

- Fix must be **structural**, not a constant tweak. Two acceptable strategies: (1) preferred — velocity-tracking grip + longitudinal friction + fixed backward-brake branch; (2) alternative — low-speed tire model with velocity-constraint grip (arcade "sticky grip") alongside the existing slip-based kick. Either way do NOT re-introduce the 12-10 clamp floors (`GRIP_SPEED_SCALE`/`HIGH_SPEED_STEER_FACTOR` floors) as the sole fix.
- Leave `GRIP_SPEED_SCALE`/`HIGH_SPEED_STEER_FACTOR` and their usages (`:277`, `:300`) as-is unless the rework genuinely replaces them.
- Ground friction acts in XZ plane only (`enforceGround` snaps Y to `roadHeight + 0.5`, zeroes Y velocity every tick).
- `applyEngineBrake` and `applyDrag` stay as-is; new ground friction is additive, not a replacement.
- AI difficulty tuning is not changed in this story.

## Verified numeric facts

- `REVERSE_MAX = 8.94 m/s`; reverse speed capped at 35% of `maxSpeed`.
- `ENGINE_BRAKE_COEFF = 0.08`, capped at `3.0·mass·dt` — too small to be primary friction; keep it, add a separate ground-friction force.
- `maxSpeedMS = config.maxSpeed / 3.6`; default `maxSpeed 235` = 65.3 m/s.
- `getSpeed()` returns km/h — unit tests assert on raw body velocity (e.g. `body.linvel().z`) or `getSpeed()/3.6` to stay in m/s.
- Physics runs at 120 Hz fixed step in game; unit tests use `dt = 1/60` per update call (existing convention).

## Test recipes (5 new regression tests)

1. **Coast-down** (`CarController.test.ts`): `body._setVelocity(0, 0, 60)`; loop `car.update(1/60, makeInput())` 120 times (2 s); assert velocity magnitude decreased ≥ 8 m/s (60 → ≤ 52).
2. **Backward-slide-stop** (`CarController.test.ts`): `body._setVelocity(0, 0, -15)`; loop `car.update(1/60, makeInput({ brake: 1 }))` 180 times (3 s); assert forward speed ≥ -1.
3. **Backward-brake-impulse** (`CarController.test.ts`): `applyBrake` applies a braking impulse opposing velocity when `forwardSpeed < -1` at any speed magnitude — `REVERSE_MAX` must not gate braking for backward motion.
4. **Grip-tracks-velocity** (`CarController.test.ts`): `body._setVelocity(3, 0, 30)` (slip ≈ 5.7°); loop 30 updates (0.5 s); assert lateral velocity reduced ≥ 25% (3 → ≤ 2.25).
5. **AI wrong-way** (`AIController.test.ts`, NEW file): real `Track(TRACKS[0])` + real car via `PhysicsWorld`/`CarFactory` (mirror `test-harness.ts:410-519`) or minimal fake spline (needs `getPoint`/`getTangent`/`getClosestT`); position car backward (`setLookAt(startRot + π)`) with backward velocity; loop `ai.update(1/60)` + `pw.step(1/60)` 240 times (4 s); assert `dot(forward, tangent) > 0.3`.

Expected: 5 tests FAIL on baseline `9255c10`, PASS with the rework; full suite 259/259 (254 baseline + 5 new); `npm run build` clean.

## Wrong-way recovery design (CAP-4)

- Add wrong-way detection to `AIController` (e.g. in `updateRacing`: if `dot(forward, trackTangent) < -0.3`, enter `RECOVERING` or a dedicated wrong-way state that brakes + re-aligns).
- `updateRecovering` already steers toward the ahead target — correct once facing forward; must support "turn around" recovery.
- Make `updateTargetT` find the closest point reliably after backward slides (bidirectional search or `spline.getClosestT`).
- The wrong-way fix lives in `AIController` (or a track-relative throttle flag) — never by changing `applyThrottle`'s global impulse direction.

## Harness gate (from the adopted 12-12 catalog)

Run via `npm run harness` against the committed `baseline.json`. After this story: `head-on-collision`, `wrong-way-ai`, `full-ai-lap` go green; `coast-down`, `barrier-pin-escape`, `corner-hold` stay green; then re-derive with `npm run harness -- --baseline`. Exact spawn/metric/threshold details live in `spec-12-12-physics-scenario-harness/scenario-catalog.md`.
