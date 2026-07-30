# OCBP Racer — Asset Pipeline Specification

## 1. Asset Philosophy

- **Placeholder first:** Get the game running with simple geometry
- **Swap later:** Replace placeholders with real art assets
- **Document everything:** Know exactly what each asset needs

## 2. Asset Categories

### 2.1 Models (3D Geometry)

| Category | Format | Source | Status |
|----------|--------|--------|--------|
| Cars | GLTF | Sketchfab (CC-BY-4.0) | **Done** — 4 models |
| Track | Procedural | Generated in code | **Done** — spline + TrackBuilder |
| HDR Maps | EXR | ambientCG (CC0) | **Done** — 4 maps |
| Ground Textures | JPG | ambientCG (CC0) | **Done** — 4 terrain types |
| Buildings | Procedural | Canvas texture + BoxGeometry | **Done** |
| Decorations | Procedural | Cylinder/Cone/Sphere/Dodecahedron | **Done** |

### 2.1.1 Car GLTF Models

#### Model Inventory

| Car | GLTF Model | Artist | License | Folder |
|-----|-----------|--------|---------|--------|
| Rossini 488 | 2018 Ferrari 488 GT3 | Ddiaz Design | CC-BY-4.0 | `assets/models/2018_ferrari_488_gt3/` |
| Weissach GT3 | 2022 Porsche 911 GT3 (992) | Ddiaz Design | CC-BY-4.0 | `assets/models/2022_porsche_911_gt3_992/` |
| Kaiju GT-R | Nissan GT-R R35 Nismo | vecarz | CC-BY-4.0 | `assets/models/nissan_gt-r_r35_nismo__www.vecarz.com/` |
| Stingray Z06 | 2020 Chevrolet Corvette C8 Stingray | Ddiaz Design | CC-BY-4.0 | `assets/models/2020_chevrolet_corvette_c8_stingray/` |

#### Target Lengths (auto-scaling from bounding box)

| Car | Target Z-Length (m) |
|-----|-------------------|
| Rossini 488 | 4.3 |
| Weissach GT3 | 4.6 |
| Kaiju GT-R | 4.4 |
| Stingray Z06 | 4.2 |

The auto-scaling computes the model's Z-axis bounding box and scales so `size.z` equals the target length. This normalizes models from different sources to consistent real-world dimensions. See `CarFactory.preloadModels()` at `src/cars/CarFactory.ts:242-273`.

### 2.1.2 GLTF Wheel Extraction

Only **Rossini 488** and **Stingray Z06** use GLTF-extracted wheels (named node lookup). Weissach GT3 and Kaiju GT-R fall back to procedural cylinder wheels.

| Car | Wheel Nodes | Rim Nodes |
|-----|------------|-----------|
| Rossini 488 | 4 named tyre nodes (`gt3:LOD_A_TYRE_*`) | 4 named rim nodes (`gt3:LOD_A_WHEEL_*`) |
| Weissach GT3 | Empty array → procedural | None |
| Kaiju GT-R | Empty array → procedural | None |
| Stingray Z06 | 4 named nodes (`Front Left Wheel`, etc.) | None |

The extraction logic (`CarFactory.wrapGLTFWheels()` at line 434):
1. Finds each tyre node by name (depth-first traversal)
2. Captures the world transform
3. Centers the node geometry
4. Resets local position/rotation to captured world values
5. Re-parents rim sub-nodes under the tyre node
6. Stores references on `mesh.userData.gltfWheels`

Wheel animation in `CarController.updateMesh()` (lines 473-500):
- Front wheels: `rotation.x = wheelSpin`, `rotation.y = currentSteer`
- Rear wheels: `rotation.x = wheelSpin` only
- Body roll (Z-axis) clamped to ±5°

### 2.1.3 Material Overrides on GLTF Models

After cloning the cached GLTF scene in `createCarMesh()` (line 379-417):

1. Shadow maps enabled: `castShadow = true`, `receiveShadow = true`
2. PBR paint tinting: materials with `roughness < 0.5 && metalness > 0.3` are cloned and tinted to the car's definition color
3. Light geometry added: headlight/taillight emissive boxes + SpotLight/PointLight objects

Fallback materials (used by procedural wheels and light geometry):

| Material | Properties |
|----------|-----------|
| paint | `roughness: 0.25, metalness: 0.85, color: per-car` |
| glass | `roughness: 0.1, metalness: 0.9, transparent: true, opacity: 0.3` |
| grille | `roughness: 0.6, metalness: 0.4, color: #0a0a0a` |
| chrome | `roughness: 0.15, metalness: 0.95, color: #aaaaaa` |
| headlight | `emissive: #ffffcc, emissiveIntensity: 3.0` |
| taillight | `emissive: #ff2200, emissiveIntensity: 2.0` |
| dark | `roughness: 0.8, metalness: 0.2, color: #111111` |

### 2.1.4 HDR Environment Maps

| Time of Day | File | Source | License | Vertical Offset |
|-------------|------|--------|---------|----------------|
| Dawn | `assets/hdr/dawn_1k.exr` | ambientCG | CC0 | 0 |
| Day | `assets/hdr/day_1k.exr` | ambientCG | CC0 | 0 |
| Dusk | `assets/hdr/dusk_1k.exr` | ambientCG | CC0 | 0 |
| Night | `assets/hdr/night_1k.exr` | ambientCG | CC0 | 0.15 |

HDR maps are loaded at startup via `EXRLoader` and converted to PMREM (prefiltered mipmapped radiance environment maps) for IBL reflections. The night map uses `hdrVerticalOffset: 0.15` to shift the texture downward, bringing ground-level lighting into view.

### 2.1.5 PBR Ground Textures

| Terrain | Source | License | Files |
|---------|--------|---------|-------|
| Urban (asphalt) | ambientCG | CC0 | Asphalt024B 1K (Color, NormalDX, Roughness) |
| Coastal (sand) | ambientCG | CC0 | Ground022 1K (Color, NormalDX, Roughness) |
| Mountain (rock) | ambientCG | CC0 | Rock026 1K (Color, NormalDX, Roughness) |
| Industrial (concrete) | ambientCG | CC0 | Concrete039 1K (Color, NormalDX, Roughness) |

All textures at 1K resolution, tiled at 300×300 on the ground plane. Fallback to procedural canvas textures if PBR loading fails.

## 3. Import Pipeline

### 3.1 Car Model Import Steps

```
1. Source GLTF model (Sketchfab CC-BY-4.0 or other)
2. Place in assets/models/<car-name>/scene.gltf
3. Add path to GLTF_PATHS in src/cars/CarFactory.ts:122-127
4. Add target Z-length to TARGET_LENGTHS in src/cars/CarFactory.ts:129-134
   (measure real-world car length in meters)
5. If model has named wheel nodes, add to GLTF_WHEEL_NAMES:198-213
6. If model has named rim nodes, add to GLTF_RIM_NAMES:215-222
7. Define LIGHT_OFFSETS for headlight/taillight positions:157-190
8. Add car definition to CARS[] array in src/cars/CarConfigs.ts
9. Run npm run build to verify no TypeScript errors
10. Run npm test to verify existing tests still pass
```

### 3.2 Model Requirements

| Requirement | Value |
|-------------|-------|
| Format | GLTF (.gltf, not .glb) |
| Scale | Real-world meters (auto-scaled to TARGET_LENGTHS) |
| Origin | Center of car at ground level |
| Forward direction | -Z (Three.js convention) |
| Up direction | +Y |
| Materials | PBR (metalness/roughness) |
| Wheel naming | Predictable per-wheel node names for extraction |

### 3.3 Validation Checklist

- [ ] Bounding box auto-scaling produces correct visual scale
- [ ] Y-offset grounds the car at y=0 (no floating or clipping)
- [ ] Wheel nodes are correctly identified by name
- [ ] Rim sub-nodes are properly re-parented under tyre nodes
- [ ] Headlight/taillight positions match the model geometry
- [ ] Material tinting correctly identifies paint surfaces (roughness < 0.5, metalness > 0.3)
- [ ] Shadows render correctly (no self-shadowing artifacts)
- [ ] Lights toggle correctly (on for dawn/dusk/night, off for day)

### 3.4 Known Pitfalls

- **Scale mismatches**: Always verify the auto-scaled model against the target Z-length. The `MODEL_OVERRIDES` map exists for manual scale adjustments but should remain empty for properly-exported models.
- **Wheel node names**: GLTF exporters use different naming conventions. Rossini uses `gt3:LOD_A_TYRE_*` format; Stingray uses `Front Left Wheel` format. Inspect the GLTF file's node hierarchy directly.
- **Material tinting**: The paint detection heuristic (`roughness < 0.5 && metalness > 0.3`) may miss or misidentify materials. Verify tinted areas look correct.
- **Displaced geometry**: The Kaiju GT-R had visible rear geometry poking through — wrap the model or adjust camera clipping if this occurs.

## 4. Asset Budget

| Category | Current Size |
|----------|-------------|
| 3D Models (4 GLTF) | ~6 MB total |
| HDR Maps (4 EXR, 1K) | ~2 MB total |
| Ground Textures (12 JPG, 1K) | ~3 MB total |
| Procedural Audio | 0 (generated at runtime) |
| JavaScript bundle (gzipped) | ~1.07 MB |
| Standalone ZIP | ~1.58 MB |
