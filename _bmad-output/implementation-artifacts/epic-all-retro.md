---
epic: all
date: 2026-07-30
participants: ['Amelia (Developer)', 'Alice (Product Owner)', 'Charlie (Senior Dev)', 'Dana (QA Engineer)', 'Steve (Project Lead)']
status: complete
---

# Final Project Retrospective — OCBP Racer

## Epic Summary

| Epic | Stories | Status | Key Deliverables |
|------|---------|--------|------------------|
| 1 — Core Racing | 8 | ✅ Done | Car physics, AI, tracks, race flow, HUD, menus, results |
| 2 — Car Showcase | 2 | ✅ Done | 3D preview scene, spec card with stats |
| 3 — Customization | 3 | ✅ Done | Weather, time-of-day, AI difficulty overrides |
| 4 — Cameras | 2 | ✅ Done | 5 camera views (Chase→Bumper), default camera setting |
| 5 — Audio | 3 | ✅ Done | Procedural engine, turbo, tire, wind, UI sounds |
| 6 — Controls | 2 | ✅ Done | Rebindable keyboard + gamepad with conflict resolution |
| 7 — Settings | 3 | ✅ Done | Settings menu, persistence to localStorage, pause menu |
| 8 — Leaderboards | 3 | ✅ Done | Per-track + overall leaderboard, wall hit + top speed tracking |
| 9 — Demo | 3 | ✅ Done | Attract mode with idle timer, demo HUD, activity tracking |
| 10 — QA | 3 | ✅ Done | P0 critical tests, physics/AI unit tests, E2E automation |

**Total: 32 stories, 10 epics, 139 commits, 218/218 tests passing**

---

## What Went Well

### 1. Spec-Driven Development kept scope anchored
Every feature had acceptance criteria before implementation. The BMAD pipeline caught scope drift early — the `VALID_TRANSITIONS` guard in the state machine is a direct result of spec-first thinking.

### 2. Procedural audio eliminated asset dependencies
No audio files to license, ship, or manage. Engine, turbo, tire, wind, collision, and UI sounds all generated via Web Audio API oscillators. This saved significant distribution size and complexity.

### 3. HDR environment maps raised visual quality dramatically
Switching from procedural skyboxes to Polyhaven CC0 EXR HDRs transformed the lighting. Car paint reflections, ambient occlusion, and time-of-day transitions all improved significantly.

### 4. Real-world tracks increased replayability
The switch from fictional circuits (Sunset Boulevard, Thunder Ridge) to Spa, Suzuka, Nürburgring, Monaco, and Indianapolis created instantly recognizable content with authentic layout geometry.

### 5. Test coverage grew organically with features
Starting from 63 tests → 77 → 123 → 218. Each epic added tests alongside code, preventing regression across the fixed-timestep physics, AI behavior, and state machine.

### 6. Release channel pattern (blue/green) enabled progressive delivery
The green channel (Rossini 488 + Drag Strip + Midnight Circuit) provides a focused onboarding experience while blue channel unlocks all content.

---

## What Didn't Go Well

### 1. HDR environment maps caused ongoing blowout issues
The HDR integration required 15+ commits of trial-and-error lighting adjustments (`dfd39fc` → `4141792`). Bloom thresholds, environment intensity, tone mapping exposure, and per-track overrides all needed iterative tuning.

### 2. GLTF car models required multiple scaling passes
Kaiju GT-R needed 3 scaling adjustments (2.6x → 2.3x → 2.0x). GLTF wheel extraction required 4 fix commits to get rotation/scale correct. The asset pipeline would benefit from a formal import process.

### 3. Deferred work accumulated during Epic 10
The `transition()` return value issue was identified during Epic 10-1 but deferred through the end of the project — 100+ call sites using void-style calls with no visibility into failures. Wasn't resolved until the final cleanup session.

### 4. Idle timer inconsistency in spec vs implementation
Story 9.1 specified 60 seconds for demo activation while the code and Story 9.3 used 180 seconds. This inconsistency went unnoticed until the final review — demonstrating that spec-audit should be part of every code review.

### 5. EnvironmentManager bundle size
At 2.4 MB raw (880 kB gzipped), the EnvironmentManager chunk carries most of Three.js + loaders + post-processing. Manual chunk splitting improved this but the core issue (Three.js is large) remains inherent.

---

## Key Technical Decisions That Paid Off

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Fixed 120 Hz physics with accumulator | Decoupled physics from render rate | Consistent behavior at any framerate |
| NaN guard in car physics | Detect floating-point corruption early | Prevented spiral-of-death crashes during development |
| HTML/CSS overlay UI (not canvas) | Leverage browser layout engine | Faster iteration on menus, no custom layout code |
| Vanilla TS (no framework) | Zero framework overhead | 48 modules, 2.96 kB entry chunk |
| Gamepad + keyboard OR logic | Both inputs simultaneous | Console-like feel, no mode switching |

---

## Action Items

### Process Improvements

1. **Spec-audit at code review** — Add a checklist item: "Does the implementation match the spec ACs exactly?" Prevents the idle-timer type of drift.
   *Owner:* Charlie (Senior Dev)
   *Done:* Before Epic 12 or next feature work

2. **Formal GLTF asset pipeline** — Document the import process: scale, wheel extraction, material assignment, validation. Prevents trial-and-error scaling.
   *Owner:* Amelia (Developer)
   *Done:* Before next asset addition

### Technical Debt

1. **HDR lighting presets need consolidation** — The 15+ lighting commits show the process was exploratory. Lock in a documented preset per time-of-day.
   *Priority:* Medium
   *Owner:* Charlie (Senior Dev)

### Documentation

1. **Expose `transition()` return value behavior in the public API doc** — The deferred item showed ~100 callers ignored the return value. Document that `transition()` returns `boolean` and logs warnings on failure.
   *Owner:* Amelia (Developer)
   *Done:* Inline in StateMachine.ts (already resolved)

---

## Readiness Assessment

**Production-ready:** ✅ Yes
- 218/218 tests passing
- Build clean (TypeScript + Vite)
- v0.3.0 released on GitHub
- Standalone ZIP distribution available
- NFR7 budget met (< 2MB gzipped JS at ~1.07 MB)

**Next-sprint ready:** N/A — all roadmap epics are complete

---

## Closing

Amelia (Developer): "That wraps up the final retrospective, Steve. 32 stories, 10 epics, 139 commits — from initial SDD specs to a clean build with 218 passing tests and a v0.3.0 release on GitHub. The action items above will keep things tight for any future work."
