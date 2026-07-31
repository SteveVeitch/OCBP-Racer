# Deferred Work Ledger

## Resolved

- [x] **DEMO transition missing from VALID_TRANSITIONS** (resolved 2026-07-25)
  - Source: `_bmad-output/implementation-artifacts/stories/10-1-p0-critical-tests.md`
  - Fix: Added `'DEMO'` to MENU's valid targets in `src/core/StateMachine.ts`
  - Tests: Added MENU→DEMO and DEMO→MENU transition tests in `StateMachine.test.ts`

## Resolved

- [x] **transition() return value ignored by existing callers** (resolved 2026-07-30)
  - Source: `_bmad-output/implementation-artifacts/stories/10-1-p0-critical-tests.md`
  - Fix: Added `console.warn` inside `StateMachine.transition()` for both self-transition and invalid-transition failures — all ~100 callers now benefit from diagnostic logging without needing individual checks.

## Deferred from: code review of SPEC-12-1 (2026-07-30)

- Main bloom pass threshold 1.5 disables bloom [Game.ts:300] — pre-existing issue, threshold should be 0.85 per spec. Not introduced by this story (was present in original `setupPostProcessing`).

## Deferred from: code review of story 12-7 (2026-07-31)

- [x] ~~Stale speed-delta wall-hit heuristic remains in the test harness [src/test-harness.ts:889-896] — `delta > 15` counts as a wall hit in the diagnostic harness. Not the shipped path (removed from Game.ts in 12-7), so low severity; left for a future harness cleanup.~~ **RESOLVED 2026-07-31** by story 12-8: Phase 16 "Wall hits tracked in simulation" rewritten to use `WallHitTracker` + `drainCollisionEvents` (shipped path); heuristic block removed; asserts exactly 1 distinct impact. Verified: `npm test` 243/243, `npm run build` clean, browser `?test` harness 138/138.
