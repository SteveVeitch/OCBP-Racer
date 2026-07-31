# Story 12.5: Game Logic Bug Fixes

## Status: COMPLETE

## Description
Improve wall hit detection to use physics collision sensor data in addition to the current speed-delta-only heuristic, reducing false positives from non-collision slowdowns (e.g., braking into corners, off-track grass).

## Acceptance Criteria

### AC 1: Wall hit detection uses collision sensor
- [ ] The game listens for Rapier.js collision events on barrier colliders
- [ ] When player car collides with a barrier, a wall hit is registered directly from the collision event
- [ ] The speed-delta heuristic is retained as a fallback for edge cases (e.g., glancing blows the physics sensor might miss)
- [ ] Wall hit count does not regress for obvious collision events

### AC 2: False positive reduction
- [ ] Braking hard into a corner does not trigger a wall hit
- [ ] Driving onto grass/off-track terrain does not trigger a wall hit
- [ ] Normal racing contact with other AI cars does not trigger wall hits (only barrier collisions count)
- [ ] The existing wall hit test coverage in `RaceDetectionLogic.test.ts` continues to pass

## Dev Notes

### Files to modify
- `src/core/Game.ts` — integrate collision event listener into wall hit detection
- `src/physics/PhysicsWorld.ts` — expose collision event stream or provide barrier collision callback
- `src/core/RaceDetectionLogic.test.ts` — update tests to cover new collision-based detection

### Current wall hit logic (Game.ts ~line 1124)
```typescript
if (this.raceData.wallHitCooldown <= 0 && this.raceData.lastSpeed > 5 && speedDelta > 20) {
  this.raceData.wallHits++
  this.raceData.wallHitCooldown = 0.5
}
```
This only uses `speedDelta > 20 km/h` which catches sudden deceleration events. It can false-positive when:
- Player brakes hard from high speed
- Car loses traction on off-road surfaces
- Car hits another car

### Rapier collision events
Rapier provides `World.addEventListener('collision', ...)` events. The PhysicsWorld or Game can register a listener for collision events between the player car rigid body and barrier colliders. Barriers are static rigid bodies; their collision groups should be identifiable.

Pattern:
```typescript
this.world.addEventListener('collision', (event) => {
  if (event.collider1 === this.playerCollider || event.collider2 === this.playerCollider) {
    const otherCollider = event.collider1 === this.playerCollider ? event.collider2 : event.collider1
    if (this.isBarrierCollider(otherCollider)) {
      this.registerWallHit()
    }
  }
})
```

## Verification
- [x] `npm run build` compiles without errors
- [x] `npm test` passes all tests (222/222)

## Files Modified
- `src/track/TrackBuilder.ts` — Expose barrier rigid bodies from buildTrack()
- `src/track/Track.ts` — Return barrier bodies from build()
- `src/core/Game.ts` — Add collision EventQueue, process barrier collision events for wall hits
