---
title: 'DW-5+DW-6: Track geometry test hardening — shared builder constants and direct weave assertions'
type: 'refactor'
created: '2026-08-02'
status: 'done'
baseline_revision: cbaaa239af7c0de7481e8cecad46302cc829e9b7
review_loop_iteration: 1
followup_review_recommended: false
context: []
warnings: []
---

<intent-contract>

## Intent

**Problem:** `src/track/TrackGeometry.test.ts` hand-duplicates the builder's geometry constants (`ROAD_HALF_WIDTH`, `BARRIER_OFFSET`, `BARRIER_DIVISIONS`) so a future change to `roadWidth`/`barrierOffset`/`divisions` in `TrackBuilder.ts` would silently desync the regression test; and the stadium loop's tight interior weave is guarded only indirectly by the barrier-point-to-centerline test, with no independent road self-overlap or opposing-barrier clearance assertion.

**Approach:** Export the geometry constants from `src/track/TrackBuilder.ts` (derived from `DEFAULT_CONFIG` and the `divisions * 4` collision subdivision) and import them in the test so it derives its geometry from the single source of truth. Add three dedicated weave assertions: cross-branch road centerlines stay ≥ `ROAD_WIDTH` apart, opposing barriers stay ≥ `ROAD_WIDTH` from cross-branch centerlines, and a road-fold guard asserting the minimum osculating (curvature) radius stays ≥ `ROAD_HALF_WIDTH`. Record the SPEC-12-9 READ-ONLY lift on `TrackBuilder.ts` for these exports (DW-5 decision 2026-08-02, `.bmad-loop/decisions.json`, effect: build). Non-behavioral, confined to `src/track`. The fold guard was added during review (iteration 1) after the adversarial review empirically showed Indianapolis genuinely folds (see Review Triage Log).

## Boundaries & Constraints

**Always:**
- `TrackBuilder.ts` gains only these exports: `ROAD_HALF_WIDTH`, `BARRIER_OFFSET`, `BARRIER_DIVISIONS`, plus module-internal `TRACK_DIVISIONS = 200` and `BARRIER_DIVISION_FACTOR = 4` referenced by `buildTrack`'s default `divisions` and `createBarrierCollision` — value-identical, non-behavioral extraction.
- `TrackGeometry.test.ts` imports the constants from `./TrackBuilder`; no hand-duplicated geometry literals remain.
- The three new assertions are all-tracks whitelist tests pinning the current known-bad set exactly: road overlap fails `drag-strip:7.52`, `monaco:0.15`; barrier intrusion fails `drag-strip:1.38`, `monaco:0.01`; road fold fails `drag-strip:0.04`, `indianapolis:4.53`. Indianapolis passes both weave assertions (centerline 16.31m, barrier 12.11m — both ≥ 12) but is pinned in the fold test because its closing-chain hairpin curves tighter than a road half-width.
- Cross-branch vs local separation uses `MIN_ARC_SEPARATION = ROAD_WIDTH * π/2 ≈ 18.8496m` of closed-loop arc; segments closer in arc are treated as local (adjacent-corner chords and tight hairpins) and excluded from the two weave assertions. The weave minimum alone cannot separate legal corners from genuine folds (see Design Notes), so the fold guard is the direct complement.
- Weave helpers guard against vacuous passes (throw if no eligible pairs), refine on a circular (wrap-around) window, and measure horizontal (`Math.hypot(x, z)`) distances so hilly tracks such as nurburgring (control-point y up to 6.0) cannot mask a horizontal overlap with vertical separation.
- 12-9 spec and story READ-ONLY notes updated to record the lift.
- Do NOT edit `_bmad-output/implementation-artifacts/deferred-work.md`; the orchestrator records resolution.

**Block If:** None.

**Never:**
- No behavioral change to `TrackBuilder.ts` — constant extraction only; `roadWidth`/`barrierOffset`/`divisions` values unchanged.
- Do not change any track `controlPoints`, `distanceKm`, or the thresholds of the existing 3 geometry tests (6.0m centerline clearance, start band, all-tracks guard).
- Do not add dependencies or change the vitest/build config.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| ROAD_OVERLAP | each track's closed spline, centerline sampled at 2000 divisions, cross-branch pairs only (arc sep ≥ 18.85m) | min pair horizontal distance recorded; assert `min ≥ ROAD_WIDTH` | failures pinned to drag-strip:7.52, monaco:0.15 |
| BARRIER_INTRUSION | each track's barriers (800 samples per side, offset 6.5m) vs cross-branch centerlines | min barrier-to-centerline distance recorded (2000-grid coarse + circular-window local refinement); assert `min ≥ ROAD_WIDTH` | failures pinned to drag-strip:1.38, monaco:0.01 |
| SELF_FOLD | each track's closed spline, 8000 osculating-circle samples | min circumradius over all consecutive triples; assert `min ≥ ROAD_HALF_WIDTH` | failures pinned to drag-strip:0.04, indianapolis:4.53 |
| LOCAL_TIGHT_CORNER | indy hairpin t≈0.950 (arcSep 2.1m), drag-strip own pair | excluded from weave assertions (arcSep < MIN_ARC_SEPARATION); caught by SELF_FOLD (indy min radius 4.53 < 6) | no false positive in weave; fold guard flags genuinely over-tight corners |
| VACUOUS_PASS | track so short that total arc ≤ 2 × MIN_ARC_SEPARATION | no eligible cross-branch pair exists; helper throws instead of returning Infinity | loud failure rather than silent green |
| WRAP_AROUND | true min straddles the t=0/1 splice or lies outside `bestK ± 0.5` grid indices | refinement samples a circular `±0.5` grid-spacing window via `% 1` | minimum found at any splice-adjacent location |
| VERTICAL_DISTANCE | hilly track (nurburgring control-point y up to 6.0) | overlap/intrusion distances are horizontal-only (`Math.hypot(x, z)`) | hill height cannot mask a horizontal road overlap |
| SPLICE | closed-loop t=0 / t=1 adjacency | arc separation is circular, so splice-adjacent samples are local | no false positive |

</intent-contract>

## Code Map

- `src/track/TrackBuilder.ts` -- owns `DEFAULT_CONFIG`, `buildTrack` (default `divisions`), `createBarrierCollision` (`divisions * 4`); gains the exported geometry constants
- `src/track/TrackGeometry.test.ts` -- imports the constants; adds `buildCumArc`/`arcAt`/`findRoadOverlapMin`/`findOpposingBarrierIntrusionMin`/`findMinCurvatureRadius` helpers and three all-tracks whitelist tests
- `_bmad-output/specs/spec-12-9-fix-indianapolis-barrier/SPEC.md` -- READ-ONLY constraint line (line 36) gets the lift note
- `_bmad-output/implementation-artifacts/stories/12-9-fix-indianapolis-barrier.md` -- READ-ONLY files section (line 114, `TrackBuilder.ts` bullet) gets the lift note

## Tasks & Acceptance

**Execution:**
- [x] `src/track/TrackBuilder.ts` -- export `ROAD_HALF_WIDTH`, `BARRIER_OFFSET`, `BARRIER_DIVISIONS`; add `TRACK_DIVISIONS`/`BARRIER_DIVISION_FACTOR` and reference them in `buildTrack` and `createBarrierCollision` -- single source of truth, value-identical
- [x] `src/track/TrackGeometry.test.ts` -- replace hand-duplicated literals with imported constants; add cross-branch road-overlap and opposing-barrier weave tests with exact whitelists -- direct weave regression guards
- [x] `src/track/TrackGeometry.test.ts` -- add road-fold test (`findMinCurvatureRadius` ≥ `ROAD_HALF_WIDTH`, whitelist `drag-strip:0.04, indianapolis:4.53`) plus vacuous-pass, wrap-around-refinement, and horizontal-distance guards -- closes the review-iteration-1 fold finding
- [x] `_bmad-output/specs/spec-12-9-fix-indianapolis-barrier/SPEC.md` -- add READ-ONLY lift note -- record the DW-5 decision
- [x] `_bmad-output/implementation-artifacts/stories/12-9-fix-indianapolis-barrier.md` -- add READ-ONLY lift note -- record the DW-5 decision

**Acceptance Criteria:**
- Given the geometry test suite runs, when the constants are imported from `TrackBuilder`, then `TrackGeometry.test.ts` derives its geometry from the single source of truth and all 6 tests pass.
- Given all tracks are measured, when cross-branch centerline pairs are checked, then no track measures below `ROAD_WIDTH` except the pinned whitelist `drag-strip:7.52, monaco:0.15`.
- Given all tracks are measured, when barrier-to-cross-branch-centerline distance is checked, then no track measures below `ROAD_WIDTH` except the pinned whitelist `drag-strip:1.38, monaco:0.01`.
- Given all tracks are measured, when the minimum osculating radius is checked, then no track measures below `ROAD_HALF_WIDTH` except the pinned whitelist `drag-strip:0.04, indianapolis:4.53`.
- Given the full suite, when `npm test` runs, then 254 tests pass; when `npm run build` runs, then it is clean.
- Given the 12-9 artifacts, when READ-ONLY notes are inspected, then both the spec and the story record the lift of the `TrackBuilder.ts` READ-ONLY constraint for these exports.

## Spec Change Log

- **2026-08-02 r0** -- initial spec (draft → ready-for-dev → in-progress → in-review); implementation of the 4 base tasks; baseline captured at `cbaaa239af7c0de7481e8cecad46302cc829e9b7`; 5/5 geometry tests, 253/253 suite, clean build.
- **2026-08-02 r1** -- review iteration 1. Adversarial + edge-case review (findings below). Added the SELF_FOLD guard (`findMinCurvatureRadius` ≥ `ROAD_HALF_WIDTH`, whitelist `drag-strip:0.04, indianapolis:4.53`), made weave refinement circular (wrap-around `% 1` window), made both weave helpers throw on a vacuous no-pair state instead of returning `Infinity`, and switched weave distances to horizontal-only (`Math.hypot(x, z)`). 6/6 geometry tests, 254/254 suite, clean build.

## Review Triage Log

- **2026-08-02 r1 Blind Hunter (adversarial-general), CRITICAL -- FIXED.** Indianapolis genuinely folds: its closing-chain approach leg (`t∈[0.90,0.945]`) and leave leg (`t∈[0.955,1.0]`) are only **5.31m** apart; the `MIN_ARC_SEPARATION` exclusion (≈18.85m) masks that fold, so the two weave assertions pass indy despite the self-overlap. Empirically confirmed: true cross-branch min for indy at small exclusion (0.5m) is 0.500 at `t1=0.9795, t2=0.9800`; indy min osculating radius is **4.53m** at `t=0.9499` (< `ROAD_HALF_WIDTH` 6). An exclusion sweep showed legal tracks' weave minima track the exclusion value at every setting (adjacent-corner chords), so no single arc bubble separates legal corners from folds. Resolution: added the direct SELF_FOLD test (min osculating radius ≥ `ROAD_HALF_WIDTH`), which catches indy (4.53) and drag-strip (0.04) while all other tracks pass (midnight 11.66, spa 60.03, suzuka 16.14, nurburgring 22.66, monaco 6.91). The original Design-Notes justification for the exclusion was therefore corrected (it masks indy's genuine fold, not only legitimate local pairs).
- **2026-08-02 r1 Edge Case Hunter, MEDIUM (vertical distance) -- FIXED.** `findRoadOverlapMin` used `distanceTo` (3D), so a hilly track (nurburgring control-point y up to 6.0) could hide a horizontal overlap behind vertical separation. Resolution: both weave helpers now measure `Math.hypot(x, z)`.
- **2026-08-02 r1 Edge Case Hunter, MEDIUM (vacuous pass) -- FIXED.** If a track's total arc is ≤ 2 × `MIN_ARC_SEPARATION` no eligible pair exists and both helpers returned `Infinity`, making the assertions pass vacuously. Resolution: both helpers throw a loud error instead.
- **2026-08-02 r1 Edge Case Hunter, MEDIUM (refinement window) -- FIXED.** The barrier refinement clamped `bestK ± 0.5` with `Math.min/max`, so a true minimum straddling the t=0/1 splice or just outside the window was missed (indy's weave margin is only ~0.11m). Resolution: refinement now samples a circular `±0.5` grid-spacing window via `(t + 1) % 1`.
- **2026-08-02 r1 Edge Case Hunter, LOW (grid-only road helper) -- DEFERRED.** `findRoadOverlapMin` has no local refinement and therefore over-estimates the true continuous minimum. Both pinned values (drag-strip 7.52, monaco 0.15) are far below the 12m threshold, so the over-estimate cannot flip any pass/fail outcome; kept grid-only to avoid re-measuring whitelist values. Revisit if a future track nears the 12m boundary.

## Design Notes

`MIN_ARC_SEPARATION = ROAD_WIDTH * π/2`: the arc length over which a minimum-radius (`ROAD_WIDTH/2`) corner closes its chord to exactly `ROAD_WIDTH`. The two weave assertions restrict themselves to widely arc-separated sample pairs so that locally-adjacent road is not compared against itself; this lets Indianapolis pass both weave assertions (its start-straight vs closing-chain approach measures centerline 16.31m and barrier 12.11m, both ≥ 12).

The weave minimum is *not* by itself a complete overlap detector: an exclusion sweep shows that for the legal tracks the weave minimum tracks the exclusion value at every setting (the nearest widely-separated pair is always an adjacent-corner chord whose distance ≈ arc separation), while a genuinely folding track can hide a cross-branch overlap inside a small arc span (Indianapolis' approach vs leave legs are 5.31m apart over ~0.05 of its arc). The direct complement is the SELF_FOLD guard: minimum osculating radius ≥ `ROAD_HALF_WIDTH`. When the centerline curves tighter than half a road width, the road surface folds back onto itself; measured radii are drag-strip 0.04 (t≈0.778), indianapolis 4.53 (t≈0.950), monaco 6.91, midnight 11.66, suzuka 16.14, nurburgring 22.66, spa 60.03 — so exactly the two known-bad tracks fail the 6m threshold.

The barrier metric uses a two-stage closest-point search (2000-sample coarse grid, then a 2000-substep refinement over a circular `±0.5` grid-spacing window centered on the coarse candidate, wrapping past the t=0/1 splice) so the ≥ road-width assertion reflects the true continuous minimum rather than a discrete-sampling overestimate — important because Indianapolis clears the 12m threshold by only ~0.11m. Both weave helpers throw rather than return `Infinity` when no eligible pair exists (track arc ≤ 2 × `MIN_ARC_SEPARATION`), and measure horizontal-only distances so hill height on nurburgring cannot mask a true overlap.

## Verification

**Commands:**
- `npx vitest run src/track/TrackGeometry.test.ts` -- expected: 6/6 pass
- `npm test` -- expected: 254/254 pass across 20 files
- `npm run build` -- expected: tsc + vite clean

## Auto Run Result

Status: done

Blocking condition: none

Bundle `track-geometry-test-hardening` (DW-5, DW-6) delivered. `TrackBuilder.ts` gained value-identical exported geometry constants (`ROAD_HALF_WIDTH`, `BARRIER_OFFSET`, `BARRIER_DIVISIONS`) now imported by `TrackGeometry.test.ts`; three all-tracks whitelist tests added (road overlap `drag-strip:7.52, monaco:0.15`; barrier intrusion `drag-strip:1.38, monaco:0.01`; road fold `drag-strip:0.04, indianapolis:4.53`) plus vacuous-pass throws, circular wrap-around refinement, and horizontal-only distance guards. Review iteration 1 closed a CRITICAL: Indianapolis' closing-chain fold (min radius 4.53m < 6m half-width) is now caught by the SELF_FOLD guard. SPEC-12-9 READ-ONLY lift recorded in both spec and story. Verified: 6/6 geometry tests, 254/254 full suite, clean `npm run build`.
