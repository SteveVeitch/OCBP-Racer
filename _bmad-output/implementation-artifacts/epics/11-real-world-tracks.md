# Epic 11: Real-World Racing Tracks

## Overview
Replace 5 fictional tracks with approximations of real-world racing circuits while keeping the oval track (Midnight Circuit).

## Motivation
Real-world circuits provide recognizable, prestigious tracks that enhance the racing experience. Players will appreciate driving iconic layouts they know from motorsport.

## Target Tracks

| Track ID | Name | Replaces | Difficulty | Terrain | Distance (km) | Checkpoints |
|----------|------|----------|------------|---------|---------------|-------------|
| midnight-circuit | Midnight Circuit | (kept) | Easy | urban | 0.22 | 8 |
| spa-francorchamps | Spa-Francorchamps | Sunset Boulevard | Medium | coastal | 0.45 | 10 |
| suzuka-circuit | Suzuka Circuit | Thunder Ridge | Hard | mountain | 0.70 | 12 |
| nurburgring | Nürburgring Nordschleife | Typhoon Pass | Hard | mountain | 0.65 | 12 |
| monaco | Circuit de Monaco | Neon District | Expert | urban | 0.55 | 10 |
| indianapolis | Indianapolis Motor Speedway | Iron Circuit | Expert | industrial | 0.85 | 14 |

## Stories

### Story 11.1: Track Data Migration
As a developer,
I want to update TrackDefinitions.ts with real-world circuit data,
So that the game features authentic racing layouts.

**Acceptance Criteria:**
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

### Story 11.2: Track Geometry Accuracy
As a player,
I want tracks that feel like the real circuits,
So that I recognize the layouts from real motorsport.

**Acceptance Criteria:**
- [x] **Spa-Francorchamps**: Control points approximate Eau Rouge, Raidillon, Kemmel Straight, Les Combes, Blanchimont, Bus Stop chicane
- [x] **Suzuka Circuit**: Control points approximate figure-8 layout, S-curves, Degner, Spoon, 130R
- [x] **Nürburgring**: Control points approximate a challenging section with high-speed corners, elevation changes
- [x] **Monaco**: Control points approximate tight street layout, hairpin, tunnel, swimming pool section
- [x] **Indianapolis**: Control points approximate road course section with oval Turn 1-2
- [x] **Track scaling**: Control points scaled by 5-6x for realistic lap times
  - Spa: 6x → 1.75 km, ~45-49s lap
  - Suzuka: 5x → 1.77 km, ~50-56s lap
  - Nürburgring: 5x → 1.72 km, ~52-58s lap
  - Monaco: 6x → 1.23 km, ~52-59s lap
  - Indianapolis: 5x → 2.06 km, ~56-63s lap
- [x] **Midnight Circuit**: Left unchanged as test track (0.26 km, ~5s lap)
- [x] **Ground plane**: Scaled from 400×400 to 3000×3000 to fit larger tracks
- [x] **Fog density**: Reduced from 0.006 to 0.002 for appropriate visibility on 2km tracks
- [x] **Texture tiling**: Adjusted to maintain texel density on larger ground plane

### Story 11.3: Terrain & Environment Updates
As a player,
I want appropriate environments for each circuit,
So that the atmosphere matches the real location.

**Acceptance Criteria:**
- [ ] **Spa**: Dense forest trees, grandstands, Ardennes atmosphere
- [ ] **Suzuka**: Japanese garden elements, cherry blossoms, technical barriers
- [ ] **Nürburgring**: Dense Eifel forest, green hell atmosphere, minimal buildings
- [ ] **Monaco**: Dense urban buildings, harbor area, luxury atmosphere
- [ ] **Indianapolis**: Industrial buildings, grandstands, American speedway feel

### Story 11.4: Difficulty Balancing
As a player,
I want each circuit to match its stated difficulty,
So that the challenge progression feels fair.

**Acceptance Criteria:**
- [ ] Medium tracks: Flowing corners, forgiving runoff areas
- [ ] Hard tracks: Technical sections, elevation changes, less runoff
- [ ] Expert tracks: Tight barriers, no margin for error, complex layouts
- [ ] Test each track with AI on appropriate difficulty settings
- [ ] Verify lap times are reasonable (Medium: 1-2min, Hard: 2-3min, Expert: 3-4min)

## Technical Notes

### Control Point Generation
- Use real circuit maps as reference
- Approximate with Catmull-Rom spline control points
- Maintain track width (12m standard)
- Ensure checkpoints are evenly spaced along the spline

### Track Scaling
- All real-world track control points scaled by 5-6x to achieve 1.0-2.1km lengths
- Target lap times: 40-65s per lap (3-lap race = 2-3 minutes)
- Midnight Circuit left at original scale as test/quick-play track
- Ground plane enlarged to 3000×3000 to accommodate larger track footprints
- Fog density reduced proportionally (0.006 → 0.002) for visible horizon at 2km scale
- Texture repeat adjusted to maintain consistent texel density

### Terrain Type Mapping
- `coastal` → Forest/wooded areas (Spa)
- `mountain` → Technical circuits (Suzuka, Nürburgring)
- `urban` → Street circuits (Monaco)
- `industrial` → Speedway/oval hybrid (Indianapolis)

## Dependencies
- Epic 1: Track System (existing)
- Epic 3: Weather/Time-of-Day (existing)

## Risks
- Control point accuracy may require iteration
- Performance impact from denser environments (Monaco buildings)
- Difficulty balancing may need playtesting

## Definition of Done
- [x] All 5 new tracks functional
- [x] Each track matches real-world layout approximation
- [x] Tracks scaled to 1.0-2.1 km for realistic lap times (40-65s per lap)
- [ ] Appropriate terrain decorations
- [ ] Difficulty levels feel accurate
- [ ] AI can race on all tracks
- [ ] No performance regression
