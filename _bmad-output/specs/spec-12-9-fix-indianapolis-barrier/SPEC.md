---
id: SPEC-12-9-fix-indianapolis-barrier
companions:
  - ../implementation-artifacts/stories/12-9-fix-indianapolis-barrier.md
sources: []
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Fix Indianapolis Barrier Blocking the Track

## Why

A pain to solve, reported by the user (2026-08-01): "Indianapolis still has a barrier across the track not long after the start, please sort out the track so that a race loop can execute correctly." The Indianapolis circuit (added in Epic 11) is unusable because its closed Catmull-Rom spline self-pinches: two near-parallel loop branches pass closer than the 6.5m barrier offset, so the guardrail of one branch physically sits across the road of the other. Measured on baseline `161685f`, the minimum barrier-to-road-centerline distance is **0.42m** (road half-width is 6m — the barrier is ~5.6m INTO the road) with 58 violating samples across four zones (t≈0.03/0.38/0.62/0.92). The t≈0.03 zone is literally right after the start line. A race cannot execute a clean loop until this geometry is corrected.

## Capabilities

- **CAP-1** — No barrier intrudes into the Indianapolis road surface
  - **intent:** A developer can verify that every barrier point on the Indianapolis circuit stays outside the road surface.
  - **success:** A regression Vitest samples both barrier sides at `barrierDivisions = 800` (offset 6.5m, matching `TrackBuilder.ts`) and asserts every point is `≥ 6.0m` from the nearest road-centerline spline point; the min-distance assertion fails on baseline (0.42m) and passes after the fix.
- **CAP-2** — Start-line area is raceable
  - **intent:** A player can drive away from the start grid without hitting a wall placed across the road.
  - **success:** No barrier sample within the `t ∈ [0.00, 0.05]` band is `< 6.0m` from the road centerline, and a car driven straight forward from the grid for 2-3 seconds does not collide with a barrier.
- **CAP-3** — Control points separated by > 13m at every branch pair
  - **intent:** The Indianapolis control points are reworked so no two loop branches sit within each other's barrier envelope.
  - **success:** Centerline-to-centerline separation between any two branches is `> 13m`, verified by the barrier-point-to-centerline test (`min ≥ 6.0m` on 800 divisions, both sides). The closed loop, 14 checkpoints, and the road-course-with-oval speedway character are preserved. **Accepted resolution (2026-08-01):** the original oval-with-infield chain was proven infeasible (three hand-designed preserving layouts failed, min ≤ 4.43m); the shipped fix is a stadium-style speedway/oval hybrid loop (20 control points) measuring min=6.44m, 0 violations, 0 start-band violations. `distanceKm` corrected 2.15 → 1.4 to match the measured 1.40km spline length (the original's true length was already 1.29km).
  - **Accepted tolerance (code review, 2026-08-01):** the regression threshold is 6.0m of barrier-CENTER distance. Because the collider is a 0.5m-half-extent box (`TrackBuilder.ts:357`), the box EDGE sits at 6.44−0.5 = 5.94m — ~6cm inside the opposite road surface at the single tightest point (closing hairpin, t≈0.950), where branch separation is ≈12.94m (just under the 13m ideal). This is an accepted residual: the reported bug (barrier ~5.6m into the road after start) is fully resolved, and 6cm at one hairpin point is not race-blocking. Do NOT reinterpret the 6.0m threshold as box-edge clearance without reworking the hairpin geometry.
- **CAP-4** — No regression on other tracks
  - **intent:** Fixing Indianapolis does not silently break the other five track definitions.
  - **success:** The new geometry test runs against all tracks and none newly fail; `npm test` (full Vitest suite) and `npm run build` (tsc + vite) pass clean.

## Constraints

- Only the Indianapolis `controlPoints` array in `src/track/TrackDefinitions.ts:257-281` and its `distanceKm` (2.15 → 1.4, to match the measured 1.40km spline) may change. `id`, `name`, `difficulty`, `terrain`, `checkpointCount`, colors, densities, `releaseChannel`, and default TOD/weather are unchanged.
- The barrier offset math is correct — `halfWidth = roadWidth/2 + barrierOffset = 6 + 0.5 = 6.5m` (`TrackBuilder.ts:205,326`), collision boxes span 6.0-7.0m from centerline. The defect is control-point self-proximity, not the builder.
- `TrackBuilder.ts`, `SplinePath.ts`, and `Track.ts` are READ-ONLY. The regression test is a new `src/track/TrackGeometry.test.ts` matching co-located Vitest conventions (`WrongWay.test.ts`, `CheckpointValidator.test.ts`). **Lift (2026-08-02, DW-5, effect: build):** `TrackBuilder.ts` may add value-identical read-only exports `ROAD_HALF_WIDTH`, `BARRIER_OFFSET`, `BARRIER_DIVISIONS` (derived from `DEFAULT_CONFIG` and the `divisions * 4` collision subdivision) so `src/track/TrackGeometry.test.ts` can import them instead of hand-duplicating. No behavioral change is sanctioned.
- If other tracks already violate the `≥ 6.0m` rule, they are pre-existing and out of scope — document/whitelist them rather than silently weakening the Indianapolis assertion.
- Spline is closed (`CatmullRomCurve3(points, true, ...)`, tension 0.5); `t=0` and `t=1` are the same point `(0,0,0)`. Checkpoints are spaced by spline length at race load, so a preserved closed loop keeps 14 checkpoints automatically.

## Non-goals

- No gameplay feature changes, no spline/track-builder API changes, no checkpoint-count changes, no changes to other track definitions unless a regression test proves they are already broken. No demo/attract-mode, physics, or AI changes.

## Success signal

A developer runs `npm test`: the new `src/track/TrackGeometry.test.ts` passes for Indianapolis (min barrier-to-road distance **6.44m** ≥ 6.0m, zero violations in `t∈[0,0.05]`) and reports no newly-failing tracks. `npm run build` is clean. Driving Indianapolis in the game shows a clear road from the start line with no barrier crossing the track, and a full lap executes without barrier contact.
