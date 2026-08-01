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
