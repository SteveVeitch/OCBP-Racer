---
baseline_commit: a3af44a
---

# Story 12.11: Physics Model Rework — Ground Friction, Backward Braking, Velocity-Tracking Grip, AI Wrong-Way Recovery

Status: ready-for-dev

## Story

As a **player**,
I want **the car to have real ground friction (no ice), brakes that actually stop a backward slide, grip that keeps the velocity vector following the heading, and AI opponents that never drive the wrong way**,
so that **racing feels grounded and collisions resolve predictably instead of sliding around with almost no deceleration**.

## Background

Supersedes the rejected clamp-floor fix from story **12-10** (dispositioned 2026-08-02; clamp change reverted to baseline `9255c10`). Story 12-10's *root-cause diagnosis* is correct and is carried forward here; its *fix approach* (raising `speedGripScale`/`highSpeedFactor` floors) was wrong because it shored up the wrong layer — it made the nose turn more at top speed while lateral velocity still did not follow, making the car feel *worse* ("on ice").

User-reported symptoms (2026-08-02, after the 12-10 experiment):

> "Car now feels like it's on ice. If an AI car hits mine head-on, my car slides backwards at almost similar speed. If I drive into a wall, I bounce, but the car seems to slide backwards — where is the ground friction? Why is the AI car going the wrong way in the first place?"

### Verified root causes (code analysis, all confirmed against baseline `9255c10`)

#### Defect 1 — No longitudinal (ground) friction: the "ice" feeling

`CarController.ts` applies only three opposing forces per physics tick, and all are negligible vs. car momentum at speed:

| Force | Location | Magnitude at 60 m/s | Effect |
|---|---|---|---|
| Drag | `applyDrag()` `:419-434` | `dragCoeff·speed·0.01 = 0.9` impulse | `dv = 0.0006 m/s` per tick |
| Engine brake | `applyEngineBrake()` `:401-417` | `≤ 3.0·mass·dt = 0.8` impulse | `dv = 0.0005 m/s` per tick |
| Rapier linear damping | `CarFactory.ts:362` | `setLinearDamping(0.03)` | 3%/sec velocity decay |

Momentum of the car at 60 m/s is ~90,000 (1500 kg × 60 m/s). Net effect: forward, backward, and **sideways** slides all decay over many seconds. There is no rolling-resistance term on the ground plane at all. This is the direct answer to "where is the ground friction?" — it exists only at wall contact (`setFriction(0.8)`, `CarFactory.ts:368`), not on the driving surface.

#### Defect 2 — Brake is a no-op for backward motion above 8.94 m/s

`applyBrake()` `CarController.ts:375-398`:
- If `forwardSpeed > 1.0` → brake impulse opposes velocity. **Good.**
- Else → reverse branch: only fires when `speed < REVERSE_MAX (8.94)` and `throttleLevel < 0.1`, and pushes along `-forward`.

Consequence: a car sliding **backward** at > 8.94 m/s (`forwardSpeed < 0`, so the `> 1.0` branch is skipped) gets **zero** brake force — and the engine brake (`applyEngineBrake`, only when input `<= 0 && throttleLevel < 0.01`) is ~0.8 impulse vs. momentum 30,000+. This is why a head-on collision sends the car sliding backward at nearly the impact speed.

#### Defect 3 — Grip is a fixed kick, not a velocity constraint

`applyGripForce()` `CarController.ts:267-285`: lateral impulse per tick = `sign · gripCoeff · mass · 0.0015 · speedGripScale · gripMultiplier · brakeGripReduction`. At peak grip that changes lateral velocity by only `gripCoeff · 0.0015 ≈ 0.0028 m/s` per tick (~0.34 m/s/s) — negligible against collision impulse. Meanwhile `updateSteering()` `:287-310` sets the heading directly via `setRotation` with no coupling to velocity. So the nose can rotate freely while the velocity vector stays where it is — the classic "ice mode." Nothing pulls the velocity vector toward the heading.

#### Defect 4 — AI drives the wrong way after contact

Spawn heading is correct (`Track.getStartRotation()` returns tangent at t=0; all cars face it — `Track.ts:107-110`). The wrong-way state is **acquired**:
- `applyThrottle()` `CarController.ts:332-363` always applies the throttle impulse along the car's `_forward` heading — never track-relative. A backward-facing AI accelerates backward.
- `AIController.checkCrashRecovery()` `:329-344` never detects "moving backward fast" — it only checks lateral velocity (`> 4`), low-speed+off-track, and speed-ratio. An AI recoiling backward at 10 m/s stays in `RACING`.
- `AIController.updateTargetT()` `:393-422` uses a forward-biased closest-search window (`targetT + i/50`, i in 0..49); after a backward slide it steers toward a target ahead of its reversed position while throttling backward.

### Design decision (from the 12-10 post-mortem)

The fix must be **structural**, not a constant tweak. Two acceptable implementation strategies, both satisfying the ACs below:

1. **Preferred — velocity-tracking grip + longitudinal friction**: add a rolling-resistance/ground-friction force proportional to speed (and strong when reversing), fix the backward-brake branch to oppose velocity at any backward speed, and strengthen lateral grip so it pulls lateral velocity toward zero with a meaningful rate at speed. This keeps the existing heading-driven steering model but grounds it.
2. **Alternative — low-speed tire model with velocity-constraint grip**: clamp a lateral correction that projects the velocity vector toward the heading each tick (arcade "sticky grip") in addition to the existing slip-based kick.

Either way: **do NOT** re-introduce the 12-10 clamp floors as the sole fix; the two new regression tests below must pass with the structural change, and the "on ice" feel must be measurably gone (see AC 1's friction thresholds).

## Acceptance Criteria

### AC 1: Longitudinal friction is real (no more ice)

- [ ] A Vitest unit test in `src/physics/CarController.test.ts` asserts that, starting from 60 m/s with no throttle/brake input, the car decelerates by **≥ 8 m/s over 2 seconds** of updates (i.e. net ground resistance `≥ 4 m/s/s` at speed, well above the old ~0.03 m/s/s). Currently it decelerates by < 1 m/s → test is red on baseline.
- [ ] A Vitest unit test asserts that a car set moving backward at 15 m/s with **brake held** comes to a stop and does not continue sliding backward: after 3 seconds of updates, `forwardSpeed ≥ -1 m/s` (backward slide stopped). Currently red on baseline (brake no-op above 8.94 m/s).

### AC 2: Brake stops a backward slide

- [ ] A Vitest unit test asserts `applyBrake` applies a braking impulse opposing velocity when `forwardSpeed < -1` (backward motion), at any speed magnitude — the old `REVERSE_MAX` gate must not block braking for backward motion.
- [ ] The reverse-drive behavior (throttle while stationary → reverse) still works and is capped at 35% of `maxSpeed` (existing behavior preserved, existing reverse tests still pass).

### AC 3: Grip tracks velocity at speed

- [ ] A Vitest unit test asserts that at 30 m/s with a small lateral velocity component (slip), the lateral velocity magnitude is reduced by **≥ 25% within 0.5 s** of updates (velocity-tracking grip). Currently red on baseline (~0.34 m/s/s vs. a typical 5 m/s lateral slip).
- [ ] The existing grip tests (peak at `slipAnglePeak`, zero beyond `slipAngleLimit`) still pass; `calculateGripCoefficient` must be preserved.

### AC 4: AI never drives the wrong way

- [ ] A Vitest unit test asserts that an AI car positioned facing **backward** on the track (heading 180° from the tangent at its position) with backward velocity reaches a forward-aligned heading (dot(forward, tangent) > 0.3) within 4 seconds of AI updates — either via a new wrong-way check in `AIController` or via `RECOVERING`. Currently red on baseline (AI keeps throttling backward).
- [ ] The existing AI tests (aggressiveness affects driving, lap counter requires halfway, recovery teleport resets to spline) all still pass.
- [ ] Full-lap AI test (harness from story 12-12, or `test-harness.ts` Phase 8 pattern) completes without sustained wrong-way driving.

### AC 5: No regression

- [ ] `npm test` — full Vitest suite green (254 tests / 20 files baseline).
- [ ] `npm run build` (tsc + vite) passes clean.
- [ ] All existing `CarController.test.ts` tests pass unmodified unless a test's formula is the direct target of the rework (then re-target exactly like 12-10 AC 2 did — never delete coverage).

## Tasks / Subtasks

- [ ] Add red-phase regression tests (AC 1, AC 2, AC 3, AC 4)
  - [ ] `CarController.test.ts`: coast-down test (60 m/s, no input, decel ≥ 8 m/s in 2 s)
  - [ ] `CarController.test.ts`: backward-slide-stop test (15 m/s backward, brake held → stopped in 3 s)
  - [ ] `CarController.test.ts`: backward-brake-impulse test (opposes velocity when forwardSpeed < -1, no REVERSE_MAX gate)
  - [ ] `CarController.test.ts`: grip-tracks-velocity test (lateral velocity reduced ≥ 25% in 0.5 s at 30 m/s)
  - [ ] `AIController.test.ts`: wrong-way recovery test (backward-facing AI → forward-aligned within 4 s)
  - [ ] Run `npx vitest run src/physics/CarController.test.ts src/ai/AIController.test.ts` → new tests FAIL on baseline (red phase confirmed)
- [ ] Implement longitudinal friction + backward braking (AC 1, AC 2)
  - [ ] Add a ground friction / rolling-resistance force in `CarController.ts` (e.g. a `applyGroundFriction()` called in `update()`) — proportional to speed, strong enough that the coast-down test passes, capped so it doesn't kill top-speed feel
  - [ ] Fix `applyBrake()` backward branch: when `forwardSpeed < -1`, apply a braking impulse opposing velocity regardless of `REVERSE_MAX`; keep reverse-drive only for the stationary case
  - [ ] Iterate `npx vitest run src/physics/CarController.test.ts` until the friction/brake tests go green
- [ ] Implement velocity-tracking grip (AC 3)
  - [ ] Strengthen lateral grip so the velocity vector follows the heading (velocity-projection clamp and/or stronger grip rate at speed); preserve `calculateGripCoefficient` and the slip-peak/limit curve
  - [ ] Iterate `npx vitest run src/physics/CarController.test.ts` until grip tests are green
- [ ] Fix AI wrong-way handling (AC 4)
  - [ ] Add a wrong-way check to `AIController` (e.g. in `updateRacing()`: if `dot(forward, trackTangent) < -0.3`, enter `RECOVERING` or a dedicated wrong-way state that brakes + re-aligns)
  - [ ] Ensure `updateTargetT` finds the closest point reliably after backward slides (consider bidirectional search or use `spline.getClosestT`)
  - [ ] Iterate `npx vitest run src/ai/AIController.test.ts` until the wrong-way test is green
- [ ] Verify gameplay (AC 5)
  - [ ] `npm test` — full suite green
  - [ ] `npm run build` — clean
  - [ ] Manual smoke: `npm run dev` — car decelerates on throttle-off, brake stops a backward slide, AI never goes wrong way across multiple laps

## Dev Notes

### Files to modify

- `src/physics/CarController.ts` — the core. Key locations:
  - `update()` `:180-218` — add `applyGroundFriction()` call (order matters: after `applyThrottle`/`applyBrake`, before `applyDrag` or after `applyGripForce`; verify no double-damping)
  - `applyBrake()` `:365-399` — fix backward branch
  - `applyGripForce()` `:267-285` — strengthen lateral grip / add velocity projection
  - Constants block `:46-60` — add `GROUND_FRICTION` / `ROLLING_RESISTANCE` constants; **leave** `GRIP_SPEED_SCALE`/`HIGH_SPEED_STEER_FACTOR` and their usages at `:277`/`:300` as-is unless the rework genuinely replaces them (do not silently re-introduce the 12-10 clamp)
- `src/ai/AIController.ts` — wrong-way handling:
  - `updateRacing()` `:155-185` — add wrong-way detection entering a recovery path
  - `updateTargetT()` `:393-422` — closest-point robustness
  - `updateRecovering()` `:187-222` — must support "turn around" recovery (currently steers toward the ahead target which is correct once facing forward)
- `src/physics/CarController.test.ts` — add the 4 red-phase physics tests; keep existing tests + mock helpers (`makeMockBody`, `makeMockMesh`, `makeInput`, `extractYAngle`)
- `src/ai/AIController.test.ts` — NEW file (no test exists today) — add the wrong-way recovery test; follow the `CarController.test.ts` mock pattern but with the real `SplinePath`/`Track` (or a minimal fake spline) since `AIController` needs `getPoint`/`getTangent`/`getClosestT`

### Key technical facts (verified on baseline)

1. `applyThrottle` `:332-363` applies impulse along `_forward` (blended toward velocity by slip) — used by AI too; wrong-way fix must be in `AIController` or via a track-relative throttle flag, not by changing throttle direction globally.
2. `applyEngineBrake` `:401-417` uses `ENGINE_BRAKE_COEFF = 0.08` and caps at `3.0·mass·dt` — too small to be the primary friction; keep it, add a separate ground-friction force.
3. `applyDrag` `:419-434` is `dragCoeff·speed·0.01` — keep; the new friction should be additive, not replace drag.
4. `applyDownforce` `:436-440` adds vertical impulse — unaffected.
5. Physics runs at 120 Hz fixed step (two per render frame at 60 FPS); unit tests use `dt = 1/60` per update call.
6. `maxSpeedMS` is derived from `config.maxSpeed` (km/h → m/s via `/3.6`); default `maxSpeed 235` = 65.3 m/s.
7. AI difficulty profiles in `AIController.ts:20-61` (`speedMultiplier`, `aggressiveness`, etc.) — do not change difficulty tuning in this story.
8. The ground is enforced every tick (`enforceGround()` `:442-462` snaps Y to `roadHeight + 0.5`, zeroes Y velocity) — ground friction must act in the XZ plane only.

### Test approach (matches existing conventions)

- Use the existing mock body (`makeMockBody`, `CarController.test.ts:34-50`) — `applyImpulse`/`setRotation`/`setLinvel` are `vi.fn()`s you can inspect; `_setVelocity` mutates the mocked velocity.
- **Coast-down test**: `body._setVelocity(0, 0, 60)` (60 m/s); loop `car.update(1/60, makeInput())` 120 times (2 s); assert velocity magnitude decreased by ≥ 8 m/s (from 60 to ≤ 52). **`getSpeed()` returns km/h** (`CarController.ts:551-556`, `× 3.6`) — assert on the raw body velocity (e.g. `body.linvel().z`) or on `getSpeed()/3.6` to stay in m/s.
- **Backward-slide-stop test**: `body._setVelocity(0, 0, -15)`; loop `car.update(1/60, makeInput({ brake: 1 }))` 180 times; assert forward speed ≥ -1.
- **Grip-tracks-velocity test**: `body._setVelocity(latSpeed, 0, 30)` with a small slip (e.g. latSpeed = 3, slip ≈ 5.7°); loop 30 updates (0.5 s); assert lateral velocity reduced by ≥ 25% (from 3 to ≤ 2.25).
- **Wrong-way AI test**: create a real `Track(TRACKS[0])` + real car via `PhysicsWorld`/`CarFactory` (the `test-harness.ts:410-519` pattern) or mock the spline; position the car backward (setLookAt(startRot + π)) with backward velocity; loop `ai.update(1/60)` + `pw.step(1/60)` 240 times (4 s); assert `dot(forward, tangent)` > 0.3.

### Verification expectations

- Red phase: 5 new tests fail on baseline `9255c10` (coast-down, backward-stop, backward-brake, grip-tracking, AI wrong-way).
- Green phase: all 5 pass with the structural rework; full suite 259/259 (254 baseline + 5 new); `npm run build` clean.
- Manual: car coasts down visibly, brake stops backward slide, AI completes laps without wrong-way driving.

## Project Structure Notes

- Story lives at `_bmad-output/implementation-artifacts/stories/12-11-physics-model-rework.md`
- Physics: `src/physics/CarController.ts` (co-located test `CarController.test.ts`)
- AI: `src/ai/AIController.ts` (no test file yet — create `AIController.test.ts`)
- Physics world / car factory: `src/physics/PhysicsWorld.ts` (verify exact path during dev), `src/cars/CarFactory.ts`
- Track/spline: `src/track/Track.ts` (`getStartRotation`, `getStartPosition`), `src/track/SplinePath.ts` (`getPoint`, `getTangent`, `getClosestT`)
- Rejected prior art: `_bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md` (root-cause analysis carried forward; clamp fix reverted)
- Epic 12 (performance tuning) is the active bug-fix epic

## References

- [Source] `src/physics/CarController.ts:46-60,180-218,267-285,332-363,365-399,401-434` — friction-less update path, weak grip, backward-brake no-op
- [Source] `src/ai/AIController.ts:155-185,329-344,393-422` — no wrong-way check, forward-biased target search
- [Source] `src/cars/CarFactory.ts:362-368` — `setLinearDamping(0.03)`, `setFriction(0.8)`
- [Source] `src/track/Track.ts:93-110` — start grid positions/rotation (spawn heading correct)
- [Source] `src/test-harness.ts:410-519` — existing AI + real-physics test pattern (Phase 8)
- [Source] `_bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md` — superseded; root-cause + disposition

### ATDD Artifacts

- Checklist: `_bmad-output/test-artifacts/atdd-checklist-12-11-physics-model-rework.md`
- Red-phase scaffold: five new regression tests (2 friction/coast, 1 backward-brake, 1 grip-tracking, 1 AI wrong-way) — fail on baseline, go green with the rework

## Dev Agent Record

### Agent Model Used

- opencode (big-pickle) via BMAD bmad-dev-story workflow

### Debug Log References

### Completion Notes List

### File List
