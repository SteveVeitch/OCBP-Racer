# Story 12.6: Graphics Quality LOD Compliance

## Status: COMPLETE

## Description
Ensure rain particles and other weather effects respect the graphics quality setting. Low quality should disable rain particles entirely, medium quality should reduce particle count, and high quality should render the full effect.

## Acceptance Criteria

### AC 1: Rain particles check graphicsQuality
- [ ] Rain particle system reads `graphicsQuality` from game settings before emitting
- [ ] Low quality: zero rain particles created or rendered
- [ ] Medium quality: reduced particle count (1000 instead of 3000)
- [ ] High quality: full particle count (3000)
- [ ] Changing quality mid-race updates particle count (or particles are reset on next weather change)

### AC 2: Other effects also gated
- [ ] Tire smoke particles check quality setting (off at Low, reduced at Medium)
- [ ] Bloom post-processing already respects quality setting — verify no regression
- [ ] Shadow map resolution respects quality setting (Low = 512, Medium = 1024, High = 2048)

## Dev Notes

### Files to modify
- `src/rendering/ParticleSystem.ts` — add quality gating to rain and tire smoke
- `src/environment/EnvironmentManager.ts` — gate shadow map resolution by quality
- `src/core/Game.ts` — ensure quality changes propagate to particles

### ParticleSystem rain setup
The rain system likely creates an InstancedMesh with 3000 instances. Gate this:
```typescript
const rainCount = quality === 'low' ? 0 : quality === 'medium' ? 1000 : 3000
if (rainCount > 0) {
  // create rain instances
}
```

### Propagation on quality change
When `graphicsQuality` changes in settings (via pause → settings menu), the particle system needs to be notified. Currently `Game.applySettings()` already handles bloom and pixel ratio. Extend it to update particle counts.

## Verification
- [x] `npm run build` compiles without errors
- [x] `npm test` passes all tests (222/222)

## Files Modified
- `src/rendering/WeatherParticleSystem.ts` — `setQuality()` gates rain drops: Low=0, Medium=1000, High=3000
- `src/rendering/ParticleSystem.ts` — `setQuality()` disables tire smoke at Low quality
- `src/core/Game.ts` — `applyGraphicsQuality()` propagates quality to particle systems, shadow resolution, bloom, pixel ratio
