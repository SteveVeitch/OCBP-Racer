---
id: SPEC-12-11-physics-model-rework
companions:
  - implementation-map.md
  - _bmad-output/specs/spec-12-12-physics-scenario-harness/scenario-catalog.md
sources:
  - _bmad-output/implementation-artifacts/stories/12-11-physics-model-rework.md
  - _bmad-output/implementation-artifacts/stories/12-10-fix-car-stuck-to-barrier-at-high-speed.md
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Physics Model Rework — Ground Friction, Backward Braking, Velocity-Tracking Grip, AI Wrong-Way Recovery

## Why

A playtest (2026-08-02) rejected the 12-10 clamp-floor fix as "on ice": after a head-on collision the car slides backward at nearly impact speed, driving into a wall still slides backward, and AI opponents drive the wrong way. Four root causes were verified at baseline `9255c10` — no longitudinal ground friction on the driving surface, a brake branch that is a no-op for backward motion above 8.94 m/s, a lateral grip that kicks weakly instead of pulling the velocity vector toward the heading, and an AI controller with no wrong-way detection. This spec restores grounded, predictable driving without re-introducing the rejected constant tweaks.

## Capabilities

- **CAP-1** — Real longitudinal friction
  - **intent:** Player's car decelerates meaningfully with no input; rolling resistance proportional to speed acts on the driving surface.
  - **success:** From 60 m/s with no throttle/brake, velocity magnitude drops ≥ 8 m/s over 2 s of updates (net ≥ 4 m/s/s at speed). Red on baseline, where deceleration is < 1 m/s.

- **CAP-2** — Backward braking
  - **intent:** Player can stop a backward slide at any speed; braking opposes velocity whenever `forwardSpeed < -1`, with no `REVERSE_MAX` gate.
  - **success:** A car moving backward at 15 m/s with brake held reaches `forwardSpeed ≥ -1` within 3 s of updates. Reverse-drive (throttle from stationary) still works, capped at 35% of `maxSpeed`.

- **CAP-3** — Velocity-tracking grip
  - **intent:** Lateral velocity follows the heading at speed; grip pulls lateral velocity toward zero at a meaningful rate.
  - **success:** At 30 m/s with a small lateral slip (e.g. 3 m/s lateral), lateral velocity magnitude is reduced by ≥ 25% within 0.5 s of updates. `calculateGripCoefficient` and the slip-peak/limit curve are preserved.

- **CAP-4** — AI never drives the wrong way
  - **intent:** AI opponents recover from backward-facing states to forward-aligned driving instead of throttling backward.
  - **success:** An AI car facing 180° from the track tangent with backward velocity reaches `dot(forward, tangent) > 0.3` within 4 s of updates; the full-lap harness scenario completes without sustained wrong-way driving.

## Constraints

- The fix must be structural (velocity-tracking grip + longitudinal friction, or a low-speed tire model with velocity-constraint grip); it MUST NOT re-introduce the 12-10 clamp floors (`GRIP_SPEED_SCALE` / `HIGH_SPEED_STEER_FACTOR` floors) as the sole fix — the new regression tests must pass via the structural change.
- Preserve existing behavior: the `calculateGripCoefficient` slip-peak/limit curve; reverse-drive capped at 35% of `maxSpeed`; `applyEngineBrake` and `applyDrag` as-is (new ground friction is additive, not a replacement); AI difficulty tuning (`speedMultiplier`, `aggressiveness`, `recoveryTimeout`, `steerSmoothing`) unchanged.
- Ground friction must act in the XZ plane only — `enforceGround()` snaps Y to `roadHeight + 0.5` and zeroes Y velocity every tick; wall-contact friction (`setFriction(0.8)`) is not touched.
- Existing tests must pass unmodified unless a test's formula is the direct target of the rework (then re-target like 12-10 AC 2 did — never delete coverage). Full-suite baseline: 254 tests / 20 files; with the 5 new regression tests: 259/259.
- The 12-12 harness is the objective regression gate: `head-on-collision`, `wrong-way-ai`, and `full-ai-lap` must turn green while `coast-down`, `barrier-pin-escape`, and `corner-hold` stay green; the committed harness `baseline.json` is re-derived (`--baseline`) after the rework lands.
- DW-7 (deferred from the SPEC-12-12 review) lands in this story: set `world.timestep = PHYSICS_TIMESTEP` in `src/physics/PhysicsWorld.ts` so the shipped game runs the solver at 120 Hz like the harness instead of Rapier's default 60 Hz.

## Non-goals

- Not changing `applyThrottle`'s global impulse direction — the wrong-way fix lives in `AIController` (or a track-relative throttle flag), never by changing the global throttle direction.
- Not a full physics rewrite: keep the heading-driven steering model and arcade-sim hybrid; no difficulty retuning, no track/barrier geometry changes, no spawn-heading changes (`Track.getStartRotation` is already correct).

## Success signal

On baseline `9255c10` the 5 new regression tests FAIL (coast-down decel, backward-slide stop, backward-brake impulse, grip-tracks-velocity, AI wrong-way). After the rework: all 5 pass, the full suite is 259/259, `npm run build` is clean, the harness flips `head-on-collision`/`wrong-way-ai`/`full-ai-lap` green while `coast-down`/`barrier-pin-escape`/`corner-hold` stay green, and manual play shows no-ice coast-down, brake that stops a backward slide, and AI that never drives wrong-way across laps.

## Assumptions

- Unit tests use `dt = 1/60` per update call (existing convention; in-game physics runs at 120 Hz fixed step).
- New friction constants (`GROUND_FRICTION` / `ROLLING_RESISTANCE`) values are left to the implementer to hit the AC thresholds without killing top-speed feel; no exact value is specified by the story.
- New `CarController.test.ts` tests reuse the existing mock helpers (`makeMockBody`, `makeMockMesh`, `makeInput`, `extractYAngle`); `AIController.test.ts` is a NEW file using the real `SplinePath`/`Track` (or a minimal fake spline) since `AIController` needs `getPoint`/`getTangent`/`getClosestT`.
