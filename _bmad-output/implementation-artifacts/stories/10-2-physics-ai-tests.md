---
id: 10-2-physics-ai-tests
epic: 10
title: Physics & AI Unit Tests
status: backlog
frs:
  - FR1
  - FR9
  - FR15
  - FR16
---

# Story 10.2: Physics & AI Unit Tests

As a **developer**,
I want **automated unit tests for 8 P1 physics and AI scenarios**,
So that **car handling, AI behavior, and race mechanics are validated against acceptance criteria**.

**Acceptance Criteria:**

**Given** a car applies brake force
**When** forwardSpeed > 1.0 m/s
**Then** brake force applies opposite to velocity
**And** full force applies above 36 km/h
**And** 30% force at very low speed
**And** if forwardSpeed ≤ 1.0 m/s: reverse force at 40% engine force
**And** reverse speed capped at 35% of maxSpeed
**And** tests verify: high speed brake, low speed brake, reverse threshold, reverse cap

**Given** a car steers left/right
**When** speed changes
**Then** steering is reduced at low speed (< 3 m/s)
**And** HighSpeedFactor = 1 / (1 + speed × 0.03)
**And** angular velocity is NOT zeroed (car sustains yaw)
**And** steering direction flips when reversing
**And** tests verify: low speed reduction, high speed factor formula, yaw sustain, reverse flip

**Given** a car slides laterally
**When** slip angle changes
**Then** grip follows response curve: increases to peakGrip at slipAnglePeak, decreases to 0 at slipAngleLimit
**And** lateral force = gripCoeff × mass × 0.001 × speedGripScale × gripMultiplier
**And** speedGripScale = 1 / (1 + speed × 0.02)
**And** tests verify: grip curve shape, peak grip, lateral force formula, speed scaling

**Given** a turbocharged car applies throttle
**When** timeSinceThrottleOn increases
**Then** boostLevel = clamp(timeSinceThrottleOn / turboLagTime, 0, 1)
**And** effectiveEngineForce = engineForce × (0.6 + 0.4 × boostLevel)
**And** Rossini lag = 0.15s, Kaiju lag = 0.25s
**And** NA cars (Weissach, Stingray) have turboLagTime = 0
**And** tests verify: lag timing per car, force scaling, NA instant response

**Given** the car drives backward on track
**When** velocity direction opposes track tangent
**Then** wrong way triggers when dot(velocityDir, trackTangent) < -0.5
**And** wrong way ignored when reversing (forwardSpeed < 0)
**And** wrong way ignored when speed < 0.5 m/s
**And** tests verify: threshold detection, reverse exemption, low speed exemption

**Given** AI difficulty profiles are defined
**When** Easy/Normal/Hard/Expert is selected
**Then** parameters match: Easy (speed=0.55, aggro=0.15), Normal (0.75, 0.4), Hard (0.92, 0.7), Expert (1.0, 0.9)
**And** recoveryTimeout: Easy=8s, Normal=5s, Hard=3s, Expert=2s
**And** steerSmoothing: Easy=0.15, Normal=0.08, Hard=0.04, Expert=0.02
**And** tests verify: each profile's parameters, profile selection logic

**Given** a countdown sequence runs
**When** numbers display
**Then** 3 → 2 → 1 → GO! sequence plays
**And** each number lasts exactly 1 second
**And** GO! is visually distinct (gold, 120px vs 180px)
**And** input is locked during countdown
**And** cars cannot move until GO!
**And** tests verify: timing per number, input lock, movement lock

**Given** the car collides with a wall
**When** speed drops suddenly
**Then** wall hit detected if speedDelta > 20 km/h and lastSpeed > 5 km/h
**And** wall hit counter increments
**And** 0.5s cooldown prevents multiple detections per impact
**And** tests verify: threshold detection, cooldown, counter increment

**Test Conventions:**

- Unit test files: `src/<module>/<ClassName>.test.ts`
- Imports: `{ describe, it, expect, beforeEach, vi } from 'vitest'`
- Describe block format: `'<ClassName> (10-2-UNIT-XX)'`
- beforeEach: always `vi.clearAllMocks()` + fresh instance
- Use `toBeCloseTo()` for floating point assertions
- Use factory functions for test data (e.g. `makeCarConfig(overrides)`)
