# Story 11.2: Track Geometry Accuracy

## Status: COMPLETE

## Description
Refine control points for each circuit to better approximate real-world layouts.

## Acceptance Criteria
- [x] **Spa-Francorchamps**: Control points approximate Eau Rouge, Raidillon, Kemmel Straight, Les Combes, Blanchimont, Bus Stop chicane
- [x] **Suzuka Circuit**: Control points approximate figure-8 layout, S-curves, Degner, Spoon, 130R
- [x] **Nürburgring**: Control points approximate a challenging section with high-speed corners, elevation changes
- [x] **Monaco**: Control points approximate tight street layout, hairpin, tunnel, swimming pool section
- [x] **Indianapolis**: Control points approximate road course section with oval Turn 1-2

## Files Modified
- `src/track/TrackDefinitions.ts` - Refined control points for all 5 circuits

## Verification
- [x] TypeScript compiles without errors
- [x] All 214 unit tests pass
