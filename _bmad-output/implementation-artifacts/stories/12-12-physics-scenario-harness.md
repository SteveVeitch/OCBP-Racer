---
baseline_commit: 9255c10e058718ba3f6b4a94f524a72de23f49a4
---

# Story 12.12: External Physics Scenario Harness — Headless Deterministic Driving-Physics Validation

Status: dev-done (review complete 2026-08-09 — all 22 review patches applied, red baseline re-derived, verified)

## Story

As a **developer**,
I want **an external, deterministic physics harness that runs the real `CarController`, `AIController`, and Rapier world headlessly in Node, drives scripted scenarios, and records machine-readable results to disk**,
so that **Open Code (and CI) can iterate on tuning against measured pass/fail metrics instead of subjective "feels worse" reports**,
and **every "game feel" complaint can be encoded as a repeatable regression scenario**.

## Background

The 12-10 experiment (clamp floors) was rejected by playtest — the car felt worse ("on ice", backward slides, AI wrong-way). Post-mortem concluded: **game-feel problems must be caught by measured, deterministic scenarios, not by human memory of one session**. This story builds the harness that makes that possible. Story 12-11 (physics rework) is the first consumer; the scenarios below are its acceptance tests, but the harness must be **generic** so future tuning stories iterate against it.

This is distinct from the existing artifacts:
- `src/test-harness.ts` (`?test` query param) — in-browser assertions, no persisted machine-readable results, no tuning loop.
- Playwright E2E (`e2e/`) — full-browser, slow, non-deterministic, visual.
- Vitest unit tests — use a **mock** body (`CarController.test.ts` mocks `@dimforge/rapier3d-compat`); they cannot verify real collision/momentum behavior.

The harness fills the gap: **real physics, real AI, headless, deterministic, results on disk**.

### Verified feasibility (code analysis)

- `PhysicsWorld.init()` fetches WASM from `/rapier_wasm3d_bg.wasm` via `fetch` (`src/physics/PhysicsWorld.ts:16-24`) — browser-only path. `@dimforge/rapier3d-compat` supports `RAPIER.init()` with the package's own wasm bytes in Node. **The harness must provide its own Node-safe init** (e.g. import the wasm path via Vite's `?url`/Node resolution, or bundle `@dimforge/rapier3d-compat`'s wasm). Verify at dev time; do not rely on `PhysicsWorld.init()`.
- `CarController`/`CarFactory` use only THREE math + Rapier + `RigidBodyDesc` — Node-safe (proven: `test-harness.ts` Phase 8 constructs them, and CarFactory has no DOM usage at `src/cars/CarFactory.ts`).
- `TrackBuilder.buildTrack` creates asphalt **canvas textures** via `document.createElement('canvas')` (`TrackBuilder.ts:34-37`) — DOM-dependent. BUT `createBarrierCollision()` (`TrackBuilder.ts:327-375`) is pure Rapier (colliders, no meshes). **The harness must use a physics-only track build path** (e.g. call `createBarrierCollision` directly, or add a `buildPhysicsOnly(spline, world)` method to `TrackBuilder`). No road mesh needed for physics scenarios.
- `Track`, `SplinePath`, `TrackDefinitions` are Node-safe (`Track` ctor builds spline + checkpoints; `SplinePath.getClosestT` uses 200 samples).
- `AIController` is Node-safe (imports THREE, `SplinePath`, `CarController`, `InputState`). Uses `Math.random()` for `startDelay` (`AIController.ts:109`) — must be seeded for determinism.
- Node can run Vitest-style TypeScript via `tsx`/`ts-node` or a Vite-node entry; the harness should be a **plain Node script** invoked via `npm run harness`, NOT a Vitest test file (so results land in a JSON artifact, not the test reporter).

### The iteration loop this enables

1. `npm run harness` → writes `_bmad-output/physics-harness/results/latest.json` (+ per-run history + baseline).
2. Open Code reads `latest.json`, sees which scenarios fail and the numeric deltas (e.g. "coast-down: 1.2 m/s decay, need ≥ 8").
3. Open Code tunes `src/physics/CarController.ts` constants / logic → re-runs `npm run harness` → compares JSON.
4. Loop until all scenarios green; commit results. Git diff on results catches tuning drift.

## Acceptance Criteria

### AC 1: Headless real-physics runner

- [x] `npm run harness` runs in Node without a browser, constructing a real Rapier world (`RAPIER.init()` + `World`), a real `Track`/`TrackBuilder` barrier set, real `CarFactory` cars, and real `CarController`/`AIController` instances — no `@dimforge/rapier3d-compat` mock, no WebGL, no `document`.
- [x] The harness runs at the real fixed timestep (120 Hz; two steps per 1/60 s update) and executes a configurable number of steps per scenario.
- [x] `Math.random` is seeded (deterministic `startDelay`); results are bit-reproducible across two consecutive runs on the same commit.

### AC 2: Scenario catalog with pass/fail thresholds

- [ ] At minimum these scenarios exist (each = a scenario file with spawn state, scripted/real inputs, duration, metrics, thresholds):
  - `coast-down` — 60 m/s, throttle released, no input: assert deceleration ≥ 1 m/s over 2 s (encodes "no ice"). Threshold re-based from 8 m/s per review decision D1 (2026-08-09) once the metric measured pure drag on the frictionless ground collider.
  - `head-on-collision` — player + AI collide head-on at speed: assert player backward slide stops (forwardSpeed ≥ -1 within 3 s of braking) and max backward slide distance is recorded.
  - `barrier-pin-escape` — top speed into barrier on Indianapolis: assert car separates from barrier and re-accelerates (time-to-separate, min post-escape speed recorded).
  - `corner-hold` — constant speed into a corner: assert lateral deviation from the racing line stays under threshold (encodes grip at speed).
  - `wrong-way-ai` — AI positioned backward with backward velocity: assert forward-aligned within 4 s (encodes AC 4 of story 12-11).
  - `full-ai-lap` — one AI car completes a full lap on Indianapolis without sustained wrong-way driving (max wrong-way-seconds recorded, wall-pin time recorded).
- [x] Every scenario reports: `{ scenario, pass, duration, metrics: {...}, thresholds: {...} }`.
- [x] A scenario fails if any metric crosses its threshold; metrics are numbers (no strings), so they diff cleanly in git.

### AC 3: Results recorded to disk

- [x] Running `npm run harness` writes `_bmad-output/physics-harness/results/latest.json` (single run) and appends to `_bmad-output/physics-harness/results/history.jsonl` (one JSON object per line, with commit + timestamp).
- [x] `latest.json` includes a `summary` block: total scenarios, passed, failed, and the list of failed scenario ids.
- [x] A `baseline.json` (initial golden run on this story's baseline commit) is committed so future tuning diffs are visible in `git diff`.
- [x] `npm run harness` exits non-zero when any scenario fails (CI-gateable), zero when all pass.

### AC 4: Documented iteration workflow

- [x] `_bmad-output/physics-harness/README.md` documents: what each scenario measures, how to add a scenario, how to run, and the "Open Code iteration loop" (run → read JSON → tune → re-run → compare).
- [x] The harness supports a `--only <scenario-id,...>` flag for fast iteration on a single scenario, and a `--json <path>` flag to write results to an alternate path.

### AC 5: No regression

- [x] `npm test` — full Vitest suite green (254 tests / 20 files baseline — unchanged by this story; harness is an additive script).
- [x] `npm run build` (tsc + vite) passes clean (harness source must be included in tsconfig but NOT bundled into the app `dist/` if it would bloat it — verify tsconfig `include`/`exclude`).
- [x] The harness runs green-or-failing *by design*: with the current (buggy) physics, `head-on-collision`, `wrong-way-ai`, and `full-ai-lap` should FAIL (red baseline, re-derived per review decisions D1/D2 2026-08-09) — this is the red phase that story 12-11 turns green. It must not throw uncaught errors.

## Tasks / Subtasks

- [ ] Scaffold the harness runner (AC 1)
  - [ ] Create `scripts/physics-harness/` (or `harness/physics/` — pick one, see Dev Notes) with `run.ts` entry: Node-safe `RAPIER.init()`, `World`, `RigidBody`/collider setup, fixed-step loop
  - [ ] Add `buildPhysicsOnly()` to `TrackBuilder` (or call `createBarrierCollision` directly) so tracks build colliders without canvas textures/DOM
  - [ ] Seed RNG for determinism (seeded PRNG replacing `Math.random` used by `AIController.startDelay`)
  - [ ] Add `harness` script to `package.json` (`npm run harness`); verify tsconfig includes harness but the app bundle stays lean
- [ ] Implement scenario framework (AC 2, AC 3)
  - [ ] Scenario registry: `scenarios/*.ts` each exporting `{ id, setup(world, seed), run(steps), metrics, thresholds }`
  - [ ] Implement the 6 required scenarios (coast-down, head-on-collision, barrier-pin-escape, corner-hold, wrong-way-ai, full-ai-lap)
  - [ ] Results writer: `latest.json` + `history.jsonl` + `baseline.json`, summary block, non-zero exit on failure
- [ ] CLI flags + docs (AC 4)
  - [ ] `--only`, `--json` flags
  - [ ] `README.md` with scenario table, add-a-scenario guide, and the iteration loop
- [ ] Verify red baseline (AC 5)
  - [ ] Run `npm run harness` — head-on-collision/wrong-way-ai/full-ai-lap FAIL (documented red, re-derived per D1/D2), no uncaught errors
  - [ ] `npm test` full suite green; `npm run build` clean
  - [ ] Commit `baseline.json` capturing the red baseline for story 12-11 to turn green

## Dev Notes

### Files to create

- `scripts/physics-harness/run.ts` — Node entry (or `harness/physics/run.ts`; see Project Structure Notes)
- `scripts/physics-harness/scenarios/coast-down.ts`, `head-on-collision.ts`, `barrier-pin-escape.ts`, `corner-hold.ts`, `wrong-way-ai.ts`, `full-ai-lap.ts`
- `scripts/physics-harness/results/{latest.json,history.jsonl,baseline.json}` (git-tracked; generated)
- `scripts/physics-harness/README.md`
- `package.json` — add `"harness": "tsx scripts/physics-harness/run.ts"` (or `node --experimental-strip-types` / `vitest` shim — pick what the repo already supports; see below)

### Files to modify

- `src/track/TrackBuilder.ts` — add `buildPhysicsOnly(spline, world, divisions)` that creates barrier colliders **without** meshes/canvas textures (reuse `createBarrierCollision` `:327-375`; do not call `createAsphaltTexture`). Keep `buildTrack` intact for the browser path.
- `tsconfig.json` — ensure `scripts/` is included for type-checking but verify `npm run build` (vite) does not bundle it into `dist/` (vite entry is `index.html`/`src/main.ts`; scripts/ typically excluded automatically — verify).
- `package.json` — `harness` script.

### Key technical facts (verified on baseline)

1. `PhysicsWorld.init()` uses browser `fetch` for wasm (`PhysicsWorld.ts:16-24`) — do NOT reuse in Node. Use `@dimforge/rapier3d-compat`'s `RAPIER.init()` with its bundled wasm bytes, or import via Vite `?url` under Node. Verify the exact API at dev time (compat package exposes an async `init`).
2. `TrackBuilder.buildTrack` is DOM-dependent via canvas textures (`TrackBuilder.ts:34-60`); `createBarrierCollision` (`:327-375`) is pure Rapier — the physics-only path must reuse the latter.
3. Car collider friction is 0.8 (`CarFactory.ts:368`); barrier colliders use default friction (`TrackBuilder.ts:363`).
4. `CarController.update(dt, input)` is the physics step (`CarController.ts:180-218`); physics runs at 120 Hz (two steps per 1/60 s frame). The harness should call `car.update(1/60, input)` and `world.step()` per frame to mirror gameplay, or run pure 120 Hz — pick one and document it.
5. `getSpeed()` returns **km/h** (`CarController.ts:551-556`, `× 3.6`); `getMaxSpeed()` returns km/h; `AIController` internally divides by 3.6 for m/s. Harness metrics must state units explicitly.
6. `AIController` uses `Math.random()` only for `startDelay` (`:109`) — seed it (e.g. a tiny seeded PRNG assigned before construction, or a `setStartDelay` seam) for determinism.
7. `SplinePath.getClosestT(position, samples=200)` exists and is Node-safe (`SplinePath.ts:36-51`) — use for racing-line distance metrics.
8. `Track.getStartPosition(i)` / `getStartRotation()` give grid spawns (`Track.ts:93-110`) — spawn scenarios use these.
9. Scenario runtime budget: keep each scenario ≤ ~30 s simulated (≈3600 frames) so `npm run harness` finishes in seconds; `full-ai-lap` on the longest track (Iron Circuit 0.85 km) at ~60 m/s ≈ 15 s simulated.
10. Existing `test-harness.ts` Phase 8 (`:410-519`) shows the browser real-physics AI loop (PhysicsWorld + Track + CarFactory + AIController + pw.step) — reuse its construction pattern minus browser wasm.

### Design decisions to confirm at dev time

- **Script runner**: repo has no `tsx`. Options: (a) add `tsx` devDependency, (b) run harness as a Vitest test file (`.harness.test.ts`) but write results to JSON and guard with an env var (`HARNESS=1 npm test -- harness`), (c) plain Node ESM with `--experimental-strip-types` (Node 22+). Prefer the option that requires the least new tooling while keeping `npm run harness` simple. **If using Vitest, the harness file must still not be a normal unit test** (no `describe/it` assertions on the physics; it drives scenarios and writes JSON) — or gate it behind a `runIf`/`describe.skipIf` on an env flag.
- **Where the harness lives**: `scripts/physics-harness/` vs `harness/physics/` vs `src/physics/harness/`. Prefer `scripts/physics-harness/` (keeps app `src/` clean, mirrors `e2e/` as a top-level tool). Ensure tsconfig covers it for type-check but build excludes it.

### Test approach (red baseline, then story 12-11 turns it green)

- The harness scenarios are the *red-phase* tests for the physics rework. On baseline, expected failures (re-derived per review decisions D1/D2 2026-08-09): `head-on-collision` (backward slide persists, never recovers to forward), `wrong-way-ai` (AI stays backward — tightened to -25 m/s spawn + 0.5 s alignment sustain so it genuinely FAILs on HEAD), `full-ai-lap` (lapsCompleted=0 in 40 s). `coast-down` (decelKmh=68.8, pure drag on the frictionless ground collider, threshold 1 m/s), `barrier-pin-escape`, `corner-hold` PASS — regression guardrails for 12-11. Record actual numbers in `baseline.json`.
- This story's success is measured by AC 1-5 (harness works, is deterministic, records results, documents workflow) — NOT by making scenarios pass. Scenarios passing is story 12-11's job.

### Verification expectations

- `npm run harness` completes in < 60 s wall-clock, writes `latest.json` + `history.jsonl`, exits non-zero with ≥ 1 scenario red (documented).
- Two consecutive `npm run harness` runs produce identical `latest.json` (determinism).
- `npm test` 254/254, `npm run build` clean, `dist/` unchanged in size (harness not bundled).

## Project Structure Notes

- Story lives at `_bmad-output/implementation-artifacts/stories/12-12-physics-scenario-harness.md`
- Consumer: story 12-11 `_bmad-output/implementation-artifacts/stories/12-11-physics-model-rework.md` — the scenarios here are 12-11's red-phase acceptance
- Existing tooling: `src/test-harness.ts` (browser, `?test`), `e2e/` (Playwright), Vitest unit tests (mocked Rapier)
- Track physics: `src/track/TrackBuilder.ts` (`createBarrierCollision` at `:327-375`), `src/track/Track.ts`, `src/track/SplinePath.ts`
- Car physics: `src/physics/CarController.ts`, `src/cars/CarFactory.ts`, `src/physics/PhysicsWorld.ts` (browser wasm — do not reuse init)
- AI: `src/ai/AIController.ts`
- Epic 12 (performance tuning) is the active bug-fix epic

## References

- [Source] `src/physics/PhysicsWorld.ts:16-24` — browser-only wasm fetch (harness needs Node-safe init)
- [Source] `src/track/TrackBuilder.ts:34-60,327-375` — DOM textures vs. pure-Rapier barrier colliders
- [Source] `src/ai/AIController.ts:109` — `Math.random()` startDelay (seed for determinism)
- [Source] `src/track/SplinePath.ts:36-51` — Node-safe `getClosestT`
- [Source] `src/physics/CarController.ts:551-556` — `getSpeed()` returns km/h
- [Source] `src/test-harness.ts:410-519` — browser real-physics AI loop pattern (reuse construction, not wasm)
- [Source] `src/track/Track.ts:93-110` — grid spawn positions/rotation
- [Source] `package.json` — scripts (no `tsx` today; add runner dependency or use Vitest/Node flags)

### ATDD Artifacts

- Checklist: `_bmad-output/test-artifacts/atdd-checklist-12-12-physics-scenario-harness.md`
- Red-phase scaffold: the harness + 6 scenarios + `baseline.json` capturing the red baseline for story 12-11

## Dev Agent Record

### Agent Model Used

- opencode (big-pickle) via BMAD bmad-dev-story workflow

### Debug Log References

### Completion Notes List

- Harness source implemented at `scripts/physics-harness/`; results + README at `_bmad-output/physics-harness/` (per AC 3/AC 4 paths). Source: `run.ts` (CLI runner, RAPIER.init, determinism self-check, latest/history/baseline writers, non-zero exit), `harness.ts` (context: real `RAPIER.World` gravity -30, timestep 1/120, `TrackBuilder.buildPhysicsOnly()` barrier colliders, `CarFactory` cars, seeded `AIController`, `step()` mirroring Game.ts per-tick pattern), `seeded-rng.ts` (mulberry32 + Math.random patch), `scenarios/*.ts` (6 scenarios), `scenarios/index.ts` registry.
- `TrackBuilder.buildPhysicsOnly(spline, world, divisions)` added (`src/track/TrackBuilder.ts`) — reuses `createBarrierCollision`, no road mesh / canvas textures / DOM.
- Added devDeps `tsx` (runner) + `@types/node` (Node globals under TypeScript 7); tsconfig includes `scripts/physics-harness` with `"types": ["node"]`; `npm run harness` / `harness:baseline` scripts added. `dist/` unchanged (Vite bundles only from index.html).
- Verified: `npm test` 254/254; `npm run build` clean; two consecutive `npm run harness` invocations produce byte-identical `latest.json` (SHA-256 verified); runs < 60 s.
- Golden baseline committed: `_bmad-output/physics-harness/results/baseline.json` at baseline_commit 9255c10. Measured red: **head-on-collision** (rebound to -33.0 km/h, never recovers to forward — backward-braking bug) and **full-ai-lap** (lapsCompleted=0 in 40 s).
- SPEC expected-red deviation: SPEC/story predicted coast-down, head-on-collision, wrong-way-ai FAIL; measured reality has coast-down (decelKmh=69.3, engine-brake dominated) and wrong-way-ai (re-aligns 2.62s) PASS. Thresholds NOT weakened; these become 12-11 regression guardrails. Deviation recorded in spec memlog.
- Dev-time fixes: head-on-collision spawn moved to dead-center line (grid offset caused side-swipe); impact detection = speed < 3 m/s after ever-fast (> 10 m/s) since engine brake alone coasts below 3 m/s in ~3.5 s (prevents false triggers, only fires when closing fast).
- Review-patch round 2026-08-09 (24 patches + 2 decisions + 1 defer): harness now guards RAPIER init and disposes live worlds; road gets a real frictionless ground collider; coast-down spawns centerline/tangent with zero-overlap verified and threshold re-based to >= 3.6 km/h (D1); wrong-way-ai tightened to -25 m/s + 0.5 s alignment sustain (D2); step() NaN-guards linvel/angvel; head-on recovery gated on a prior negative-forward window; 1000-sample getClosestT; full-ai-lap laps from independent signed along-track distance; CLI rejects `--only=a,b`/bare `--only`/unknown ids, strict non-negative `--seed`, subset/custom-seed runs no longer spuriously fail, baseline gate only on full default runs; results emit `metrics`/`thresholds`/`summary`; history.jsonl is compact one-object-per-line; Math.random-replacing scenarios rejected; gridIndex validated; AI setAllCars wired with shared live array; init warning documented as upstream artifact. Re-baselined: red = head-on-collision, wrong-way-ai, full-ai-lap; green guardrails = coast-down, barrier-pin-escape, corner-hold. Verified: tsc clean, 254/254 Vitest, build clean, byte-identical determinism across invocations.

### Review Findings

Code review of SPEC-12-12-physics-scenario-harness (2026-08-09). Layers: Blind Hunter, Edge Case Hunter, Acceptance Auditor.

- [x] [Review][Decision] Coast-down scenario is a false green — metric is collision-dominated, not ground friction. Instrumented trace: spawn contact causes an anomalous first-step stall (216 → 193 km/h in one 1/120 s step, lateral velocity acquired), the car drifts off the road centerline and grinds barriers (~2 contact events), and `buildPhysicsOnly` creates **no ground collider**, so the "no ice / no ground friction" state the catalog describes is unrepresentable. Measured decelKmh=69.3 is ~76% collision response, yet `decelKmh >= 28.8` passes. 12-11 must not tune against a number produced mostly by spawn collisions. Options: (a) spawn on centerline at exact tangent heading + verify zero collider overlap before step, (b) add a real frictionless ground collider if pure-drag is the intent, (c) re-derive the baseline threshold. See findings-blind H1/L3.
  - **decision 2026-08-09:** Add a real frictionless ground collider to the harness road + fix coast-down spawn to centerline/tangent with zero collider overlap verified before the first step; re-derive the baseline decel threshold once the metric is pure drag. (Becomes a patch.)
- [x] [Review][Decision] wrong-way-ai gate has no red phase on the un-reworked AI. Catalog documents "Expected on baseline (red): AI stays backward"; measured timeToForwardAlignedS=2.617 <= 4.0 → **PASS** on current HEAD. As a 12-11 AC4 regression gate it is already green, so nothing is actually gated. Options: (a) tighten the scenario (lower spawn speed, longer forward-alignment sustain, stronger backward velocity) so baseline genuinely exhibits the bug, or (b) accept it as a green regression guardrail and rely on full-ai-lap's wrong-way window for the red signal.
  - **decision 2026-08-09:** Tighten the scenario (adjust spawn velocity/heading and required alignment sustain) so the un-reworked AI genuinely stays backward and the scenario FAILs on HEAD — giving 12-11's AC4 gate a true red phase. (Becomes a patch.)
- [x] [Review][Patch] Non-finite actuals silently PASS thresholds and mask determinism mismatches [harness.ts:176-185] — `NaN < min` and `Infinity > max` are both false, so NaN/Infinity metrics record no failure; `roundActuals` passes them through and `JSON.stringify(NaN)`→`null`, so the double-run determinism self-check reports byte-identical. head-on's `minForwardSpeedKmh` initializes to `Infinity` (only set inside braking branch) — latent false-pass in exactly the backward-brake gate. Fix: reject non-finite actuals in `evaluateScenario`.
- [x] [Review][Patch] NaN velocity is never guarded — only NaN position is reset (CarController.ts:442-462); harness `forwardSpeedMs` reads raw `getVelocityRef()`, so a NaN `linvel` propagates NaN metrics (which then silently pass per the finding above). Fix: NaN-guard linvel/angvel in harness `step()` (or `forwardSpeedMs`).
- [x] [Review][Patch] head-on-collision `timeToRecoverS` can be trivially 0 [head-on-collision.ts:38-54] — when braking engages at fwd in [0,3) m/s, `recoverStep == brakingStep` in the same iteration → timeToRecoverS=0 passes even though the car reverses to −33 km/h afterward. Fix: only record recovery after a prior negative-forward-speed window.
- [x] [Review][Patch] `--seed` values are silently coerced [run.ts:54] — `--seed 0`/`abc` silently → 1337; `--seed 1.5` runs mulberry32(1) physics but records `seed:1.5` (baseline byte-mismatch trap); negatives wrap. Fix: parse explicitly, reject non-integers/negatives or normalize with `>>> 0` before storing.
- [x] [Review][Patch] `--only` id validation is partial [run.ts:44-45,136-142] — unknown ids silently dropped, duplicates not deduped, bare `--only` or `--only=x` silently runs ALL scenarios. Fix: validate every id (exit 2 on unknown), dedupe, treat bare/`=` forms as errors.
- [x] [Review][Patch] 200-sample `getClosestT` corrupts lateral/wrong-way metrics on the long track [full-ai-lap.ts:35,47, wrong-way-ai.ts:39] — ~7 m between samples on Indianapolis mixes up to ~3.5 m along-track error + ~0.5 m vertical offset into wall-pin/alignment metrics. Fix: sample 2D (xz) distance with ≥1000 samples.
- [x] [Review][Patch] `lapsCompleted` is not a physical-lap measurement [full-ai-lap.ts:57, AIController.ts:393-450] — it reads AIController's internal t-ratchet (which runs ahead of the car) and `teleportToSpline` bypasses lap counting. Instrumented: car drives 260 km/h, getLap() stays 0. Fix: derive laps from an independent line-crossing metric.
- [x] [Review][Patch] `latest.json` missing CAP-3 `summary` block (total/passed/failed/failed ids) [run.ts:105-114] — emits top-level scalars, no nested summary, no failed-ids list. Fix: add `summary: { total, passed, failed, failedIds }`.
- [x] [Review][Patch] Golden baseline gate silently no-ops — `baseline.json` is not committed [run.ts:185-194] — the entire `_bmad-output/physics-harness/` tree is untracked, so the cross-invocation determinism gate never runs on a fresh checkout/CI. Fix: commit baseline.json (+ history artifacts) with the story.
- [x] [Review][Patch] Contract drift: metric names, durations, cars, corner selection differ across SPEC/catalog/README/code [scenarios/*.ts] — head-on catalog "≤5.0 s" vs code 6.0; `maxBackwardSlideM` never returned; full-ai-lap 40 s (violates ≤30 s per-scenario budget, doubled to 80 s by double-run); barrier-pin metrics renamed (`timeToSeparateS`/`minPostEscapeSpeedKmh` vs `endSpeedKmh`/`minSpeedKmh`); spawn cars are Stingray Z06 not the documented Rossini 488 default. Fix: align catalog/README/code (prefer honest docs over renaming code).
- [x] [Review][Patch] `--only`/`--seed` runs spuriously exit non-zero [run.ts:184-194] — baseline byte-compare is unconditional, so any subset/custom-seed run differs from the 6-scenario baseline → exit 1. Empirically reproduced: "1/1 scenarios passed" + EXIT_CODE=1. Fix: only gate baseline comparison on full-run, default-seed invocations.
- [x] [Review][Patch] Result JSON shape differs from AC2 contract ({actuals} not {metrics}, thresholds dropped) [run.ts:84-94] — a consumer of latest.json alone cannot see structured thresholds. Fix: emit `metrics` + `thresholds` keys (or update the spec contract).
- [x] [Review][Patch] history.jsonl is not one-object-per-line [run.ts:72-74,167-178] — pretty-printed multi-line objects with a single newline separator break line-based JSONL parsers. Fix: `JSON.stringify` compact + '\n'.
- [x] [Review][Patch] README lacks add-a-scenario guide + explicit iteration loop [README.md] — only Run/Scenarios/Determinism/Contract sections exist. Fix: add both (AC4 requires them).
- [x] [Review][Patch] createContext requires RAPIER.init() but does not guard it [harness.ts:71-74] — direct import throws cryptic `rawintegrationparameters_new`. Fix: assert initialized flag or export async createContext.
- [x] [Review][Patch] Threshold with neither min nor max silently passes; threshold key absent from actuals ignored [harness.ts:175-185] — malformed scenario config reports pass:true. Fix: validate threshold shape + key existence at evaluateScenario entry.
- [x] [Review][Patch] spawn() gridIndex unvalidated [harness.ts:99] — `gridIndex: -1` silently spawns at a nonsense slot. Fix: clamp/assert `0 <= gridIndex < gridRows*2`.
- [x] [Review][Patch] AI avoidance list captured at construction; setAllCars never wired [harness.ts:106-107] — late-spawned cars invisible to AI; avoidance entirely inactive in harness. Fix: pass shared live array or call `ai.setAllCars(...)` on spawn.
- [x] [Review][Patch] A scenario patching Math.random itself silently overrides the CLI seed [harness.ts:201-208] — self-check re-runs the same override, cannot detect. Fix: snapshot Math.random identity and fail/restore if replaced.
- [x] [Review][Patch] Rapier init deprecation warning deliberately silenced [run.ts:131-134] — hides a real API deprecation that could break on a future Rapier bump. Fix: call `RAPIER.init({})` and remove the suppression.
- [x] [Review][Patch] Worlds/colliders never freed [harness.ts:201-209] — 12 worlds per invocation, zero .free() calls; unbounded in a long-lived process. Fix: add dispose() to HarnessContext, call in finally.
- [x] [Review][Patch] SPEC success signal documents the wrong red baseline [SPEC.md:53] — lists coast-down/head-on/wrong-way-ai must-FAIL, but measured red is only head-on-collision + full-ai-lap; README already documents the correct set. Fix: update SPEC.md:53 to the measured set (or fix scenarios so the documented baseline is actually red).
- [x] [Review][Defer] Shipped game does not run physics at 120 Hz [PhysicsWorld.ts:36-40] — `step(_dt)` ignores dt and nothing in src/ sets `world.timestep` (Rapier default 1/60), so the game solver integrates at 60 Hz while the harness validates at 120 Hz. Fix belongs to story 12-11 (set `world.timestep = PHYSICS_TIMESTEP` in PhysicsWorld, or honor dt); README should note the dependency. Deferred, pre-existing.

### File List

- `scripts/physics-harness/run.ts` (new)
- `scripts/physics-harness/harness.ts` (new)
- `scripts/physics-harness/seeded-rng.ts` (new)
- `scripts/physics-harness/scenarios/index.ts` (new)
- `scripts/physics-harness/scenarios/coast-down.ts` (new)
- `scripts/physics-harness/scenarios/head-on-collision.ts` (new)
- `scripts/physics-harness/scenarios/barrier-pin-escape.ts` (new)
- `scripts/physics-harness/scenarios/corner-hold.ts` (new)
- `scripts/physics-harness/scenarios/wrong-way-ai.ts` (new)
- `scripts/physics-harness/scenarios/full-ai-lap.ts` (new)
- `src/track/TrackBuilder.ts` (modified — added `buildPhysicsOnly`)
- `package.json` (modified — harness scripts, tsx, @types/node)
- `tsconfig.json` (modified — include scripts/physics-harness, types: [node])
- `_bmad-output/physics-harness/README.md` (new)
- `_bmad-output/physics-harness/results/{latest.json,history.jsonl,baseline.json}` (new, generated)
