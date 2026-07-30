# Story 12.1: Diagnose and Fix Startup Hitch on High Graphics

Status: done

## Story

As a **player**,
I want **the race to start smoothly without a 2–5 second choppy framerate drop on High graphics quality**,
so that **the game feels responsive and polished on high-end PCs**.

## Acceptance Criteria

1. **No startup hitch on High** — After countdown reaches GO!, framerate does not drop below 50 FPS on a test machine matching Steve's spec (i9-12900KF, RTX 3080 Ti, 1440p, High preset).
2. **Per-race consistency** — The improvement holds on the 2nd, 3rd, and subsequent races without accumulating cost.
3. **Larger tracks not worse** — The startup framerate on complex tracks (Nürburgring, Spa, Iron Circuit) is no worse than simple tracks (Drag Strip, Midnight Circuit).
4. **Low/Medium presets unaffected** — Changes do not regress performance on Low or Medium presets.
5. **FPS target** — High preset maintains 55–60 FPS during steady-state racing (after startup settles) on Steve's machine.
6. **No visible quality regression** — Bloom, shadows, HDR, and particle effects remain visually comparable to the current High preset.

## Tasks / Subtasks

- [ ] **Investigate: Profile race start to confirm bottleneck order** (AC: 1)
  - Add frame timing instrumentation around startRace() sections
  - Confirm which operation(s) cause the 2–5 second hitch
- [ ] **Optimize: Deferred / lazy car creation** (AC: 1, 2)
  - Defer GLTF material tinting and wheel extraction to idle frames after race start
  - Or pool and reuse car meshes between races instead of destroy+recreate
- [ ] **Optimize: Street light PointLight culling** (AC: 1, 3)
  - Replace per-light PointLights with a single pooled light or threshold-based activation
  - Only enable PointLights for lights within draw distance of the player
- [ ] **Optimize: Decoration geometry reuse** (AC: 1, 3)
  - Share geometry instances (BoxGeometry, CylinderGeometry) across decorations
  - Use InstancedMesh where feasible (trees, rocks, lamp posts)
- [ ] **Optimize: Shadow map resolution tied to quality** (AC: 5, 6)
  - Reduce shadow map from 2048×2048 on Medium (1024) and Low (512)
  - Keep 2048×2048 only on High
- [ ] **Fix: Preview scene bloom not respecting quality setting** (AC: 4)
  - Connect preview composer bloom strength/resolution to `applyGraphicsQuality()`
- [ ] **Add per-race timing instrumentation** (AC: 2)
  - Log or expose startRace() section durations for future profiling

### Review Findings

- [x] [Review][Patch] Cached geometries disposed in `clearDecorations` without invalidating `geomCache` [EnvironmentManager.ts:423-455] — `clearDecorations()` calls `child.geometry.dispose()` on all decoration meshes, some of which use geometries from `geomCache`. After disposal, the cache still holds references to disposed geometries. On next track load, `getOrCreateGeom()` returns stale disposed geometry, causing WebGL errors. Fix: call `this.clearGeomCache()` at end of `clearDecorations()`.
- [x] [Review][Patch] Low-quality street light leaks 1 PointLight [Game.ts:449] — When `lightMul = 0` (low quality), `lightCount = 0` and `lightStep = count`. The guard `i >= Math.floor(nextLightIdx)` evaluates true at i=0 (0 >= 0), always creating one PointLight. Fix: add `lightCount > 0 &&` to the guard.
- [x] [Review][Patch] Preview bloom threshold 1.5 disables bloom entirely [Game.ts:710] — Preview bloom pass created with threshold=1.5 via constructor, and `applyGraphicsQuality()` sets threshold=1.5 for all quality levels. Standard rendering produces luminance in [0,1], so threshold 1.5 means bloom never activates. Fix: change threshold to 0.85 to match spec.
- [x] [Review][Defer] Main bloom pass threshold 1.5 likely disables bloom [Game.ts:300] — pre-existing issue, same root cause as preview bloom (threshold=1.5 should be 0.85). Not introduced by this story.

## Dev Notes

### Root Cause Hypothesis

The 2–5 second choppiness at race start on High is likely a composite of:

1. **Synchronous CPU work** — `startRace()` runs 4× GLTF deep-clone + traverse + material clone + wheel extraction (cars), plus full track geometry rebuild, decorations, and street lights — all on the main thread with no yielding. This blocks the frame budget for 50–200ms and starves the GPU.

2. **GPU warm-up overhead** — After the scene geometry changes (new meshes added), the GPU must:
   - Rebuild acceleration structures (BVH for ray tracing / frustum culling)
   - Recompile shader variants if new material combinations appear
   - Re-render shadow maps (2048×2048 for directional light)
   - First-frame bloom at full resolution

3. **PointLight cost** — Up to 50 `PointLight` objects at night cause heavy per-fragment lighting calculations in forward rendering. Three.js default forward renderer lights each mesh per-light.

### Bottleneck Priority Order (estimated)

| Priority | Area | Est. Impact | File:Line |
|----------|------|-------------|-----------|
| P0 | 4× GLTF deep-clone + traverse + material clone | ~40–80ms each = 160–320ms total sync | `CarFactory.ts:374–432` |
| P0 | Track rebuild (road mesh + barriers + barrier colliders) | ~50–150ms | `Game.ts:477–483` |
| P1 | Street light creation (up to 50 Groups + PointLights) | ~30–80ms | `Game.ts:392–433` |
| P1 | Decoration mesh creation (30–50 unique meshes) | ~20–60ms | `EnvironmentManager.ts:421–560` |
| P2 | Full-res UnrealBloomPass on High | ~2–5ms per frame after startup | `Game.ts:366–370` |
| P2 | Shadow map always 2048×2048 regardless of quality | ~1–3ms per frame | `EnvironmentManager.ts:223–224` |
| P3 | Preview scene bloom unaffected by quality setting | ~2–3ms per frame in preview | `Game.ts:650–656` |

### Why This Happens Every Race (not just first)

- GLTF models are **cloned from cache** each race — the deep clone happens every time
- Track, decorations, street lights are all **rebuilt from scratch** each race
- The MiniMap is **destroyed and recreated** each race
- No pooling or recycling of any game entities exists in the current architecture

### Key Architecture Invariants to Preserve

- **No async/await in the race start path** — must not introduce latency between countdown and movement
- **NaN guard in car physics** must remain active
- **HTML/CSS overlay UI** must not be affected by GPU changes
- **Gamepad + keyboard OR logic** must remain intact
- **Settings in localStorage** persists must continue to work

### Files to Modify

| File | What to Change |
|------|----------------|
| `src/core/Game.ts` | `startRace()`, `clearRaceEntities()`, `addStreetLights()`, `setupPostProcessing()` |
| `src/cars/CarFactory.ts` | `createCarMesh()`, possibly add mesh pooling or deferred tinting |
| `src/environment/EnvironmentManager.ts` | Decoration geometry reuse, shadow map resolution |
| `src/core/StateMachine.ts` | Add `shadowQuality` or integrate with existing `graphicsQuality` |

### Testing Standards

- All existing 218 tests must continue to pass
- No new mocking of Three.js or Rapier
- Test timing-sensitive paths with `vi.useFakeTimers()` where needed
- Frame timing tests can use wall-clock assertions with generous tolerances

### References

- [Source: src/core/Game.ts#L467-L576] — `startRace()` full code path
- [Source: src/core/Game.ts#L350-L373] — `applyGraphicsQuality()` bloom presets
- [Source: src/cars/CarFactory.ts#L374-L432] — `createCarMesh()` GLTF clone path
- [Source: src/cars/CarFactory.ts#L434-L474] — `wrapGLTFWheels()` extraction
- [Source: src/environment/EnvironmentManager.ts#L298-L325] — `applyTimeOfDay()`
- [Source: src/environment/EnvironmentManager.ts#L421-L560] — decoration creation
- [Source: src/environment/EnvironmentManager.ts#L223-L224] — shadow map 2048×2048
- [Source: src/core/Game.ts#L650-L656] — preview scene 2nd bloom pass

## Dev Agent Record

### Agent Model Used

Big Pickle (opencode/big-pickle)

### Completion Notes List

- Story created from user interview: i9-12900KF + RTX 3080 Ti, High preset, 2–5 sec choppiness after GO! every race, worse on complex tracks, no frame limiter
- Root cause hypothesis: synchronous CPU work spike + GPU warm-up from scene complexity change
- Identified 6 concrete optimization tasks with estimated impact per area
