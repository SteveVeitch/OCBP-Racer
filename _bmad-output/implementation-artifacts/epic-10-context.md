# Epic 10 Context: Quality & Validation

<!-- Generated from planning artifacts. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Establish automated testing infrastructure for OCBP Racer, starting with P0 critical path unit tests that validate core game correctness (physics, state machine, NaN guards, checkpoints, scoring) and mitigate high-priority risks.

## Stories

- Story 10.1: P0 Critical Unit Tests
- Story 10.2: Physics & AI Tests
- Story 10.3: E2E Test Automation

## Requirements & Constraints

- Unit test files: `src/<module>/<ClassName>.test.ts`
- E2E test files: `src/e2e/<name>.spec.ts`
- Vitest for unit testing (`{ describe, it, expect, beforeEach, vi } from 'vitest'`)
- Playwright for E2E testing (`{ test, expect } from '@playwright/test'`)
- Describe block format: `'<ClassName> (10-1-UNIT-XX)'`
- localStorage mock: IIFE pattern with `vi.stubGlobal('localStorage', localStorageMock)`
- beforeEach: always `vi.clearAllMocks()` + fresh instance
- E2E startup: `goto('/')` → 2s wait → `waitForSelector('canvas')` → `keyboard.press('Space')` → 4s countdown wait

## Technical Decisions

- Physics tests validate fixed timestep (8.33ms), accumulator overflow, frame cap boundary
- State machine tests validate valid/invalid transitions and state tracking
- NaN guard tests validate position/velocity reset on physics explosion
- Checkpoint tests validate sequential order, skip rejection, lap increment
- Scoring tests validate position-based points, tie handling, DNF cases
- E2E tests validate full race flow from menu to results

## Cross-Story Dependencies

- Depends on Epic 1 (Core Racing Experience) being complete for physics, state machine, checkpoints, and scoring implementations
- Depends on Epic 9 (Demo Showcase) for E2E test infrastructure
