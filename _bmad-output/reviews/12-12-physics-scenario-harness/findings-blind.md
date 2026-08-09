# Blind Hunter Review — Story 12-12 Physics Scenario Harness

Target: uncommitted working-tree diff (HEAD `9255c10`): `scripts/physics-harness/*`, `src/track/TrackBuilder.ts` (`buildPhysicsOnly`), `package.json`, `tsconfig.json`.

Method: adversarial read of the code, spec (`SPEC.md`), catalog (`scenario-catalog.md`), README, plus live verification — `npm run harness` (seed 1337) and instrumented single-step traces of the physics. Measured baseline on this machine (4/6 pass, determinism verified):

| scenario | result | key actuals |
| --- | --- | --- |
| coast-down | PASS | decelKmh=69.334 (>=28.8), endSpeedKmh=146.666, minSpeedKmh=146.767 |
| head-on-collision | FAIL | timeToRecoverS=6 (>3), minForwardSpeedKmh=-33.008 (<-3.6), brakingStartedS=0.35 |
| barrier-pin-escape | PASS | maxPinTimeS=0 (<=3), endSpeedKmh=68.568 (>=20), minSpeedKmh=14.13 |
| corner-hold | PASS | maxLateralDeviationM=5.052 (<=6), maxForwardSpeedKmh=177.871, cornerT=0.75, cornerSharpness=0.357 |
| wrong-way-ai | PASS | timeToForwardAlignedS=2.617 (<=4), endAlignment=0.578, endSpeedKmh=18.39 |
| full-ai-lap | FAIL | lapsCompleted=0 (>=1), maxWrongWaySeconds=1.992 (<=2), wallPinTimeS=0 (<=4), endSpeedKmh=183.386 |

Determinism: `latest.json` byte-identical to `baseline.json`; both in-process double-run and cross-invocation checks pass.

---

## High

### H1. Coast-down is a false green and does not measure the documented "no ice" baseline
- **Evidence:** `_bmad-output/specs/spec-12-12-physics-scenario-harness/scenario-catalog.md:14-15` — "Expected on baseline (red): decel < 3.6 km/h (≈1 m/s), fails". Measured `decelKmh=69.334 ≥ 28.8` → **PASS** on the un-reworked physics. `SPEC.md:53` also lists `coast-down` among the three scenarios the success signal says must FAIL at baseline.
- **Explanation:** Instrumented trace shows the measurement is collision-dominated, not drag. (a) Anomalous first-step loss: pre-step speed exactly `216.000 km/h` (60 m/s) → `193.18 km/h` after a single 1/120 step (Δ −6.3 m/s) with post-step velocity `(53.44, −0.32, 4.82)` — a spawn-time contact/solver artifact. (b) The spawn heading is not parallel to the road centerline (velocity acquires +4.8 m/s lateral z), so the car drifts off-road and grinds barriers (two contact events at ≈t=0.83 s and ≈t=0.90 s). (c) Pure drag+damping+engine-brake would give only ≈2 m/s² (damping 0.03 → ~1.8 m/s²; drag ≈0.06 m/s²; engine brake negligible in top gear), vs measured ≈9.6 m/s² — i.e. ~76% of the reported decel comes from collisions. The harness has no ground collider at all (`buildPhysicsOnly` = barriers only), so the "no ice / no ground friction" state the catalog describes is not even representable.
- **Fix:** Spawn on the road centerline at exact tangent heading; verify zero collider overlap against the real barrier geometry before the first step; re-derive the baseline. Either add an actual frictionless ground collider if pure-drag is the intent, or document that the metric includes barrier contacts and re-baseline the threshold to the real (much higher) number. Do not let 12-11 tune against a number produced mostly by spawn collisions.

### H2. CAP-1 is violated: the shipped game does not run physics at 120 Hz; the harness assumes it does
- **Evidence:** `src/physics/PhysicsWorld.ts:36-40` — `step(_dt, eventQueue)` ignores its `dt` entirely and only calls `world.step(eventQueue)`. There is zero `world.timestep =` assignment anywhere in `src/` (grep). Rapier's library default is empirically `world.timestep = 0.01666666753590107` (1/60). The harness forces `world.timestep = PHYSICS_DT` (1/120) at `scripts/physics-harness/harness.ts:73`, and `SPEC.md:21` asserts the harness runs "at the real 120 Hz fixed timestep".
- **Explanation:** In the game, `CarController.update` is driven by the 1/120 accumulator (`Game.ts` `PHYSICS_TIMESTEP`), but the Rapier solver it feeds integrates at 1/60. Impulse/force magnitudes tuned and validated at 120 Hz in this harness will behave differently when shipped at 60 Hz — the exact fidelity the gate is supposed to protect. The harness is the reference, not the game.
- **Fix:** In story 12-11 (or with the harness), set `world.timestep = PHYSICS_TIMESTEP` in `PhysicsWorld` (or honor `dt`), and note in the README that the harness's 120 Hz assumption depends on that fix landing.

### H3. SPEC success signal documents the wrong red baseline — two of three "must-fail" scenarios are green
- **Evidence:** `SPEC.md:53` — "sees `coast-down`, `head-on-collision`, and `wrong-way-ai` FAIL ... (the documented red baseline)". Measured: only `head-on-collision` FAILs; `coast-down` and `wrong-way-ai` PASS. `README.md:51-55` documents a *different* red set (only `head-on-collision` and `full-ai-lap` fail, "the other four pass"), which matches reality.
- **Explanation:** The deliverable's own canonical contract contradicts both the README and the measured output. Anyone following the spec's success signal will look for three red scenarios, see two green ones, and (reasonably) conclude the harness or physics is broken. The contract should name the scenarios that are actually red.
- **Fix:** Update `SPEC.md:53` to the measured/README set (head-on + full-ai-lap), or fix the scenarios so the documented baseline is actually red (see H1, H4).

### H4. `wrong-way-ai` is green on the un-reworked AI, contradicting the catalog's documented baseline
- **Evidence:** `scenario-catalog.md:50` — "Expected on baseline (red): AI stays backward, fails." Measured `timeToForwardAlignedS=2.617 ≤ 4.0` → **PASS**. `README.md:52` calls the backward-recovery failure ("backward-braking bug") a headline 12-11 fix target.
- **Explanation:** The scenario that is supposed to demonstrate the AI-stays-backward bug on baseline recovers in 2.6 s on the *current* (pre-12-11) AI. As a regression gate it has no red phase — 12-11's fix will turn a scenario green that is already green, so nothing is actually gated.
- **Fix:** Tighten the scenario so the baseline genuinely exhibits the bug (e.g. lower spawn speed, longer required forward-alignment sustain, stronger backward initial velocity) and verify it fails on HEAD before declaring it the AC4 gate. Confirm whether this is a code-vs-contract drift or a threshold that got loosened.

---

## Medium

### M1. `latest.json` is missing the CAP-3 `summary` block (total, passed, failed, failed ids)
- **Evidence:** `SPEC.md:29` requires "`latest.json` has a `summary` block (total, passed, failed, failed ids)". `run.ts:105-114` `buildReport` emits `{ harness, seed, total, passed, failed, results }` — no `summary`, no failed-ids list.
- **Explanation:** Any consumer/CI parsing the documented shape breaks. This is a direct, checkable spec non-conformance in the deliverable's own output format.
- **Fix:** Add `summary: { total, passed, failed, failedIds }` to the report.

### M2. Golden baseline gate is silently skipped — `baseline.json` is not committed
- **Evidence:** `README.md:48-49` — "`baseline.json` (committed) is the golden red baseline at commit `9255c10...`". `git status` shows the entire `_bmad-output/physics-harness/` directory untracked (the baseline file is *not* in the commit). `run.ts:185-194` only diffs against `BASELINE_JSON` when the file happens to exist locally.
- **Explanation:** The cross-invocation determinism gate (the "committed golden" guardrail) never runs on a fresh checkout or in CI — it silently no-ops. The byte-identical result I reproduced was verified only because `baseline.json` exists locally as an untracked file.
- **Fix:** Commit `baseline.json` (and the history/log artifacts if intended) as part of the story commit.

### M3. Head-on metric can false-pass via `Infinity`: `minForwardSpeedKmh` is only ever set inside the braking branch
- **Evidence:** `scripts/physics-harness/scenarios/head-on-collision.ts` initializes `minForwardSpeedKmh` to `Infinity` and updates it only when the braking branch fires (this run fired at `brakingStartedS=0.35`, so it failed correctly; the latent path is unexercised). `run.ts:150` compares `JSON.stringify(first.actuals)` — `Infinity` serializes to `null`, so the determinism double-run masks it. `SPEC.md:25` requires "all metrics are numbers".
- **Explanation:** If braking detection ever fails to trigger (threshold, direction convention, or AI-path change), the metric stays `Infinity`, trivially satisfies `>= -3.6`, and the scenario reports green — a silent regression in the exact scenario meant to catch the backward-braking bug.
- **Fix:** Treat non-finite actuals as failures in `evaluateScenario` (`harness.ts:173-198`), or seed with a large finite sentinel plus an explicit "brake was ever applied" gate.

### M4. Contract drift: metric names, durations, car id, and corner selection differ across SPEC/catalog/README/code
- **Evidence:**
  - head-on: catalog "≤ 5.0 s simulated" vs code `durationS: 6.0`; catalog metric `maxBackwardSlideM` is never returned by the code.
  - full-ai-lap: catalog:56 "≤ 30 s simulated" vs code 40 s; also violates `SPEC.md:42` "Each scenario ≤ ~30 s" (doubled to 80 s of sim per invocation by the double-run at `run.ts:147-156`).
  - barrier-pin: catalog:30 metrics `timeToSeparateS`/`minPostEscapeSpeedKmh`/`maxPinTimeS` vs code `maxPinTimeS`/`endSpeedKmh`/`minSpeedKmh` vs request-blind:20 `maxPinTimeS`/`endSpeedKmh` — three different metric-name sets across three documents.
  - corner-hold: request-blind:21 and README:28 say "highest-curvature corner", but the code uses a fixed `cornerT=0.75` (measured `cornerSharpness=0.357`). Indianapolis has a tighter point elsewhere (min curvature radius 4.53, `src/track/__tests__/TrackGeometry.test.ts:219`), so the scenario may not be testing the documented worst case — risking a false green if the real apex would wash the car out.
  - Spawn car: `SPEC.md:57` and catalog:8 assume default **Rossini 488**; `coast-down.ts` spawns **stingray-z06** (`CarConfigs.ts:184/188`). Decel/drag depend on the car, so the measured 69.334 km/h belongs to a Stingray, not the documented default.
- **Explanation:** The tuning gate's thresholds and narrative reference metrics/durations/cars the code doesn't emit — anyone diffing README vs catalog vs JSON will see phantom metrics.
- **Fix:** Make catalog/README/code agree on exact metric names, durations, and the corner-selection rule; either implement true highest-curvature selection or rename the scenario description to match the fixed `cornerT`.

---

## Low

### L1. Rapier init deprecation warning is deliberately silenced
- **Evidence:** `run.ts:131-134` — `console.warn = () => {}` wraps `RAPIER.init()`. The warning fires live: "using deprecated parameters for the initialization function; pass a single object instead".
- **Explanation:** The suppression hides a real API deprecation; a future Rapier bump could break init silently with no warning visible.
- **Fix:** Call `RAPIER.init({})` and remove the suppression.

### L2. Worlds and colliders are never freed
- **Evidence:** `harness.ts:201-209` returns without disposal; `createContext` allocates a `RAPIER.World` plus barrier bodies; `run.ts:147-156` runs each scenario twice → 12 worlds per invocation with zero `.free()` calls anywhere in `scripts/physics-harness/`.
- **Explanation:** Bounded by the CLI process lifetime, so not a leak in CI today. But if the harness is ever imported into a long-lived process (Vitest runner, dev-server watcher, tuning loop), Rapier WASM-side worlds accumulate and memory grows unbounded.
- **Fix:** Add a `dispose()` to `HarnessContext` (free bodies then world) and call it from `runScenarioDeterministic`'s `finally`.

### L3. Step-1 spawn anomaly is unexplained (speculative)
- **Evidence:** Instrumented coast-down: pre-step `216.000 km/h` → `193.18 km/h` after the first 1/120 step, velocity `(53.44, −0.32, 4.82)`. A `world.intersectionPairsWith` probe reported 0 overlapping colliders at spawn, but the probe likely passed a body where a collider was expected (Rapier API), and the barrier build merges 800 divisions into just **2** rigid bodies, so a merged collider spanning the arc could overlap the spawn cell undetected.
- **Explanation:** A 6.3 m/s single-step stall with lateral velocity acquisition is a collision response. If it is a spawn-penetration, it contaminates coast-down (H1) and any metric measured in the first fractions of a second.
- **Fix:** Verify overlap using `ctx.world.intersectionPairsWith(collider)` against the actual barrier colliders before stepping, and re-check the spawn y/heading against the merged barrier geometry. Mark this resolved before trusting H1's numbers.

---

## Positive confirmations (verified, not findings)

- Determinism: in-process double-run and cross-invocation (`latest.json` byte-identical to `baseline.json`) both pass on seed 1337.
- `mulberry32` seeding + `finally` restore (`harness.ts:206-208`) leaves `Math.random` unpatched after runs.
- `TrackBuilder.buildPhysicsOnly` runs headless in plain Node (no DOM/fetch); type-checked by `tsc`, not bundled into `dist/`.
- The four non-red scenarios behave as the README documents; head-on's backward-slide failure reproduces the "backward-braking bug".
