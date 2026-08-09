---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
lastStep: step-05-validate-and-complete
lastSaved: '2026-08-02'
storyId: '12.12'
storyKey: 12-12-physics-scenario-harness
storyFile: _bmad-output/implementation-artifacts/stories/12-12-physics-scenario-harness.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-12-12-physics-scenario-harness.md
generatedTestFiles:
  - scripts/physics-harness/run.ts (NEW — Node entry: Node-safe RAPIER.init, World, fixed 120 Hz loop, scenario registry, results writer, --only/--json CLI)
  - scripts/physics-harness/scenarios/{coast-down,head-on-collision,barrier-pin-escape,corner-hold,wrong-way-ai,full-ai-lap}.ts (NEW — red-phase scenarios, six files)
inputDocuments:
  - _bmad-output/specs/spec-12-12-physics-scenario-harness/SPEC.md
  - _bmad-output/specs/spec-12-12-physics-scenario-harness/scenario-catalog.md
  - _bmad-output/implementation-artifacts/stories/12-12-physics-scenario-harness.md
  - src/physics/PhysicsWorld.ts
  - src/track/TrackBuilder.ts
  - src/track/Track.ts
  - src/track/SplinePath.ts
  - src/physics/CarController.ts
  - src/ai/AIController.ts
  - src/cars/CarFactory.ts
  - src/test-harness.ts
---

# ATDD Checklist — 12-12 External Physics Scenario Harness

Stack: frontend (Vite + Three.js + Rapier) + Node script runner. The harness is NOT a Vitest test file: it is a plain Node script (`npm run harness`) that drives real physics headlessly and writes JSON results to disk. `npm test` (254/254 Vitest) and `npm run build` (tsc + vite) must stay green — the harness is additive and must not be bundled into `dist/`.

## Generation Mode

AI generation (default). No browser recording: the harness constructs a real Rapier `World`, real track barrier colliders (physics-only path), real `CarFactory` cars, and real `CarController`/`AIController` instances in Node. Determinism via seeded RNG. Results are machine-readable JSON artifacts on disk.

## Test Strategy

| AC | Test scenario | Level | Priority |
|---|---|---|---|
| AC1 | `npm run harness` constructs real Rapier world + barrier colliders + real cars/controllers in Node (no mock, no WebGL, no document); runs 120 Hz fixed step; two consecutive runs → byte-identical `latest.json` | Script (Node) | P0 |
| AC2 | Six scenarios exist with spawn state / scripted inputs / duration / numeric metrics / thresholds; each reports `{scenario, pass, duration, metrics, thresholds}`; fails iff any metric crosses threshold | Script (Node) | P0 |
| AC3 | `latest.json` + `history.jsonl` (commit+timestamp per line) + committed `baseline.json` + summary block; exit non-zero when any scenario fails, zero when all pass | Script (Node) | P0 |
| AC4 | README documents scenario table, add-a-scenario guide, iteration loop; `--only <ids>` and `--json <path>` flags work | Script + docs | P1 |
| AC5 | Red baseline by design: `coast-down`, `head-on-collision`, `wrong-way-ai` FAIL on baseline physics; no uncaught errors; `npm test` 254/254 green; `npm run build` clean; `dist/` size unchanged (harness not bundled) | Script + Vitest + build | P0 |

## Red-phase scaffold (target: NEW `scripts/physics-harness/`)

The scaffold below asserts the SPEC contract. Against the current (buggy) baseline physics it is EXPECTED to produce a red baseline: `coast-down` (decel < 3.6 km/h, needs ≥ 28.8), `head-on-collision` (backward slide persists, recovery > 3 s), `wrong-way-ai` (AI stays backward, alignment > 4 s). `barrier-pin-escape`, `corner-hold`, `full-ai-lap` record actual numbers. This is INTENTIONAL (TDD red phase — story 12-11 turns these green).

### Scenario contract (every scenario file exports this shape)

```typescript
export interface ScenarioDef {
  id: string
  trackId: string
  durationS: number
  setup(ctx: HarnessContext): void   // spawn cars, position/velocity, wiring
  run(ctx: HarnessContext): ScenarioMetrics  // drives steps, reads state
  thresholds: Record<string, number> // metric-name -> max acceptable (or direction)
}
```

### Runner contract (scripts/physics-harness/run.ts)

```typescript
// `npm run harness`:
//   1. Node-safe RAPIER.init() (compat package wasm bytes — NOT PhysicsWorld.init() which is browser fetch)
//   2. For each scenario (or --only <ids>): build real World, real track barrier colliders
//      (TrackBuilder.createBarrierCollision reuse — NO canvas textures, NO document), real cars
//      (CarFactory), real CarController + AIController (seeded startDelay)
//   3. Advance at 120 Hz (two 1/120 steps per 1/60 frame, or pure 120 Hz — pick one, document)
//   4. Compute numeric metrics per scenario, compare to thresholds → pass/fail
//   5. Write _bmad-output/physics-harness/results/latest.json (+ history.jsonl append, commit+timestamp)
//   6. Exit 0 if all pass, 1 if any fail
```

### CLI flags

```bash
npm run harness                  # all scenarios
npm run harness -- --only coast-down,corner-hold
npm run harness -- --json _bmad-output/physics-harness/results/trial.json
```

### Red-phase static check (AC5)

- [ ] `npm run harness` completes < 60 s wall-clock, writes `latest.json` + `history.jsonl`, exits non-zero
- [ ] `coast-down`, `head-on-collision`, `wrong-way-ai` FAIL (documented red) with numeric deltas
- [ ] No uncaught errors (scenario failures are reported, not thrown)
- [ ] `npm test` → 254/254 green (harness is additive; no Vitest file added)
- [ ] `npm run build` → tsc + vite clean; `dist/` size unchanged (harness excluded from bundle)
- [ ] Two consecutive `npm run harness` runs → byte-identical `latest.json` (determinism, AC1)

## Red-phase verification (2026-08-02, to be confirmed)

- [ ] `scripts/physics-harness/` scaffolded; `npm run harness` runs in Node (real Rapier, real cars/controllers)
- [ ] 6 scenario files exist; all report `{scenario, pass, duration, metrics, thresholds}` with numeric metrics
- [ ] `latest.json` has `summary` block; `history.jsonl` appends; `baseline.json` committed
- [ ] Red baseline documented: coast-down / head-on-collision / wrong-way-ai failing; actual numbers for the other three
- [ ] `npm test` 254/254; `npm run build` clean; `dist/` unchanged

## Green requirements (for dev-story)

1. Keep scenario thresholds exactly per `scenario-catalog.md` — do NOT weaken `coast-down` (≥ 28.8 km/h decel over 2 s), `head-on-collision` (recovery ≤ 3 s, min forward ≥ −3.6 km/h), `wrong-way-ai` (alignment ≤ 4 s).
2. The harness's success is that it WORKS and is deterministic — making scenarios pass is story 12-11's job. On this story's completion, 3+ scenarios may still be red (documented as the 12-11 baseline).
3. Do NOT modify `src/physics/CarController.ts`, `src/ai/AIController.ts`, or `src/cars/CarFactory.ts` physics behavior in this story. Only additive: `TrackBuilder.buildPhysicsOnly` (or direct `createBarrierCollision` reuse), tsconfig/package.json wiring, harness scripts.
4. Runner choice (tsx vs. Node `--experimental-strip-types` vs. Vitest-gated script) must add minimal tooling; if a dependency is added, justify it in the story completion notes.
5. `npm test` (254/254) + `npm run build` clean + `dist/` unchanged.

## Guardrails

- The harness MUST NOT reuse `PhysicsWorld.init()` (browser wasm fetch). Use `@dimforge/rapier3d-compat`'s Node-safe init with bundled wasm bytes; verify the exact API at dev time.
- Physics-only track build MUST NOT call `createAsphaltTexture` / any `document.createElement` path.
- Determinism is a hard AC: seed `AIController.startDelay` randomness; two runs on the same commit must produce byte-identical `latest.json`.
- `full-ai-lap` on the longest track must fit the ~30 s simulated budget (Iron Circuit 0.85 km ≈ 15 s at 60 m/s); keep the whole run < 60 s wall-clock.
- Speed metrics use km/h (matches `CarController.getSpeed()`); distance m; time s. State units in every metric name.
- Do NOT bundle harness source into `dist/`; verify tsconfig include + vite entry behavior.

## Next Steps (task-by-task activation)

1. `bmad-dev-story` on `_bmad-output/implementation-artifacts/stories/12-12-physics-scenario-harness.md`
2. Scaffold `scripts/physics-harness/` (runner + 6 scenarios + results writer + CLI flags)
3. Run `npm run harness` → confirm red baseline + determinism + no uncaught errors
4. Run `npm test` (254/254) + `npm run build` (clean, dist unchanged)
5. Commit `baseline.json` as the golden red baseline for story 12-11

## Validation Summary (step 5)

- Prerequisites: story ready-for-dev (AC 1-5), spec distilled (SPEC-12-12 + scenario-catalog companion), guardrails documented — PASS
- Red-phase scaffold: runner + 6 scenario files + scenario contract, generated as real harness design (to be created by dev-story) — PASS
- Acceptance-criteria mapping table covers AC1-AC5 with priorities — PASS
- Red-phase marker: baseline physics expected to fail coast-down/head-on-collision/wrong-way-ai with numeric deltas — PASS (documented red)
- No placeholder assertions: thresholds fixed per scenario-catalog — PASS
- Temp artifacts stored under `_bmad-output/test-artifacts/` — PASS
- Story handoff: `_bmad-output/implementation-artifacts/stories/12-12-physics-scenario-harness.md` with ATDD Artifacts link — PASS
- Key risk: Node-safe wasm init API differs from browser path — mitigate by verifying `@dimforge/rapier3d-compat` init at dev time; if it requires an async init, the runner entry must await it before building scenarios.
- Key risk: scenario determinism (Rapier + seeded RNG) — if bit-reproducibility is disturbed by world.step() scheduling, run pure 120 Hz steps with a fixed step count per scenario and document the choice.
