# Story 11.1: Track Data Migration

## Status: COMPLETE

## Description
Replace fictional track definitions with real-world circuit data in TrackDefinitions.ts.

## Acceptance Criteria
- [x] Replace `sunset-boulevard` definition with `spa-francorchamps`
- [x] Replace `thunder-ridge` definition with `suzuka-circuit`
- [x] Replace `typhoon-pass` definition with `nurburgring`
- [x] Replace `neon-district` definition with `monaco`
- [x] Replace `iron-circuit` definition with `indianapolis`
- [x] Each track has accurate control points approximating the real layout
- [x] Update `id`, `name`, `difficulty`, `distanceKm`, `terrain`, `checkpointCount`
- [x] Set appropriate `defaultTimeOfDay` and `defaultWeather`
- [x] Update `roadColor`, `barrierColor` per terrain type
- [x] Update `buildingDensity`, `streetLightDensity` per terrain
- [x] All tracks use `releaseChannel: 'blue'` except Midnight Circuit (green)

## Files Modified
- `src/track/TrackDefinitions.ts` - Replaced 5 track definitions
- `src/test-harness.ts` - Updated track ID references
- `src/core/StateMachine.test.ts` - Updated track ID reference

## Verification
- [x] TypeScript compiles without errors
- [x] All 214 unit tests pass
