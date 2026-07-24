---
id: 10-3-e2e-test-automation
epic: 10
title: E2E Test Automation
status: backlog
frs:
  - FR1
  - FR5
  - FR10
  - FR12
  - FR14
  - FR18
  - FR19
---

# Story 10.3: E2E Test Automation

As a **developer**,
I want **10 Playwright E2E tests covering critical user journeys**,
So that **end-to-end race flow, settings, and game state are validated across browsers**.

**Acceptance Criteria:**

**Given** a race completes 3 laps
**When** the results screen appears
**Then** position displays (1st/2nd/3rd/4th) in gold
**And** points show (10/7/5/2)
**And** total race time, best lap, wall hits, top speed all display
**And** Playwright verifies: results data present and formatted correctly

**Given** AI difficulty is set to different levels
**When** races complete at each difficulty
**Then** Easy produces slower finish times than Normal
**And** Hard produces faster finish times than Normal
**And** Expert produces fastest finish times
**And** Playwright verifies: difficulty setting applied, race completes at each level

**Given** a countdown is in progress (3, 2, or 1)
**When** the player pauses
**Then** the countdown freezes
**And** resume restores the countdown to the correct number
**And** Playwright verifies: pause overlay visible, countdown resumes correctly

**Given** the game is in a race
**When** the browser tab becomes hidden (visibilitychange)
**Then** the game auto-pauses
**And** physics stops running
**And** Playwright verifies: page visibility API triggers pause, game state is PAUSED

**Given** the player navigates menus
**When** keyboard or gamepad inputs are sent
**Then** focus moves between interactive elements
**And** focused element shows green outline (.gp-focus)
**And** confirm action activates the focused element
**And** Playwright verifies: menu transitions, focus indicators, button activation

**Given** a gamepad is connected during gameplay
**When** the gamepad is disconnected
**Then** the game continues without interruption
**And** keyboard input becomes the sole source
**And** Playwright verifies: game state unchanged after disconnect, keyboard still works

**Given** the player changes settings (volume, graphics, controls)
**When** the page is reloaded
**Then** all settings persist from localStorage
**And** the game loads with the saved settings applied
**And** Playwright verifies: setting value → reload → same value

**Given** a race completes
**When** the results screen is shown
**Then** an entry is added to the leaderboard
**And** the entry contains correct car, track, time, wall hits, speed
**And** Playwright verifies: leaderboard entry present after race

**Given** a race is in progress
**When** the player pauses
**Then** physics stops (car position frozen)
**And** the pause overlay appears
**And** resume continues from the exact state
**And** Playwright verifies: car position same before/after pause, overlay toggles

**Given** the camera switch button is pressed
**When** KeyC is pressed during race
**Then** camera cycles through Chase → Cockpit → Windscreen → Hood → Bumper
**And** each view is active (camera position/FOV changes)
**And** Playwright verifies: camera switch triggers visual change

**Test Conventions:**

- E2E test files: `src/e2e/<name>.spec.ts`
- Imports: `{ test, expect } from '@playwright/test'`
- Test ID format: `test.describe('Feature (10-3-E2E-XX)')`
- Startup: `goto('/')` → 2s wait → `waitForSelector('canvas')` → `keyboard.press('Space')` → 4s countdown
- State verification: `page.evaluate(() => (window as any).__game)` for game internals
- No page objects — direct Playwright API calls
- Timeout: 90s per test (config default)
