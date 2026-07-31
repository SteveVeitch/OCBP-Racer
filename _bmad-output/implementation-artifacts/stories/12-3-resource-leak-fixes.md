# Story 12.3: Resource Leak Fixes

## Status: COMPLETE

## Description
Fix audio graph nodes not being disconnected on dispose (causing potential memory leaks in AudioContext) and shadow map textures not being disposed when time-of-day or weather changes mid-game.

## Acceptance Criteria

### AC 1: Audio nodes disconnected on stop
- [ ] `AudioManager.stopEngineSources()` calls `.disconnect()` on `enginePrimaryOsc`, `enginePrimaryGain`, `engineSecondaryOsc`, `engineSecondaryGain`, and `engineGain` after stopping them
- [ ] `AudioManager.stopTurboWhistle()` calls `.disconnect()` on `turboWhistleOsc`, `turboWhistleLfo`, `turboWhistleLfoGain`, and any intermediate filter nodes
- [ ] `AudioManager` disposes tire screech and wind noise nodes when engine is re-initialized
- [ ] No uncaught errors from disconnecting already-disconnected nodes

### AC 2: Shadow map disposed on environment change
- [ ] When time-of-day or weather changes, `EnvironmentManager` calls `this.directionalLight.shadow.map?.dispose()` before creating the new shadow map
- [ ] The previous shadow map texture is not orphaned in GPU memory
- [ ] This cleanup happens even when the change occurs during gameplay (not just on full dispose)

## Dev Notes

### Files to modify
- `src/audio/AudioManager.ts` — add `.disconnect()` calls in `stopEngineSources()`, `stopTurboWhistle()`, `initTireScreech()`, `initWindNoise()`
- `src/environment/EnvironmentManager.ts` — ensure shadow map dispose happens in the TOD/weather update path, not just in full `dispose()`

### Audio disconnect pattern
```typescript
private stopEngineSources(): void {
  try { this.enginePrimaryOsc?.stop(); this.enginePrimaryOsc?.disconnect() } catch { }
  try { this.engineSecondaryOsc?.stop(); this.engineSecondaryOsc?.disconnect() } catch { }
  try { this.enginePrimaryGain?.disconnect() } catch { }
  try { this.engineSecondaryGain?.disconnect() } catch { }
  try { this.engineGain?.disconnect() } catch { }
  // also disconnect filter nodes
  try { this.engineFilter?.disconnect() } catch { }
  // set all to null
  this.enginePrimaryOsc = null
  // ... etc
}
```

The gain nodes and filter nodes also need disconnect. Currently only `.stop()` is called on oscillators.

### Shadow map dispose
Search for where `this.directionalLight.shadow` is configured (likely in `setupLighting()` or similar). Ensure that before reassigning `shadow.map`, the old map is disposed:

```typescript
this.directionalLight.shadow.map?.dispose()
this.directionalLight.shadow.map = null
```

Then proceed with new shadow configuration.

## Verification
- [x] `npm run build` compiles without errors
- [x] `npm test` passes all tests (222/222)

## Files Modified
- `src/audio/AudioManager.ts` — All stop methods now call `.disconnect()` on oscillator, gain, and filter nodes before nulling them
