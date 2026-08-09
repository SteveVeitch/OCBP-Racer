# Acceptance Auditor Findings — Story 12-12 Physics Scenario Harness

Review target: UNCOMMITTED working-tree changes (harness `scripts/physics-harness/`, `TrackBuilder.buildPhysicsOnly`, `package.json`, `tsconfig.json`, artifacts `_bmad-output/physics-harness/`).

Baseline commit: `9255c10e058718ba3f6b4a94f524a72de23f49a4` (current HEAD).

## Method

Static read of SPEC, scenario-catalog, story, ATDD checklist, and all diff files; plus independent runtime verification:

- Ran all 6 scenarios twice each under the seeded RNG via `tsx` (no `latest.json`/`history.jsonl` written) — all deterministic (`ALL_DETERMINISTIC=true`), wall-clock ~1.6 s total.
- Ran `npm test` — **20 files / 254 tests passed, exit 0**.
- Ran `npm run build` (`tsc && vite build`) — clean; `dist/` contains **no harness chunk** (only index/postprocessing/loaders/Game/test-harness/three/WallHitTracker).
- Ran `npm run harness -- --only coast-down --json <tmp>` — reproduced the subset-run exit-code defect (see F-7).
- SHA-256 of `latest.json` == `baseline.json` (identical bytes) — cross-invocation determinism corroborated.

Note: the `--only` verification run appended one additional entry to the (untracked) `history.jsonl`.

---

## Findings

### F-1 — Result JSON shape differs from the AC/CAP-2 contract (`{scenario, pass, duration, metrics, thresholds}`)
- **Affects:** AC2, CAP-2, SPEC CAP-2 success clause.
- **Evidence:** AC2/story: "Every scenario reports: `{ scenario, pass, duration, metrics: {...}, thresholds: {...} }`". Catalog: "each reports `{ scenario, pass, duration, metrics, thresholds }`". Serialized per-result record (`run.ts:84-94` `resultToRecord`) is `{scenario, track, pass, durationS, steps, actuals, failures}` — `metrics` → `actuals`, `duration` → `durationS`, `thresholds` key **dropped entirely**. `latest.json:8-20` confirms. Thresholds are only recoverable from source (`scenarios/*.ts`) and as strings inside `failures[].threshold` for failing scenarios.
- **Judgment:** **MINOR-DEVIATION (cosmetic/shape).** All data is present and machine-readable; no threshold is lost for a consumer with source access. But a consumer of `latest.json` alone cannot see structured thresholds, and the documented key names are not honored. Not a material functional gap.

### F-2 — Scenario-file export shape differs from catalog contract
- **Affects:** AC2, catalog ("Each scenario file exports `{ id, setup(world, seed), run(steps), metrics, thresholds }`"), ATDD `ScenarioDef` (`setup(ctx)` / `run(ctx)` / `thresholds`).
- **Evidence:** Actual exported shape (`harness.ts:165-171` `Scenario`) is `{id, trackId, durationS, thresholds, run(seed)}`. `setup`/`metrics` fields are folded into `run()` (e.g. `coast-down.ts:17-32`). Catalog/ATDD contract shape not honored.
- **Judgment:** **MINOR-DEVIATION (cosmetic).** Self-contained scenarios work; the documented extension seam (`setup`/`metrics` exports) is absent, which also weakens the "how to add a scenario" story (see F-8).

### F-3 — `latest.json` has no `summary` block and no failed-ids list
- **Affects:** AC3 ("`latest.json` includes a `summary` block: total scenarios, passed, failed, and the list of failed scenario ids"), CAP-3.
- **Evidence:** `buildReport` (`run.ts:105-114`) returns `{harness, seed, total, passed, failed, results}` — top-level scalars, no nested `summary`, and **no failed-ids array**. `latest.json:1-7` confirms. Failed ids are derivable (`results[].pass === false`) but not listed.
- **Judgment:** **MINOR-DEVIATION.** The `summary` block and failed-ids list are literal AC3 requirements; the data is present in different structure. Functionally gateable (non-zero exit + `failed > 0`), but the CI-consumer contract wording is unmet.

### F-4 — `history.jsonl` is not one-JSON-object-per-line
- **Affects:** AC3 ("appends to `history.jsonl` (one JSON object per line, with commit + timestamp)"), CAP-3.
- **Evidence:** `run.ts:167-178` appends `formatJson(...)` (`JSON.stringify(v, null, 2)`, `run.ts:72-74`) + `'\n'`. Result file is pretty-printed multi-line objects concatenated with a single newline separator — e.g. entry 1 spans `history.jsonl:1-108`, entry 2 `:109-216` (now 3 entries / 239 lines after verification). A standard line-based JSONL parser fails on this file; only a concatenated-JSON parser works.
- **Judgment:** **MINOR-DEVIATION.** Commit+timestamp are present per entry; the line-oriented format clause is not satisfied.

### F-5 — Catalog spawn-car defaults not honored (Rossini 488 → Stingray Z06 everywhere)
- **Affects:** catalog spawn specs ("Player car (Rossini 488 default)" for `coast-down`, `head-on-collision`), SPEC assumption ("default car config (Rossini 488) unless a scenario specifies otherwise").
- **Evidence:** `coast-down.ts:19` spawns `stingray-z06`; `head-on-collision.ts:25-26` spawns `stingray-z06` + `weissach-gt3`; `barrier-pin-escape.ts:21`, `corner-hold.ts:37`, `wrong-way-ai.ts:22`, `full-ai-lap.ts:22` all use `stingray-z06`.
- **Judgment:** **MINOR-DEVIATION.** Scenarios do specify a `carId` explicitly (within the letter of the assumption), and thresholds were NOT retuned — but the catalog's documented spawns for `coast-down`/`head-on-collision` are not what runs. Because car config (mass/engine/brake) changes measured physics, this is doc/contract drift, not a functional defect. Measured margin on `coast-down` (decelKmh 69.3 vs threshold 28.8) is large, so the choice is not threshold-trimming in disguise.

### F-6 — `barrier-pin-escape` metrics renamed vs catalog
- **Affects:** catalog metrics (`timeToSeparateS`, `minPostEscapeSpeedKmh`, `maxPinTimeS`) / thresholds (`maxPinTimeS ≤ 3.0`, `minPostEscapeSpeedKmh ≥ 20`).
- **Evidence:** `barrier-pin-escape.ts:14-18,49-54` uses `maxPinTimeS`, `endSpeedKmh`, `minSpeedKmh`; threshold `endSpeedKmh ≥ 20`. `timeToSeparateS` is dropped; `minPostEscapeSpeedKmh` is renamed `endSpeedKmh`. `README.md:27` documents the renamed metric.
- **Judgment:** **MINOR-DEVIATION (naming).** Intent (car separates and re-accelerates) preserved; catalog metric names not honored. `corner-hold` (`maxForwardSpeedKmh` added, `cornerT`/`cornerSharpness`) and `wrong-way-ai` (alignment `> 0.5` sustained 0.25 s vs catalog "`dot > 0`") similarly encode stricter/extra metrics — the strictness direction is safe (harder to pass), not a weakening.

### F-7 — `--only` / `--seed` runs spuriously exit non-zero (baseline byte-compare is unconditional)
- **Affects:** AC3 exit-code contract, AC4 `--only` fast-iteration workflow, CAP-4.
- **Evidence:** `run.ts:184-194` compares the run's `latest.json` bytes against the committed `baseline.json` on **every** run, unconditionally. For a subset run (`--only`) or custom seed, the report always differs from the 6-scenario baseline, forcing `allPass = false` → exit 1. **Empirically reproduced:** `npm run harness -- --only coast-down --json <tmp>` printed `[PASS] coast-down`, `1/1 scenarios passed`, yet exited `EXIT_CODE=1` with `determinism: latest.json DIFFERS from baseline.json`. The README documents `--only` and `--seed` (`README.md:13-14`) as fast-iteration flags, so this defeats the intended iteration loop.
- **Judgment:** **MINOR-DEVIATION / defect (functional).** Baseline comparison should only gate full-run, default-seed invocations. This is the most actionable finding.

### F-8 — README lacks "how to add a scenario" and an explicit iteration-loop section
- **Affects:** AC4 ("README documents: what each scenario measures, how to add a scenario, how to run, and the 'Open Code iteration loop'"), CAP-4.
- **Evidence:** `_bmad-output/physics-harness/README.md` has Run, Scenarios table, Determinism, Contract with 12-11, Architecture. No "add a scenario" guide and no explicit run → read JSON → tune → re-run → compare loop (iteration is only implied by the determinism/baseline prose). The scenario export contract (F-2) is also undocumented.
- **Judgment:** **MINOR-DEVIATION.** Scenario table + how-to-run are present; two of AC4's four documented sub-items are missing.

### F-9 — `full-ai-lap` runs 40 s simulated vs catalog "≤ 30 s simulated"
- **Affects:** catalog duration (`full-ai-lap`: "Duration: ≤ 30 s simulated"), SPEC constraint ("Each scenario ≤ ~30 s simulated so `npm run harness` completes in seconds (< 60 s wall-clock)").
- **Evidence:** `full-ai-lap.ts:14` `durationS: 40.0`; `latest.json:90-92` (`durationS: 40`, `steps: 4800`). Story dev notes predicted ≤ ~30 s on the longest track.
- **Judgment:** **MINOR-DEVIATION.** The hard constraint (< 60 s wall-clock) is still met — measured total wall-clock across all 6 scenarios (double-run) ≈ 1.6 s. The catalog's per-scenario simulated budget is exceeded. Note the AI still fails `lapsCompleted ≥ 1` in 40 s, so the extension did not relax a threshold.

### F-10 — Red-baseline composition differs from SPEC/story/ATDD prediction (disclosed, thresholds not weakened)
- **Affects:** AC5 red-baseline clause, SPEC "Success signal" ("sees `coast-down`, `head-on-collision`, and `wrong-way-ai` FAIL"), ATDD red-phase static check.
- **Evidence:** Story AC5: "with the current (buggy) physics, `coast-down`, `head-on-collision`, and `wrong-way-ai` should FAIL." Measured (committed artifacts + independently re-run): `head-on-collision` FAIL (timeToRecoverS=6, minForwardSpeedKmh=-33.0) and `full-ai-lap` FAIL (lapsCompleted=0); `coast-down` PASS (decelKmh=69.3 ≥ 28.8) and `wrong-way-ai` PASS (timeToForwardAlignedS=2.617 ≤ 4.0); `barrier-pin-escape`/`corner-hold` PASS. Thresholds verified against `scenario-catalog.md` and are **not weakened** (exact match for all six scenarios).
- **Judgment:** **MINOR-DEVIATION (documented/disclosed).** The completion notes (`stories/12-12...md:185-187`) explicitly record this deviation and that thresholds were not weakened. The harness correctly measures reality; the predicted-vs-actual red list is a spec-memlog coordination item for story 12-11 (coast-down/wrong-way-ai become regression guardrails). Not a defect in the harness; a discrepancy in the SPEC/story prediction.

### Confirmed-clean items (no findings)

- **AC1 real-physics runner:** `RAPIER.init()` Node-safe wasm init (`run.ts:133`) — not `PhysicsWorld.init()` (which `fetch`es `/rapier_wasm3d_bg.wasm`, `src/physics/PhysicsWorld.ts:16-24`). Real `RAPIER.World` gravity −30 (`harness.ts:72`). Real barrier colliders via `buildPhysicsOnly` → `createBarrierCollision` (`TrackBuilder.ts:227-234`, `:339-387`) — no road mesh, no canvas textures, no DOM. Real `CarFactory`/`CarController`/`AIController` (`harness.ts:84,97-108`). 120 Hz fixed timestep (`PHYSICS_DT = 1/120`, `world.timestep`, `harness.ts:22,73,120-126`); pure-120 Hz documented (ATDD allows "pick one, document"). `Math.random` seeded (mulberry32, `seeded-rng.ts:7-34`) with restore in `finally` (`harness.ts:201-209`); `AIController` consumes `Math.random` only for `startDelay` (`AIController.ts:109`). Empirically bit-reproducible (double-run identical + baseline==latest SHA-256). **PASS.**
- **AC2 fail semantics:** `evaluateScenario` (`harness.ts:173-198`) fails a scenario iff any threshold is crossed; missing metric ⇒ failure (`actual: NaN, threshold: 'missing metric'`); all metrics numeric. **PASS** (shape deviations in F-1/F-2/F-5/F-6).
- **AC3 write path:** `latest.json` written (`run.ts:165`), `history.jsonl` appended with `ts` + `commit` (`run.ts:167-178`), `baseline.json` written under `--baseline` (`run.ts:180-182`) and present/identical to `latest.json`; exit non-zero on any fail (`run.ts:199`). Full-run determinism byte-check passes. Deviations in F-3/F-4/F-7. Note: `baseline.json` is currently **untracked** (whole change is uncommitted — expected for an uncommitted-diff review; will be committed with the story).
- **AC5 no-regression:** `npm test` 254/254 exit 0; `npm run build` (tsc + vite) clean; harness included in tsconfig (`tsconfig.json` include `scripts/physics-harness`, `types: ["node"]`) but **not** in `dist/`; no uncaught errors; deterministic. Red-list deviation in F-10.
- **SPEC constraints:** Node-safe wasm init ✓; no canvas-texture/asphalt path ✓; seeded `AIController.startDelay` ✓; minimal tooling (only `tsx` + `@types/node` added) ✓; additive script (plain Node, not a Vitest test) ✓; `< 60 s` wall-clock ✓ (≈1.6 s measured); explicit units in every metric name (Kmh/S/M) ✓. `full-ai-lap` 40 s simulated exceeds the ~30 s per-scenario budget (F-9).

---

## Verdicts

| Item | Verdict |
|---|---|
| **AC1** Headless real-physics runner | **PASS** |
| **AC2** Scenario catalog + pass/fail thresholds | **MINOR-DEVIATION** (result-shape F-1, export-shape F-2, spawn-car F-5, metric-name F-6 — all cosmetic/naming; fail semantics correct) |
| **AC3** Results to disk | **MINOR-DEVIATION** (no `summary`/failed-ids F-3, non-JSONL history F-4, `--only`/`--seed` exit-code defect F-7; latest/history/baseline/non-zero-exit otherwise correct) |
| **AC4** Documented workflow | **MINOR-DEVIATION** (README missing add-a-scenario + explicit iteration loop F-8; `--only`/`--json` flags exist but `--only` exit code broken F-7) |
| **AC5** No regression | **PASS** (254/254, build clean, not in dist, deterministic, no uncaught errors; red-list composition deviation F-10 is disclosed and thresholds verified unweakened) |

| SPEC constraint | Verdict |
|---|---|
| Node-safe wasm init (not `PhysicsWorld.init()`) | **PASS** |
| No canvas-texture/asphalt path | **PASS** |
| Seeded `AIController.startDelay` | **PASS** |
| Minimal tooling (tsx + @types/node only) | **PASS** |
| tsconfig-included but not in `dist/` | **PASS** |
| `< 60 s` wall-clock | **PASS** |
| Each scenario ≤ ~30 s simulated | **MINOR-DEVIATION** (`full-ai-lap` 40 s; F-9) |
| Explicit units | **PASS** |

**No material AC violations.** Two functional defects worth fixing: F-7 (subset/custom-seed runs spuriously exit 1) and the F-3/F-4 literal contract gaps (`summary` + failed-ids, line-delimited `history.jsonl`). All remaining deviations are cosmetic/documentation drift that does not affect the harness's measured correctness, determinism, or CI-gateability.
