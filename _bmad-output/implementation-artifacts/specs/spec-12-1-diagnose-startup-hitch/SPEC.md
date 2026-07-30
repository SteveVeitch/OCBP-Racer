---
id: SPEC-12-1-diagnose-startup-hitch
companions:
  - ../../../implementation-artifacts/12-1-diagnose-startup-hitch.md
sources: []
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate.

# Diagnose and Fix Startup Hitch on High Graphics

## Why

A pain to solve. On a high-end PC (i9-12900KF, RTX 3080 Ti, 32 GB, 1440p), the High graphics preset produces 2–5 seconds of choppy framerate immediately after the race starts (GO!), every race. The game then smooths out. This breaks the critical first-impression moment — the start of a race — and makes the game feel unpolished despite capable hardware. Larger tracks (Nürburgring, Spa) are worse.

## Capabilities

- **CAP-1** — No startup hitch on High.
  - **intent:** Player experiences smooth framerate after countdown reaches GO! on High preset.
  - **success:** Framerate stays above 50 FPS (frame time < 20 ms) during the first 5 seconds of any race on Steve's machine.
- **CAP-2** — Per-race consistency.
  - **intent:** Performance improvements hold across multiple races without accumulating cost.
  - **success:** Frame times on race 5 are within 5% of race 1.
- **CAP-3** — Consistent across all tracks.
  - **intent:** Complex tracks do not perform worse than simple tracks at race start.
  - **success:** Frame time variance across all tracks (Drag Strip through Nürburgring) is < 15% at race start.
- **CAP-4** — Low/Medium presets unaffected.
  - **intent:** Performance changes do not regress Low or Medium quality levels.
  - **success:** All 218 existing tests pass; visual comparison shows no degradation.
- **CAP-5** — Steady-state performance.
  - **intent:** After startup settles, High preset maintains smooth framerate for the full race.
  - **success:** Sustained frame time < 18 ms (> 55 FPS) for 60 consecutive seconds after race start.
- **CAP-6** — No visible quality regression.
  - **intent:** Bloom, shadows, HDR environment, and particle effects remain visually comparable to the current High preset.
  - **success:** Side-by-side screenshots show no perceivable difference in lighting, reflections, or effects.

## Constraints

1. No async/await in the race start path — must not introduce latency between countdown end and car movement.
2. NaN guard in car physics must remain active — every physics tick checks position/velocity for NaN.
3. HTML/CSS overlay UI must not be affected by GPU or renderer changes.
4. Gamepad + keyboard OR logic must remain intact — both input sources active simultaneously.
5. Settings persisted in localStorage under `ocbp-settings` key must continue to work.
6. All 218 existing tests must continue to pass.
7. No mocking of Three.js or Rapier in tests.

## Non-goals

1. Rewriting the renderer or switching from Three.js to another engine.
2. Implementing a full geometry LOD (level-of-detail) system.
3. Changing game physics behavior or physics timestep (120 Hz fixed).
4. Reducing visual quality on High preset — bloom, shadows, HDR, and particles maintain comparable visual output.

## Success signal

A player on Steve's machine (i9-12900KF, RTX 3080 Ti, 32 GB, 1440p) starts any race on the High preset and experiences smooth, consistent framerate from the moment the countdown hits GO!, with no 2–5 second choppy period. The improvement persists across subsequent races and all tracks. Low and Medium presets are unchanged.

## Assumptions

1. Root cause is synchronous CPU work spike (4× GLTF deep-clone + traverses, track rebuild, decorations, street lights) combined with GPU warm-up cost (bloom, shadow map, HDR first-frame overhead). Changes target these areas.
2. Pooling car meshes and reusing them across races is feasible without breaking the entity lifecycle (CarController expects fresh bodies/meshes each race).
3. The 218 existing test suite is sufficient to catch regressions in core game behavior.

## Open Questions

1. Should shadow map resolution be tied to the existing `graphicsQuality` slider (2048→High, 1024→Medium, 512→Low), or should a separate `shadowQuality` setting be added to the settings UI?
2. Is pooling car meshes safe given that `CarController` takes ownership of the mesh and body? What needs to be reset between races?
