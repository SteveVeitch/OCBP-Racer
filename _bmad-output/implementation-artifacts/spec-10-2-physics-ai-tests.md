---
title: 'Physics & AI Unit Tests'
type: 'chore'
created: '2026-07-25'
status: 'in-progress'
baseline_revision: '3e1d494f6636f5d981d9d2ea1af5b29227c494b3'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
---

<intent-contract>

## Intent

**Problem:** CarController physics (brake, steering, grip, turbo, RPM) has zero unit tests despite containing all core math formulas. AI difficulty profiles have basic range tests but lack exact value validation. Wrong way detection, wall hit detection, and countdown timing are only validated by the in-browser test harness, not CI-friendly Vitest unit tests.

**Approach:** Write Vitest unit tests for 8 P1 scenarios across 4 files: CarController brake/steering/grip/turbo/RPM formulas (mock RigidBody), AI difficulty exact parameter values (expand existing), wrong-way dot-product formula (mock Vector3), and wall-hit/countdown threshold logic (pure condition assertions).

## Boundaries & Constraints

**Always:**
- Unit test files at `src/<module>/<ClassName>.test.ts`
- Import `{ describe, it, expect, beforeEach, vi } from 'vitest'`
- Describe block format: `'<ClassName> (10-2-UNIT-XX)'`
- beforeEach: always `vi.clearAllMocks()` + fresh instance
- Use `toBeCloseTo()` for floating-point assertions
- Use factory functions for test data (e.g. `makeCarConfig(overrides)`)
- Tests run in Node environment (vitest: `environment: 'node'`)

**Block If:**
- CarController cannot be tested without mocking RAPIER.RigidBody — if mock is insufficient, HALT

**Never:**
- Never test Three.js rendering or WebGL output
- Never test Rapier WASM physics directly — mock RigidBody interface
- Never modify production code to make it testable — test through public API

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Brake high speed | forwardSpeed=15 m/s, brake=1.0 | speedScale=1.0, full force | N/A |
| Brake low speed | forwardSpeed=2 m/s, brake=1.0 | speedScale=0.44, reduced force | N/A |
| Reverse threshold | forwardSpeed=0.5 m/s, brake=1.0 | Reverse at 40% engine force | N/A |
| Reverse speed cap | speed near max | Capped at 35% maxSpeed | N/A |
| Low speed steering | speed=1.5 m/s | speedFactor=0.5, halved | N/A |
| High speed steering | speed=30 m/s | factor=1/(1+30×0.03)=0.526 | N/A |
| Reverse steering flip | forwardSpeed=-5, input=1.0 | steerDir=-1.0 | N/A |
| Grip at peak slip | slipAngle=peakAngle | grip=peakGrip | N/A |
| Grip beyond limit | slipAngle>limit | grip=0 | N/A |
| Turbo lag Rossini | lag=0.15s, throttle 0.1s | boost=0.667 | N/A |
| Turbo NA car | lag=0, throttle on | boost=1.0 instant | N/A |
| Wrong way threshold | dot=-0.6 | wrongWay=true | N/A |
| Wrong way reverse | forwardSpeed<0 | wrongWay=false | N/A |
| Wrong way slow | speed<0.5 m/s | wrongWay=false | N/A |
| Wall hit detect | lastSpeed=30, speedDelta=25, cd=0 | hits++, cd=0.5 | N/A |
| Wall hit cooldown | cd=0.3 | No detection | N/A |
| Countdown step 0 | timer=0.5s | step=0, "3" | N/A |
| Countdown GO | timer=4.0s | step=4, "GO!" | N/A |

</intent-contract>

## Code Map

- `src/physics/CarController.ts` -- Car physics: brake, steering, grip, turbo, RPM (529 lines, ZERO unit tests)
- `src/physics/CarController.test.ts` -- NEW file to create
- `src/cars/CarConfigs.ts` -- Car config: mass, engineForce, maxSpeed, turboLagTime per car (165 lines)
- `src/ai/AIController.ts` -- AI state machine + difficulty profiles (479 lines)
- `src/ai/AIController.test.ts` -- Existing: basic profile range tests (96 lines, EXPAND)
- `src/track/Track.ts` -- Wrong way detection via dot product (lines 80-91)
- `src/core/Game.ts` -- Wall hit (lines 1061-1068), countdown (lines 1000-1024)
- `src/physics/NaNGuard.ts` -- NaN detection (70 lines)
- `src/physics/NaNGuard.test.ts` -- Existing tests (115 lines, reference for mock patterns)

## Tasks & Acceptance

**Execution:**
- [ ] `src/physics/CarController.test.ts` -- NEW: Mock RigidBody (track applyImpulse/setTranslation/setLinvel calls), mock Three.js Group as plain object. Test: brake force curve (high speed speedScale=1.0, low speed speedScale=0.3+0.7×min(1,speed/10), reverse at 40% engine force, reverse cap 35% maxSpeed), steering (low speed factor min(speed/3,1), high speed factor 1/(1+speed×0.03), direction flip when forwardSpeed<0), grip piecewise (rises to peakGrip at slipAnglePeak, drops to 0 at slipAngleLimit), turbo lag (boostLevel += dt/turboLagTime, effectiveForce = engineForce×(0.6+0.4×boost), NA cars instant), RPM (800 + min(1,speedRatio)×6700)
- [ ] `src/ai/AIController.test.ts` -- EXPAND: Add exact value tests per difficulty: Easy (speed=0.55, aggro=0.15, recovery=8.0, smooth=0.15), Normal (0.75, 0.4, 5.0, 0.08), Hard (0.92, 0.7, 3.0, 0.04), Expert (1.0, 0.9, 2.0, 0.02). Test profile selection returns correct profile for each AIDifficulty string.
- [ ] `src/track/WrongWay.test.ts` -- NEW: Mock THREE.Vector3 as `{x,y,z,clone:()=>({normalize:()=>velDir,dot:(o)=>x*o.x+y*o.y+z*o.z})}`. Test: dot < -0.5 = wrongWay, dot >= -0.5 = not wrongWay, forwardSpeed < 0 exempts, speed < 0.5 exempts.
- [ ] `src/core/RaceDetectionLogic.test.ts` -- NEW: Test wall-hit condition as pure logic: `lastSpeed > 5 && speedDelta > 20 && cooldown <= 0` triggers detection, cooldown decay `Math.max(0, cd - 1/60)`, cooldown blocks re-detection. Test countdown formula: `step = floor(timer / 1.0)`, step 0="3", step 1="2", step 2="1", step 4="GO!", transition at timer >= 5.0.
- [ ] Run `npm test` to verify all unit tests pass

**Acceptance Criteria:**
- Given CarController applies brake at 54 km/h, when brake=1.0, then speedScale=1.0 (full force)
- Given CarController applies brake at 2 m/s, when brake=1.0, then speedScale=0.44 (reduced)
- Given forwardSpeed ≤ 1.0 m/s, when brake applied, then reverse force = engineForce × 0.4
- Given speed > reverseCap (35% maxSpeed), when reversing, then speed is clamped
- Given speed < 3 m/s, when steering, then turn rate reduced proportionally
- Given speed = 30 m/s, when steering, then highSpeedFactor = 1/(1+30×0.03) ≈ 0.526
- Given forwardSpeed < 0, when steering, then direction flipped
- Given slipAngle = slipAnglePeak, when grip calculated, then coeff = peakGrip
- Given slipAngle > slipAngleLimit, when grip calculated, then coeff = 0
- Given Rossini turboLagTime=0.15s, throttle 0.1s, then boostLevel ≈ 0.667
- Given Weissach turboLagTime=0, throttle on, then boostLevel = 1.0
- Given RPM at speedRatio=1.0, then RPM = 7500
- Given dot(velocity, tangent) = -0.6, then wrongWay = true
- Given forwardSpeed < 0, then wrongWay = false regardless of dot
- Given speed < 0.5 m/s, then wrongWay = false
- Given lastSpeed=30, speedDelta=25, cooldown=0, then wallHits++
- Given cooldown=0.3, then no detection even if speedDelta > 20
- Given countdown timer=0.5s, then step=0 (display "3")
- Given countdown timer=4.0s, then step=4 (display "GO!")
- Given AI difficulty='easy', then speedMultiplier=0.55, aggressiveness=0.15, recoveryTimeout=8.0
- Given AI difficulty='expert', then speedMultiplier=1.0, aggressiveness=0.9, recoveryTimeout=2.0

## Spec Change Log

## Review Triage Log

## Design Notes

CarController.ts (529 lines) has zero unit tests. The `update(dt, input)` method is public. To test in node: mock RAPIER.RigidBody as an object with vi.fn() stubs for `applyImpulse`, `setTranslation`, `setLinvel`, `setAngvel`, `linvel`, `angvel`, `translation`. Mock Three.js Group as `{ position: {x,y,z,set}, rotation: {x,y,z,set}, quaternion: {x,y,z,w,setFromEuler}, children: [] }`. The `input` parameter is `{ throttle: number, brake: number, steer: number }`.

Wall hit and countdown logic are inline in Game.ts (1471 lines). Rather than mocking the entire Game, test the pure formula/condition logic as standalone assertions in `RaceDetectionLogic.test.ts`. This verifies the math without Game.ts dependencies.

Wrong way detection in Track.ts uses `THREE.Vector3.dot()`. Mock Vector3 as a plain object with a `dot` method that computes `x*o.x + y*o.y + z*o.z`.

## Verification

**Commands:**
- `npm test` -- expected: all unit tests pass, 0 failures
- `npm run test -- --reporter=verbose` -- expected: see all 10-2-UNIT-XX test names pass

**Manual checks (if no CLI):**
- Open browser to `http://localhost:3000?test` — verify in-browser harness phases still pass
