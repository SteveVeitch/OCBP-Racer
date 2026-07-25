---
id: 10-1-p0-critical-tests
epic: 10
title: P0 Critical Unit Tests
status: done
baseline_revision: 6aa66bd34fcd8e85561a6988fd1de0ce79423bbc
final_revision: 2dedab3a7c0e9decc194afcf3588e4af51f145ec
frs:
  - FR1
  - FR4
  - FR5
  - FR15
  - AR5
  - AR8
  - AR9
---

# Story 10.1: P0 Critical Unit Tests

As a **developer**,
I want **automated unit tests for the 7 P0 critical path scenarios**,
So that **core game correctness is validated on every commit and high-priority risks (R1, R2, R7) are mitigated**.

**Acceptance Criteria:**

**Given** the game loop runs with fixed timestep physics
**When** the physics accumulator processes frames
**Then** step size is exactly 8.33ms (120 Hz)
**And** multiple steps can run per frame when frame time exceeds step size
**And** frame time is capped at 0.1s (spiral of death prevention)
**And** tests verify: `physics.step(8.33ms)`, accumulator overflow, frame cap boundary

**Given** the state machine manages game flow
**When** valid transitions are triggered
**Then** MENU → CAR_SELECT → TRACK_SELECT → COUNTDOWN → RACING → RESULTS → MENU succeeds
**And** invalid transitions (e.g. MENU → RACING) are rejected
**And** current state is tracked correctly after each transition
**And** tests verify: all valid paths, invalid path rejection, state tracking

**Given** a car experiences physics explosion or goes airborne
**When** position contains NaN values
**Then** position resets to (0, 0.5, 0)
**And** velocity is zeroed (0, 0, 0)
**And** angular velocity is zeroed (0, 0, 0)
**And** tests verify: NaN detection, reset values, edge cases (partial NaN, all components)

**Given** a track has checkpoints configured
**When** the car crosses checkpoints
**Then** checkpoints must be passed in sequential order (0 → 1 → ... → N-1 → 0)
**And** skipping a checkpoint invalidates the sequence
**And** crossing checkpoint 0 after the last checkpoint increments the lap counter
**And** tests verify: sequential pass, skip rejection, lap increment, wrap-around

**Given** a race has scoring rules (10/7/5/2 for 1st/2nd/3rd/4th)
**When** positions are determined
**Then** correct points are assigned per position
**And** ties are handled (same time = same position logic)
**And** DNF entries receive 0 points
**And** tests verify: each position, tie handling, DNF case

**Given** a full race session runs end-to-end
**When** the player navigates from menu to results
**Then** the E2E flow completes: menu → car select → track select → countdown → racing → results → menu
**And** all transitions render correctly
**And** race results display position, points, time, wall hits, top speed
**And** Playwright test verifies: canvas visible at each stage, results data present

**Given** the game loop prevents frame time from growing unbounded
**When** a frame takes longer than 0.1s
**Then** delta time is clamped to 0.1s
**And** physics does not run more steps than the cap allows
**And** tests verify: normal frame, capped frame, extreme frame (1s+)

**Test Conventions:**

- Unit test files: `src/<module>/<ClassName>.test.ts`
- E2E test files: `src/e2e/<name>.spec.ts`
- Imports: `{ describe, it, expect, beforeEach, vi } from 'vitest'` (unit), `{ test, expect } from '@playwright/test'` (E2E)
- Describe block format: `'<ClassName> (10-1-UNIT-XX)'`
- localStorage mock: IIFE pattern with `vi.stubGlobal('localStorage', localStorageMock)`
- beforeEach: always `vi.clearAllMocks()` + fresh instance
- E2E startup: `goto('/')` → 2s wait → `waitForSelector('canvas')` → `keyboard.press('Space')` → 4s countdown wait

## Review Triage Log

### 2026-07-25 — Review pass
- patch: 3 (high 1, medium 1, low 1)
- defer: 2 (medium 2)
- reject: 5 (low 5)
- intent_gap: 0
- bad_spec: 0
- addressed_findings:
  - `[high]` `[patch]` getPoints() used `||` instead of `??` for undefined — fixed to `?? 0` for explicit null/undefined handling
  - `[medium]` `[patch]` NaN time bypasses DNF check in resolvePositions() — added NaN-to-DNF coalescing before sort
  - `[low]` `[patch]` No boundary tests for empty array, NaN, single racer — added 3 edge case tests

## Auto Run Result

**Summary:** Implemented 7 P0 critical unit test scenarios covering physics accumulator, state machine transitions, NaN guard, checkpoint validation, scoring (ties + DNF), E2E race flow, and frame time capping. Added `VALID_TRANSITIONS` map to StateMachine and `resolvePositions()` with tie/DNF handling to ScoreCalculator.

**Files Changed:**
- `src/core/StateMachine.ts` — Added transition validation map, boolean return
- `src/racing/ScoreCalculator.ts` — Added DNF_SENTINEL, resolvePositions(), NaN guard
- `src/core/GameLoop.test.ts` — +1 extreme frame test
- `src/core/StateMachine.test.ts` — +23 transition validation tests
- `src/racing/ScoreCalculator.test.ts` — +15 tie/DNF/boundary tests
- `src/e2e/full-race-flow.spec.ts` — +1 results screen verification

**Review Breakdown:** 3 patches applied, 2 deferred, 5 rejected

**Follow-up Review:** false — patches were localized (null coalescing, NaN guard, 3 boundary tests)

**Verification:** `npm run test` → 12 files, 172 tests passing

**Residual Risks:** MENU→DEMO transition not in VALID_TRANSITIONS map (deferred); transition() return value unchecked by callers (deferred)
