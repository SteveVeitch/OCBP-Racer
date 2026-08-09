# Deferred Work Ledger

### DW-1: DEMO transition missing from VALID_TRANSITIONS

origin: migrated from legacy ledger ("Resolved"), 2026-08-01
location: src/core/StateMachine.ts:76 (also src/core/StateMachine.test.ts:144)
reason: Filed against story 10-1-p0-critical-tests: MENU's VALID_TRANSITIONS did not list 'DEMO', so the attract-mode transition would be rejected. The bullet notes the fix was applied 2026-07-25 ('DEMO' added to MENU's valid targets in src/core/StateMachine.ts plus MENU→DEMO/DEMO→MENU tests), but the manifest's done flag is false, so triage must re-verify against the code before closing.
status: done 2026-08-01
resolution: already resolved: MENU VALID_TRANSITIONS now lists 'DEMO' at src/core/StateMachine.ts:76 with DEMO->MENU at :85; MENU->DEMO and DEMO->MENU tests at src/core/StateMachine.test.ts:144-153; added by commit 4ca7755 (fix: resolve deferred work items from Epic 10).

### DW-2: transition() return value ignored by existing callers

origin: migrated from legacy ledger ("Resolved"), 2026-08-01
location: src/core/StateMachine.ts:106
reason: Filed against story 10-1-p0-critical-tests: callers ignored transition()'s boolean return, so self-transitions and invalid transitions failed silently. The bullet notes the fix was applied 2026-07-30 (console.warn added inside StateMachine.transition() for both self-transition and invalid-transition failures, benefiting ~100 callers), but the manifest's done flag is false, so triage must re-verify against the code before closing.
status: done 2026-08-01
resolution: already resolved: transition() now emits console.warn for self-transitions at src/core/StateMachine.ts:108 and invalid transitions at :113; added by commit dfac53b (chore: resolve deferred items, finalize Epic 11 tracks, clean build).

### DW-3: Main bloom pass threshold 1.5 disables bloom

origin: migrated from legacy ledger ("Deferred from: code review of SPEC-12-1 (2026-07-30)"), 2026-08-01
location: src/core/Game.ts:368
reason: Pre-existing issue surfaced by code review of SPEC-12-1: main bloom pass threshold is set to 1.5, which disables bloom, while the spec requires 0.85. Not introduced by that story — was present in the original setupPostProcessing. Confirmed still present at src/core/Game.ts:368.
status: done 2026-08-01
resolution: resolved by sweep bundle dw-main-bloom-threshold-fix

### DW-4: Stale speed-delta wall-hit heuristic remains in the test harness

origin: migrated from legacy ledger ("Deferred from: code review of story 12-7 (2026-07-31)"), 2026-08-01
location: src/test-harness.ts (Phase 16)
reason: Stale speed-delta wall-hit heuristic (delta > 15 counts as a wall hit) remained in the diagnostic harness; not the shipped path (removed from Game.ts in 12-7), so low severity. RESOLVED 2026-07-31 by story 12-8: Phase 16 "Wall hits tracked in simulation" rewritten to use WallHitTracker + drainCollisionEvents (shipped path); heuristic block removed; asserts exactly 1 distinct impact.
status: done 2026-07-31
resolution: Resolved by story 12-8 — Phase 16 rewritten to use WallHitTracker + drainCollisionEvents; heuristic block removed; asserts exactly 1 distinct impact. Verified: npm test 243/243, npm run build clean, browser ?test harness 138/138.

## Deferred from: code review of SPEC-12-12-physics-scenario-harness (2026-08-09)

### DW-7: Shipped game does not run physics at 120 Hz

origin: code review of SPEC-12-12-physics-scenario-harness, 2026-08-09
location: src/physics/PhysicsWorld.ts:36-40
reason: `step(_dt)` ignores its dt argument and nothing in src/ assigns `world.timestep`, so Rapier's default (1/60) governs the game solver while the harness forces 1/120. Impulse/force tuning validated at 120 Hz in the harness will behave differently when shipped at 60 Hz — the exact fidelity the gate is meant to protect. Fix belongs to story 12-11 (set `world.timestep = PHYSICS_TIMESTEP` in PhysicsWorld or honor dt). Harness README should note the dependency on that fix landing.
status: deferred

## Deferred from: code review of spec-12-9-fix-indianapolis-barrier (2026-08-01)

### DW-5: TrackGeometry test re-derives builder constants instead of importing them

origin: code review of spec-12-9-fix-indianapolis-barrier, 2026-08-01
location: src/track/TrackGeometry.test.ts:6-11
reason: ROAD_HALF_WIDTH, BARRIER_OFFSET, and BARRIER_DIVISIONS are hand-duplicated in the test ("matches TrackBuilder") instead of imported from a shared source. A future change to roadWidth/barrierOffset/divisions in TrackBuilder.ts would silently desync the regression test. Fixing requires either exporting constants from TrackBuilder.ts (spec marks it READ-ONLY) or creating a shared constants module - scope creep for a bug-fix story.
status: done 2026-08-02
resolution: resolved by sweep bundle dw-track-geometry-test-hardening
decision: 2026-08-02 Export constants from TrackBuilder (lift READ-ONLY) — Add exported ROAD_HALF_WIDTH, BARRIER_OFFSET, and BARRIER_DIVISIONS constants to src/track/TrackBuilder.ts derived from the existing DEFAULT_CONFIG and the divisions * 4 collision subdivision, and import them in src/track/TrackGeometry.test.ts so the regression test derives its geometry from the single source of truth. This is a non-behavioral, test-tightening change that requires renegotiating SPEC-12-9's READ-ONLY constraint on TrackBuilder.ts for this one export. Update the 12-9 story/spec READ-ONLY note to record the lifting decision, then run npm test to confirm the geometry suite stays green.

### DW-6: No dedicated road self-intersection / barrier-vs-barrier proximity test

origin: code review of spec-12-9-fix-indianapolis-barrier, 2026-08-01
location: src/track/TrackGeometry.test.ts
reason: The stadium loop has a tight interior weave; the barrier-point-to-centerline test catches branch pinches by construction (documented design intent) but does not independently assert road-road overlap or opposing-barrier contact. Accepted as the documented approach for story 12-9.
status: done 2026-08-02
resolution: resolved by sweep bundle dw-track-geometry-test-hardening
