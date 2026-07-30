---
area: process
status: active
---

# Code Review Checklist

This checklist is used by `bmad-code-review` and manual reviews. Each item must be verified before marking a review as `pass`.

## Spec Audit

- [ ] **ACs match implementation** — Every acceptance criterion from the story spec has a corresponding behavior in the code. Search for spec-drift (behaviors that differ from the written ACs).
- [ ] **Spec numbers match** — Test descriptions include the AC/story ID tag (e.g., `CarController (10-2-UNIT-01)`) and that tag references a real AC in the spec.

## Edge Cases

- [ ] **NaN guard** — Physics ticks check for NaN in car position/velocity and reset.
- [ ] **Empty/null states** — Handles missing localStorage keys, absent gamepad, zero-length leaderboard, unloaded assets.
- [ ] **Boundary values** — Input clamping (throttle 0–1, slider ranges), timer overflow, lap counter wrap.

## Correctness

- [ ] **State machine transitions** — All new transitions are in `VALID_TRANSITIONS`. `transition()` return value is checked where the caller depends on the new state.
- [ ] **Input buffering** — Stale inputs are cleared on pause/resume, state transitions, and tab visibility changes.
- [ ] **Resource cleanup** — New `Object3D`, `Geometry`, `Material`, `Texture`, or `RigidBody` is disposed on cleanup/dispose paths.

## Quality

- [ ] **No comments in code** — Logic is self-documenting. Explanatory comments are only added when the user explicitly asks.
- [ ] **No console.log** — Use `console.warn` (recoverable) or `console.error` (fatal). Test harness uses `log()` / `logError()`.
- [ ] **Conventional commit** — Message uses `feat:`, `fix:`, `chore:`, `refactor:`, or `test:` prefix.
- [ ] **Build + tests pass** — `npm run build` and `npm test` both pass before push.
