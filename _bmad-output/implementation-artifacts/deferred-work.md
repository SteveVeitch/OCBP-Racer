# Deferred Work Ledger

- source_spec: `_bmad-output/implementation-artifacts/stories/10-1-p0-critical-tests.md`
  summary: No MENU → DEMO transition in VALID_TRANSITIONS map — demo mode activation likely bypasses state machine
  evidence: DEMO state exists in the map with `DEMO: ['MENU']` as an exit, but no state has DEMO as a valid target

- source_spec: `_bmad-output/implementation-artifacts/stories/10-1-p0-critical-tests.md`
  summary: transition() now returns boolean but existing callers do not check the return value
  evidence: All existing callers use void-style calls like `sm.transition('CAR_SELECT')` without capturing the result
