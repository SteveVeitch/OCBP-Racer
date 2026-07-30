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
