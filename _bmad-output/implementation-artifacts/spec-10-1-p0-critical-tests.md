---
title: 'P0 Critical Unit Tests'
type: 'chore'
created: '2026-07-25'
status: 'ready-for-dev'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
---

<intent-contract>

## Intent

**Problem:** Core game correctness (physics accumulator, state machine, NaN guards, checkpoints, scoring) lacks automated unit test coverage. High-priority risks R1 (physics instability), R2 (state corruption), R7 (NaN explosions) are only validated by in-browser test harness, not CI-friendly unit tests.

**Approach:** Write Vitest unit tests for 7 P0 critical path scenarios: fixed timestep physics, state machine transitions, NaN position reset, sequential checkpoint validation, scoring logic, E2E race flow, and frame time capping. Tests mock Rapier.js RigidBody and Three.js dependencies to run in Node environment.

## Boundaries & Constraints

**Always:**
- Unit test files at `src/<module>/<ClassName>.test.ts`
- E2E test files at `src/e2e/<name>.spec.ts`
- Import `{ describe, it, expect, beforeEach, vi } from 'vitest'` for unit tests
- Import `{ test, expect } from '@playwright/test'` for E2E tests
- Describe block format: `'<ClassName> (10-1-UNIT-XX)'`
- localStorage mock: IIFE pattern with `vi.stubGlobal('localStorage', localStorageMock)`
- beforeEach: always `vi.clearAllMocks()` + fresh instance
- E2E startup: `goto('/')` → 2s wait → `waitForSelector('canvas')` → `keyboard.press('Space')` → 4s countdown wait
- Tests must run in Node environment (vitest config: `environment: 'node'`)

**Block If:**
- CarController.ts cannot be tested without mocking RAPIER.RigidBody — if mock is insufficient, HALT
- E2E tests require dev server running — skip if `npm run dev` not available

**Never:**
- Never test Three.js rendering or WebGL output
- Never test Rapier WASM physics directly — mock RigidBody interface
- Never modify production code to make it testable — test through public API

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Physics step size | deltaTime = 8.33ms | Single physics step executes | N/A |
| Accumulator overflow | deltaTime = 25ms (3 steps) | 3 physics steps execute | N/A |
| Frame cap boundary | deltaTime = 0.1s (exactly) | Delta clamped to 0.1s, steps = floor(0.1/0.00833) | N/A |
| Frame cap extreme | deltaTime = 1.0s | Delta clamped to 0.1s, max 12 steps | N/A |
| Valid state transition | MENU + 'start' event | State = CAR_SELECT | N/A |
| Invalid state transition | MENU + 'racing' event | State stays MENU, error logged | N/A |
| NaN position reset | position = (NaN, 0, 0) | Position = (0, 0.5, 0), velocity = (0,0,0) | N/A |
| Partial NaN position | position = (1, NaN, 3) | Position = (0, 0.5, 0), velocity = (0,0,0) | N/A |
| Checkpoint sequential | checkpoints 0,1,2 passed in order | Lap increments after checkpoint 0 re-pass | N/A |
| Checkpoint skip | checkpoints 0,2 passed (skipped 1) | Checkpoint 2 rejected, sequence resets | N/A |
| Scoring 1st place | position = 1 | Points = 10 | N/A |
| Scoring DNF | DNF = true | Points = 0 | N/A |
| E2E full race flow | Menu → car → track → countdown → race → results | All screens render, results show position/time | Playwright timeout if canvas not visible |

</intent-contract>

## Code Map

- `src/core/GameLoop.ts` -- Fixed-timestep accumulator (120Hz, 8.33ms steps, 0.1s frame cap)
- `src/core/GameLoop.test.ts` -- Existing tests (verify coverage, may need expansion)
- `src/core/StateMachine.ts` -- State transitions, settings persistence, localStorage
- `src/core/StateMachine.test.ts` -- Existing tests (verify all transitions covered)
- `src/physics/NaNGuard.ts` -- NaN detection for position/velocity/angular velocity
- `src/physics/NaNGuard.test.ts` -- Existing tests (verify edge cases)
- `src/track/CheckpointValidator.ts` -- Sequential checkpoint validation, lap counting, wrong way
- `src/track/CheckpointValidator.test.ts` -- Existing tests (verify wrap-around, multi-lap)
- `src/racing/ScoreCalculator.ts` -- Points calculation, time formatting, speed conversion
- `src/racing/ScoreCalculator.test.ts` -- Existing tests (verify edge cases)
- `src/physics/CarController.ts` -- Car physics (throttle, brake, grip, turbo, NaN guard)
- `src/e2e/full-race-flow.spec.ts` -- Playwright E2E test (verify completeness)

## Tasks & Acceptance

**Execution:**
- [ ] `src/core/GameLoop.test.ts` -- Expand tests: verify accumulator with multiple step sizes, frame cap at exactly 0.1s, extreme frame (1s+) clamping
- [ ] `src/core/StateMachine.test.ts` -- Expand tests: verify all 11 valid transitions, all invalid transitions rejected, state tracking after each
- [ ] `src/physics/NaNGuard.test.ts` -- Expand tests: verify NaN detection for partial NaN (one component), all components NaN, edge case (Infinity)
- [ ] `src/track/CheckpointValidator.test.ts` -- Expand tests: verify checkpoint skip rejection, multi-lap counting (3 laps), wrap-around from last to first
- [ ] `src/racing/ScoreCalculator.test.ts` -- Expand tests: verify scoring for all positions (1st=10, 2nd=7, 3rd=5, 4th=2), DNF=0, tie handling
- [ ] `src/e2e/full-race-flow.spec.ts` -- Verify E2E test covers: canvas visible at each stage, results data present (position, points, time, wall hits, top speed)
- [ ] Run `npm run vitest run` to verify all unit tests pass
- [ ] Run Playwright E2E test to verify full race flow (if dev server available)

**Acceptance Criteria:**
- Given the game loop runs with fixed timestep physics, when the physics accumulator processes frames, then step size is exactly 8.33ms (120 Hz) and multiple steps can run per frame and frame time is capped at 0.1s
- Given the state machine manages game flow, when valid transitions are triggered, then MENU → CAR_SELECT → TRACK_SELECT → COUNTDOWN → RACING → RESULTS → MENU succeeds and invalid transitions are rejected
- Given a car experiences physics explosion, when position contains NaN values, then position resets to (0, 0.5, 0) and velocity is zeroed
- Given a track has checkpoints configured, when the car crosses checkpoints in order, then checkpoints must be passed sequentially and skipping invalidates the sequence
- Given a race has scoring rules (10/7/5/2), when positions are determined, then correct points are assigned and DNF entries receive 0 points
- Given a full race session runs end-to-end, when the player navigates from menu to results, then all transitions render correctly and results display position, points, time, wall hits, top speed

## Spec Change Log

## Review Triage Log

## Design Notes

CarController.ts (529 lines) contains all physics math but has ZERO unit tests. The pure math functions (`calculateSlipAngle`, `calculateGripCoefficient`, `updateThrottleLevel`) are highly testable if RAPIER.RigidBody is mocked with a stub tracking `applyImpulse`/`setTranslation`/`setLinvel` calls. Existing test patterns show how to mock Three.js groups — follow the same approach for Rapier bodies.

The vitest environment is `node`, so `window`, `document`, `localStorage`, `navigator`, and Three.js WebGL APIs are unavailable. Tests must mock these globals or test pure logic only. The localStorage mock IIFE pattern is already established in `StateMachine.test.ts`.

## Verification

**Commands:**
- `npm run vitest run` -- expected: all unit tests pass, 0 failures
- `npm run vitest -- --reporter=verbose` -- expected: see all test names and pass/fail status
- `npx playwright test src/e2e/full-race-flow.spec.ts` -- expected: E2E test passes (requires dev server)

**Manual checks (if no CLI):**
- Open browser to `http://localhost:3000?test` — verify in-browser test harness shows all phases passing
