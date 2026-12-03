---
baseline_commit: 9255c10e058718ba3f6b4a94f524a72de23f49a4
---

# Story 12.10: Fix Car Getting Stuck to the Track Barrier at High Speed

Status: superseded

## Disposition (2026-08-02)

**SUPERSEDED** by story 12-11 (physics model rework). The clamp-floor fix proposed here was implemented, playtested, and **rejected by the user** — it made the car feel worse ("on ice", backward slides after head-on collisions, wall-contact backward slides). Root cause: the diagnosis in Background is correct, but the fix targeted the wrong layer (shoring up `speedGripScale`/`highSpeedFactor` floors) while the actual defects are structural:

1. No longitudinal/ground rolling friction — the car barely decelerates when sliding forward, backward, or sideways.
2. Brake is a no-op for backward motion above 8.94 m/s (`applyBrake`, `CarController.ts:375-398`).
3. Grip is a tiny fixed impulse, not a velocity-tracking constraint — lateral velocity never follows heading.
4. AI wrong-way: throttle is applied along heading (never track-relative), `checkCrashRecovery` misses "moving backward fast", and `updateTargetT` uses a forward-biased search.

The clamp change and the ATDD scaffold (`CarController.test.ts` red-phase tests) were **reverted** to baseline `9255c10` (254/254 green). Story 12-11 carries forward the root-cause analysis and the AC1/AC2 grip-ratio/steering-ratio insights as scenario metrics. Story 12-12 adds the external physics harness (headless deterministic Rapier, scenario catalog, JSON results) to encode these as measurable regression tests.

Implementation record for the rejected attempt is retained below for reference.

## Story

As a **player**,
I want **my car to keep enough steering authority and lateral grip at top speed to turn in for corners and, if it does contact a barrier, to be able to drive away from it once the track straightens**,
so that **I can race at full throttle without being pinned against the wall through corners and down straights**.

## Background

User-reported bug (2026-08-02):

> "Once the car hits top speed it understeers into the barrier on the first turn and gets STUCK to the barrier. It stays pinned to the wall through the corner and even after the track straightens. Only by slowing to ~70mph can it pull away, but accelerating re-creates the sticking. Steering sensitivity set to 160% barely helps. Happens on both the Rossini 488 and the Weissach GT3."

Reproduced on Indianapolis (story 12-9 track) at top speed on the front straight → understeer into Turn 1 → car pressed against the barrier and unable to separate on the following straight.

### Verified root cause (code analysis, `src/physics/CarController.ts`)

Lateral recovery and steering authority both collapse with speed, so once the car is against a barrier at high speed it cannot generate enough force to separate:

1. **Lateral grip collapses at speed** — `CarController.ts:277`:
   ```
   const speedGripScale = 1 / (1 + speed * GRIP_SPEED_SCALE)   // GRIP_SPEED_SCALE = 0.015 (line 50)
   ```
   At max speed (235 km/h → 65.3 m/s): `1/(1+0.979) = 0.505` (half the low-speed grip). The grip impulse (`CarController.ts:279`) = `sign * gripCoeff * mass * GRIP_FORCE_FACTOR(0.0015) * speedGripScale * gripMultiplier * brakeGripReduction`. At ~70 mph (31.3 m/s): `1/(1+0.469) = 0.681` — **1.35× more grip than at top speed**, which matches the user's observation that the car can escape at ~70 mph.

2. **Steering authority collapses at speed** — `CarController.ts:300`:
   ```
   const highSpeedFactor = 1 / (1 + speed * HIGH_SPEED_STEER_FACTOR)   // HIGH_SPEED_STEER_FACTOR = 0.03 (line 51)
   ```
   At max speed: `1/(1+1.958) = 0.338` (a third of low-speed turn rate). At ~70 mph: `1/(1+0.939) = 0.516` — **1.5× more steering than at top speed**. The turn rate (`CarController.ts:301`) = `currentSteer * speedFactor * highSpeedFactor * steerSpeed * steerMultiplier` cannot rotate the nose off the wall.

3. **Throttle shoves the car along the wall** — `CarController.ts:344-357`: when the car is sliding against a barrier, slip angle is high, so `slipBlendFactor = min(slipAngle/15, 1) * 0.3` blends the throttle direction up to 30% toward the velocity direction, which is *along* the wall — pinning the car against it instead of pushing it away.

4. **Friction holds the contact** — the car collider has `setFriction(0.8)` (`CarFactory.ts:368`); the barrier collider uses Rapier's default friction (`TrackBuilder.ts:363`, no `setFriction` → 0.5). High combined friction keeps the car glued to the wall once lateral impulse is weak.

5. **Why steering sensitivity doesn't help** — `setSteerSensitivity` (`InputManager.ts:193-200`) maps 0-2 to the *input axis exponent* (`STEER_EXPONENT = 2.0 - sens*0.6`), i.e. it shapes the input curve, it is NOT a multiplier on `turnRate`. At full deflection both sensitivities yield steer=1.0, so 160% sensitivity cannot counteract a 0.338 `highSpeedFactor`.

### Key measured values (verified from source, not simulation)

| Speed | `speedGripScale` (L277) | `highSpeedFactor` (L300) |
|-------|--------------------------|---------------------------|
| 15 m/s (54 km/h) | 0.816 | 0.690 |
| 31.3 m/s (70 mph) | 0.681 | 0.516 |
| 65.3 m/s (235 km/h max) | 0.505 | 0.338 |

## Acceptance Criteria

### AC 1: High-speed lateral grip does not collapse

- [ ] A Vitest unit test in `src/physics/CarController.test.ts` (existing mock-body pattern) asserts that, for identical slip conditions, the lateral grip impulse applied at the car's max speed is **≥ 70%** of the lateral grip impulse applied at 15 m/s (measured on the right-vector component of the `applyImpulse` calls). Currently ≈ 62% (`0.505 / 0.816`).
- [ ] The grip impulse itself remains non-zero and well-defined at max speed (no NaN, no sign flip).

### AC 2: High-speed steering authority does not collapse

- [ ] A Vitest unit test in `src/physics/CarController.test.ts` asserts that the yaw change per update (from `body.setRotation`, same `extractYAngle` helper as the existing steering tests) under full steer at the car's max speed is **≥ 55%** of the yaw change at 15 m/s. Currently ≈ 49% (`0.338 / 0.690`).
- [ ] **Update the existing steering test** `CarController.test.ts` (currently "high speed: highSpeedFactor = 1/(1+speed*0.03) reduces turn at 30 m/s", asserting the exact inline value 0.526) so it asserts the new floor/behavior instead of re-deriving the old constant. Do not delete coverage — re-target it.

### AC 3: Barrier escape at top speed (manual smoke)

- [ ] In `npm run dev`, with the car at top speed against a barrier (recreate the reported pin), counter-steering away from the wall while throttling lets the car separate and continue; the "stuck through the straight" behavior is gone.
- [ ] Both Rossini 488 and Weissach GT3 verified (the two reported cars).
- [ ] A normal full lap on Indianapolis can be driven without becoming permanently pinned to the barrier.

### AC 4: No regression

- [ ] All existing `CarController.test.ts` tests pass (brake force, reverse, gearing, steering flip, grip peak/limit, turbo lag, RPM) — only the one formula-derived steering assertion may be re-targeted (see AC 2).
- [ ] `npm test` — full Vitest suite green (254 tests / 20 files baseline).
- [ ] `npm run build` (tsc + vite) passes clean.

## Tasks / Subtasks

- [x] Confirm red-phase tests (AC 1, AC 2)
  - [x] Add the grip-collapse test asserting max-speed grip impulse ≥ 70% of the 15 m/s impulse for identical slip conditions
  - [x] Add the steering-collapse test asserting max-speed yaw change ≥ 55% of the 15 m/s yaw change
  - [x] Re-target the existing "high speed steering" test that asserts the old 0.526 factor (it must not hard-code the removed constant)
  - [x] Run `npx vitest run src/physics/CarController.test.ts` — new tests FAIL on baseline (red phase confirmed)
- [x] Fix the physics tuning (AC 1, AC 2)
  - [x] In `src/physics/CarController.ts`, prevent the high-speed collapse of `speedGripScale` (L277) and/or `highSpeedFactor` (L300) — e.g. clamp floors (recommended: `speedGripScale ≥ 0.7`, `highSpeedFactor ≥ 0.55`) or reduce `GRIP_SPEED_SCALE` / `HIGH_SPEED_STEER_FACTOR` (L50/L51). Preserve low/mid-speed behavior.
  - [x] Optionally soften the wall-stick mechanism: reduce `slipBlendFactor` throttle-into-velocity blend when in barrier contact, and/or reduce car collider friction (`CarFactory.ts:368`) or barrier friction — only if the grip/steer floors alone are insufficient
  - [x] Iterate `npx vitest run src/physics/CarController.test.ts` until red → green
- [x] Verify gameplay (AC 3, AC 4)
  - [x] `npm test` — full suite green
  - [x] `npm run build` — clean
  - [ ] Manual smoke test in `npm run dev` — user confirms barrier escape + full Indianapolis lap

## Dev Notes

### Files to modify

- `src/physics/CarController.ts` — the bug site. Constants at lines 50-51 (`GRIP_SPEED_SCALE = 0.015`, `HIGH_SPEED_STEER_FACTOR = 0.03`); usage at L277 (`speedGripScale`), L279 (grip impulse), L300 (`highSpeedFactor`), L301 (turn rate), L344-357 (throttle slip-blend).
  - Recommended minimal fix: clamp floors so high-speed handling does not fall below ~70% grip / ~55% steering of low-speed. E.g. `const speedGripScale = Math.max(0.7, 1 / (1 + speed * GRIP_SPEED_SCALE))` and `const highSpeedFactor = Math.max(0.55, 1 / (1 + speed * HIGH_SPEED_STEER_FACTOR))`. The developer may instead tune the constants — either is acceptable as long as AC 1/AC 2 pass.
  - Do NOT change the overall arcade feel at low/mid speed (15-40 m/s must stay as-is) — the bug is exclusively the top-end collapse.
- `src/physics/CarController.test.ts` — add the two new regression tests + re-target the one formula-derived steering assertion (lines ~181-191). Keep the existing `makeMockBody` / `makeMockMesh` / `makeInput` helpers and the `vi.mock('@dimforge/rapier3d-compat')` pattern.

### READ-ONLY files (do not modify unless AC 3 requires it)

- `src/cars/CarFactory.ts` — car collider `cuboid(1, 0.5, 2)` with `setFriction(0.8)` at `:367-370`. Touching friction is OPTIONAL and only if grip/steer floors alone cannot achieve AC 3. If changed, re-run the full suite + smoke test.
- `src/track/TrackBuilder.ts` — barrier collider `cuboid(0.5, 0.5, length/2)` at `:363`, default friction. Same optional treatment.
- `src/input/InputManager.ts` — `setSteerSensitivity` (`:193-200`) is an input-curve exponent, NOT a turn-rate multiplier. Do not repurpose it as a force gain in this story (out of scope; documented so the developer understands why 160% sensitivity did not help).

### Key technical facts (verified)

1. `GRIP_FORCE_FACTOR = 0.0015` (`CarController.ts:49`); grip impulse = `sign * gripCoeff * mass * GRIP_FORCE_FACTOR * speedGripScale * gripMultiplier * brakeGripReduction` (`:279`). `gripCoeff` is derived in `calculateGripCoefficient` (`:253-265`) and is independent of the speed scale — a test measuring the impulse ratio isolates `speedGripScale`.
2. `turnRate = currentSteer * speedFactor * highSpeedFactor * steerSpeed * steerMultiplier` (`:301`), where `speedFactor = min(speed/3, 1)` (`:299`). At 15 m/s and above, `speedFactor` is 1, so the max-speed-to-15-m/s yaw ratio isolates `highSpeedFactor`.
3. Steering sets the body rotation directly (`setRotation`, `:306-309`) — there is no lateral slip limiting of the heading; the "stuck" state comes from the impulse balance (weak grip + throttle-along-wall + friction), not from the heading being locked.
4. The default car config used by the reported cars: `maxSpeed 235` (km/h), `peakGrip 1.9`, `maxSteerAngle 0.5`, `steerSpeed 2.5` (`CarController.ts:31-44`). Per-car overrides in `src/cars/CarConfigs.ts`: Rossini `engineForce 800 / maxSteerAngle 0.45 / peakGrip 1.9`, Weissach `engineForce 850 / maxSteerAngle 0.42 / peakGrip 2.4`.
5. Physics runs at 120 Hz fixed step (two per frame); the test uses `dt = 1/60` per update, consistent with existing tests.

### Test approach (matches existing conventions)

- Use the existing mock body (`makeMockBody`, `CarController.test.ts:34-50`) — `applyImpulse` and `setRotation` are `vi.fn()`s you can inspect.
- Grip test: set velocity with a lateral component at 15 m/s vs at max speed (same slip), call `update(dt, makeInput())`, extract the lateral impulse magnitude from `body.applyImpulse.mock.calls` (right-vector component), assert the ratio ≥ 0.7.
- Steering test: set velocity (0,0,v), call `update(dt, makeInput({ steer: 1.0 }))`, extract yaw from `body.setRotation` via `extractYAngle`, repeat at both speeds, assert the ratio ≥ 0.55. Mind the `currentSteer` ramp (`:290-291`) — it converges over a few updates; either run enough updates or assert on the converged value.
- Do NOT change the other CarController tests (brake/reverse/gearing/grip/turbo/RPM) — only the one formula-derived high-speed steering assertion may be re-targeted.

### Verification expectations

- Red phase: the two new tests fail on baseline `9255c10` (measured ratios ≈ 0.62 grip, ≈ 0.49 steering).
- Green phase: both tests pass with the clamp/constant fix; full suite 254/254; `npm run build` clean.
- Manual: top-speed barrier pin on Indianapolis no longer traps the car; full lap completes.

## Project Structure Notes

- Story lives at `_bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md`
- Physics controller: `src/physics/CarController.ts` (co-located test `CarController.test.ts`)
- Car collider tuning: `src/cars/CarFactory.ts`; barrier collider: `src/track/TrackBuilder.ts`
- Per-car configs: `src/cars/CarConfigs.ts`
- Epic 12 (performance tuning / code quality) is the active bug-fix epic; this story follows 12-7 (adversarial fixes), 12-8 (wall-hit harness), 12-9 (Indianapolis barrier geometry)

## References

- [Source] `src/physics/CarController.ts:50-51,277-285,298-309,344-357` — the speed-collapse constants and their use
- [Source] `src/physics/CarController.test.ts:181-191` — existing high-speed steering test that asserts the old 0.526 factor (must be re-targeted)
- [Source] `src/cars/CarFactory.ts:367-370` — car collider friction 0.8 (optional tuning)
- [Source] `src/track/TrackBuilder.ts:363` — barrier collider (default friction)
- [Source] `src/input/InputManager.ts:193-200` — steering sensitivity is an input exponent, not a turn-rate gain
- [Source] `src/cars/CarConfigs.ts:85-124` — Rossini / Weissach physics overrides

### ATDD Artifacts

- Checklist: `_bmad-output/test-artifacts/atdd-checklist-12-10-fix-car-stuck-to-barrier-at-high-speed.md`
- Red-phase scaffold: two new regression tests in `src/physics/CarController.test.ts` (grip ratio ≥ 0.7, steering ratio ≥ 0.55 at max speed vs 15 m/s) — fail on baseline, go green with the fix

## Dev Agent Record

### Agent Model Used

- opencode (big-pickle) via BMAD bmad-dev-story workflow

### Debug Log References

- Red phase (2026-08-02): `npx vitest run src/physics/CarController.test.ts` on baseline `9255c10` — 2 failed / 17 passed. AC1 measured grip ratio 0.617 < 0.70 (test L319); AC2 measured steering ratio 0.490 < 0.55 (test L335). Matched predicted ≈0.62 / ≈0.49.
- Green phase (2026-08-02): after clamping floors, 19/19 passed. Full suite 256/256 (254 baseline + 2 new), `npm run build` clean.

### Completion Notes List

- Applied minimal clamp fix in `src/physics/CarController.ts`: `speedGripScale = Math.max(0.7, 1/(1+speed*0.015))` (L277) and `highSpeedFactor = Math.max(0.55, 1/(1+speed*0.03))` (L300). Both floors only affect the top end — at 15 m/s both formulas sit above the floors (0.816 / 0.690) so low/mid-speed behavior is unchanged. At max speed (65.3 m/s) grip scale now 0.7 (was 0.505) and steering factor 0.55 (was 0.338) — both AC 1 (≥0.70) and AC 2 (≥0.55) satisfied.
- No friction/slip-blend changes required (optional path in the story was not needed — floors alone satisfy AC 1/AC 2, so `CarFactory.ts` and `TrackBuilder.ts` were left untouched).
- Full suite 256/256 green (2 new tests + 254 baseline, incl. re-targeted steering test); `npm run build` clean.
- AC 3 (manual smoke on Indianapolis, Rossini 488 + Weissach GT3) remains for the user to confirm — the physics math that prevented barrier separation is now corrected.

### File List

- `src/physics/CarController.ts` — modified: clamped `speedGripScale` floor to 0.7 (L277) and `highSpeedFactor` floor to 0.55 (L300)
- `src/physics/CarController.test.ts` — modified: re-targeted the old 0.526-factor steering test to assert ≥55% of the 15 m/s yaw at 30 m/s; added `high-speed handling (12-10)` describe block with AC1 grip-ratio and AC2 yaw-ratio tests
- `_bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md` — status → review, tasks completed, record/notes/file list updated
- `_bmad-output/test-artifacts/atdd-checklist-12-10-fix-car-stuck-to-barrier-at-high-speed.md` — red-phase confirmed
- `_bmad-output/implementation-artifacts/sprint-status.yaml` — 12-10 → in-progress (then review)

### Change Log

- 2026-08-02: Clamped high-speed grip/steering floors in `CarController.ts` to fix car sticking to barrier at top speed (AC 1/AC 2/AC 4 green; AC 3 manual smoke pending user confirmation)
