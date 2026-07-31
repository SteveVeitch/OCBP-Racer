# Story 12.1: Dead Code Removal & Utilities Consolidation

## Status: COMPLETE

## Description
Remove the unused GameLoop.ts file, consolidate duplicated spline closest-point search logic into a shared utility, and strip production-scope debug console.log statements from CarController.

## Acceptance Criteria

### AC 1: GameLoop.ts removed
- [ ] GameLoop.ts is deleted from `src/core/`
- [ ] No remaining file imports from GameLoop.ts
- [ ] `npm run build` passes

### AC 2: Spline closest-point search consolidated
- [ ] AIController's inline closest-point search (lines ~430-461) is replaced with a call to SplinePath.getClosestT()
- [ ] SplinePath.getClosestT() is exported and reused by all consumers
- [ ] No behavioral change in AI steering/target tracking
- [ ] `npm test` passes

### AC 3: Debug logging removed from production path
- [ ] CarController.ts lines 229, 237, 248 gear debug logging is removed
- [ ] Console output during normal racing is clean (test harness is exempt)
- [ ] `npm test` passes

## Dev Notes

### Files to modify
- `src/core/GameLoop.ts` — DELETE
- `src/ai/AIController.ts` — replace closest-point search at ~lines 430-461 with `this.spline.getClosestT(position)`
- `src/physics/CarController.ts` — remove console.warn at lines 229, 237, 248
- `src/track/SplinePath.ts` — verify `getClosestT` is public and exported (already should be)

### AIController closest-point detail
The AIController has a manual search loop:

```
let closestT = 0
let closestDist = Infinity
for (let i = 0; i <= samples; i++) {
  const t = i / samples
  const point = this.spline.getPoint(t)
  const dist = position.distanceToSquared(point)
  if (dist < closestDist) { closestDist = dist; closestT = t }
}
```

This duplicates `SplinePath.getClosestT(position, samples)` which does the same thing. Replace inline call with `this.spline.getClosestT(position)`.

### CarController debug lines
Lines 229, 237, 248 contain:
- Line 229: `console.warn('[GEAR] gear=...')` — gear change info log
- Line 237: `console.warn('[GEAR] UP → ...')` — upshift debug
- Line 248: `console.warn('[GEAR] DOWN → ...')` — downshift debug

These should simply be removed (no replacement needed).

## Verification
- [x] `npm run build` compiles without errors
- [x] `npm test` passes all tests (222/222, +0 over 218 baseline)

## Files Modified
- `src/core/GameLoop.ts` — DELETED (dead code, unused since Game.ts has its own loop)
- `src/core/GameLoop.test.ts` — DELETED (only imported GameLoop, tested dead code)
- `src/ai/AIController.ts` — Replaced inline search in teleportToSpline() with spline.getClosestT()
- `src/core/Game.ts` — Replaced getClosestTrackT() inline search with spline.getClosestT()
- `src/physics/CarController.ts` — Removed 3 console.warn gear debug logs and unused _gearLogTimer field
