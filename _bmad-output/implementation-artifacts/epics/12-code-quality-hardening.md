# Epic 12: Code Quality & Hardening

## Overview
Address code quality issues identified through adversarial review: dead code, duplicated logic, resource leaks, input bugs, game logic gaps, and missing LOD compliance.

## Motivation
The codebase has accumulated technical debt during rapid feature development. Cleaning this up prevents future bugs, improves maintainability, and ensures the game meets its non-functional requirements across all graphics quality settings.

## Stories

### Story 12.1: Dead Code Removal & Utilities Consolidation
Remove unused GameLoop.ts, consolidate duplicated spline closest-point search into a shared utility, and strip production debug logging.

**Acceptance Criteria:**
- [ ] GameLoop.ts is deleted and no imports reference it
- [ ] AIController's inline closest-point search is replaced with a call to a shared utility
- [ ] CarController production debug logs (gear changes) are removed or gated behind a verbose flag
- [ ] All existing tests continue to pass
- [ ] TypeScript compiles without errors

### Story 12.2: Memory & Allocation Cleanup
Replace inefficient patterns with allocation-free or bounded alternatives.

**Acceptance Criteria:**
- [ ] UIManager.injectStyles() creates a single `<style>` element instead of multiple
- [ ] AI car stale reference leak is fixed (old car references cleared on race restart)
- [ ] EnvironmentManager.geomCache has an eviction strategy or size bound
- [ ] All existing tests continue to pass

### Story 12.3: Resource Leak Fixes
Fix audio graph nodes that are not disconnected on dispose, and shadow map textures not disposed on environment changes.

**Acceptance Criteria:**
- [ ] AudioManager.stopEngineSources() calls `.disconnect()` on all oscillator and gain nodes
- [ ] AudioManager.stopTurboWhistle() calls `.disconnect()` on oscillator and gain nodes
- [ ] EnvironmentManager disposes previous shadow map before creating a new one on TOD/weather change
- [ ] All existing tests continue to pass

### Story 12.4: Input & Controls Bug Fixes
Fix steer sensitivity formula so it works across the full 0-2 range, and resolve Escape key dual-binding conflict between Pause and Back.

**Acceptance Criteria:**
- [ ] steerSensitivity slider produces different steering curves across 0-2 range (verified visually or via test)
- [ ] Default sensitivity (1.0) produces a non-linear curve, not a linear 1:1 mapping
- [ ] Escape key is removed from `back` binding or priority is assigned (Escape = Pause in race, Back in menus)
- [ ] Keyboard rebinding UI shows correct keys for both Pause and Back
- [ ] All existing tests continue to pass

### Story 12.5: Game Logic Bug Fixes
Improve wall hit detection to use collision sensor data in addition to speed delta, and verify all game logic invariants.

**Acceptance Criteria:**
- [ ] Wall hit detection includes a physics collision callback or sensor alongside speed delta check
- [ ] False positives from non-collision slowdowns are reduced
- [ ] Wall hit count is validated against barrier collision events where available
- [ ] All existing tests continue to pass

### Story 12.6: Graphics Quality LOD Compliance
Ensure rain particles and other effects respect the graphics quality setting (Low disables rain particles).

**Acceptance Criteria:**
- [ ] Rain particle rendering checks `graphicsQuality` before emitting
- [ ] Low quality: zero rain particles rendered
- [ ] Medium quality: reduced particle count (e.g. 1000 vs 3000)
- [ ] High quality: full particle count (3000)
- [ ] All existing tests continue to pass

## Technical Notes

### Files to Modify
- `src/core/GameLoop.ts` — DELETE (dead code)
- `src/track/SplinePath.ts` — ensure closest-point utility is exported
- `src/ai/AIController.ts` — replace inline search, fix stale refs
- `src/physics/CarController.ts` — remove debug console.log
- `src/ui/UIManager.ts` — fix injectStyles
- `src/environment/EnvironmentManager.ts` — fix shadow map leak, geom cache eviction
- `src/audio/AudioManager.ts` — add disconnect calls
- `src/input/InputManager.ts` — fix steer sensitivity, Escape binding
- `src/core/Game.ts` — improve wall hit detection
- `src/rendering/ParticleSystem.ts` — add quality LOD for rain

### Testing Strategy
- Each story must pass `npm run build` (TypeScript compilation)
- Each story must pass `npm test` (all 218+ unit tests)
- Stories 12.4-12.6 should add new tests for the fixed behavior

## Dependencies
- Epic 1: Core Racing Experience (wall hit detection, spline path)
- Epic 4: Immersive Cameras (no direct dependency)
- Epic 5: Dynamic Audio (audio graph)
- Epic 7: Settings & Preferences (graphics quality setting)

## Definition of Done
- [ ] All 6 stories implemented
- [ ] `npm run build` passes
- [ ] `npm test` passes (218+ tests)
- [ ] No regression in gameplay functionality
