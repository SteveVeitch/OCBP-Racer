# Story 12.4: Input & Controls Bug Fixes

## Status: COMPLETE

## Description
Fix two input system bugs: the steer sensitivity slider produces no effective change due to a defective formula, and the Escape key is bound to both Pause and Back actions causing ambiguity.

## Acceptance Criteria

### AC 1: Steer sensitivity works across full 0-2 range
- [ ] Steer sensitivity 0.0 produces a very steep exponent curve (minimal sensitivity at low input values)
- [ ] Steer sensitivity 1.0 produces the default non-linear curve (original STEER_EXPONENT = 1.4 or equivalent feel)
- [ ] Steer sensitivity 2.0 produces a near-linear curve (maximum sensitivity at low input values)
- [ ] Changing the slider immediately affects steering feel
- [ ] The formula correctly maps the 0-2 input range without clamping to 1.0

### AC 2: Escape key binding conflict resolved
- [ ] Escape is unambiguously assigned as either Pause or Back, not both
- [ ] If Escape is kept for Pause (in-race), Back uses a different key (or Escape only acts as Back when in menu screens)
- [ ] Keyboard rebinding UI correctly shows distinct keys for Pause and Back
- [ ] `npm test` passes

## Dev Notes

### Files to modify
- `src/input/InputManager.ts` — fix `setSteerSensitivity()` formula and resolve Escape binding conflict

### Current steer sensitivity formula (broken)
```typescript
setSteerSensitivity(sensitivity: number): void {
  this.STEER_EXPONENT = 1.0 + (1 - Math.max(0, Math.min(1, sensitivity))) * 1.0
}
```
Problems:
1. `Math.min(1, sensitivity)` clamps values > 1 to 1
2. When sensitivity = 1.0: exponent = 1.0 + (1-1) * 1.0 = 1.0 (linear — no curve)
3. The default exponent should be 1.4 (the constructor default)

Proposed fix:
```typescript
setSteerSensitivity(sensitivity: number): void {
  // Map 0-2 range to exponent 2.0-0.8
  // 0 = very steep (2.0) = less sensitive
  // 1 = default (1.4)
  // 2 = near linear (0.8) = more sensitive
  const clamped = Math.max(0, Math.min(2, sensitivity))
  this.STEER_EXPONENT = 2.0 - clamped * 0.6
}
```

### Escape binding resolution
Current: both `pause: ['Escape']` and `back: ['Escape']` in DEFAULT_KEY_BINDINGS.

Options:
1. Remove Escape from `back` — Back uses different keys (or none by default, relying on menu-specific back navigation)
2. Keep Escape in `back` but remove from `pause` — Pause only uses Start/menu button
3. Contextual: in race, Escape = Pause; in menus, Escape = Back

Recommended: Option 3 — handle contextual priority in the input state resolver. When `currentState` is RACING or COUNTDOWN, Escape maps to Pause. Otherwise, Escape maps to Back.

## Verification
- [x] `npm run build` compiles without errors
- [x] `npm test` passes all tests (222/222)

## Files Modified
- `src/input/InputManager.ts` — Fixed steer sensitivity formula (0-2 range maps to exponent 2.0-0.8); changed Escape dual-binding: Back now uses Backspace
