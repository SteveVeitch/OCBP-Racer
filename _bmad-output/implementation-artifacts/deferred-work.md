# Deferred Work Ledger

## Resolved

- [x] **DEMO transition missing from VALID_TRANSITIONS** (resolved 2026-07-25)
  - Source: `_bmad-output/implementation-artifacts/stories/10-1-p0-critical-tests.md`
  - Fix: Added `'DEMO'` to MENU's valid targets in `src/core/StateMachine.ts`
  - Tests: Added MENU→DEMO and DEMO→MENU transition tests in `StateMachine.test.ts`

## Open

- [ ] **transition() return value ignored by existing callers**
  - Source: `_bmad-output/implementation-artifacts/stories/10-1-p0-critical-tests.md`
  - Detail: ~100 callers in `Game.ts`, `UIManager.ts`, `test-harness.ts` use void-style calls
  - Decision needed: Should callers check return value and handle failure gracefully, or is silent failure acceptable for existing code paths?
