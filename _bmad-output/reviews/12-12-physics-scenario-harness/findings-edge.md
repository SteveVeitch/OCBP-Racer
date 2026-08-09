# Edge Case Hunter — Story 12-12 Physics Scenario Harness

Scope: uncommitted harness diff — `scripts/physics-harness/*`, `src/track/TrackBuilder.ts` (`buildPhysicsOnly`), `package.json`, `tsconfig.json`. All edge cases below were verified against the actual code; key behaviors were additionally confirmed empirically with `tsx` probes (see Verification Notes).

Only genuinely unhandled edges are reported. Findings are ranked by likelihood × impact on harness correctness or determinism.

---

## HIGH

### 1. Non-finite actuals silently PASS thresholds and mask determinism mismatches

- **Location:** `scripts/physics-harness/harness.ts:176-185` (evaluateScenario), `scripts/physics-harness/run.ts:150` (self-check), `run.ts:76-82` (roundActuals)
- **Trigger:** a scenario returns `NaN` or `±Infinity` for a metric — e.g. a physics blow-up makes `forwardSpeedMs` NaN, or a scenario loop never runs (`durationS: 0` → `coast-down.ts:21` leaves `minSpeedKmh = Infinity`).
- **Today:** `NaN < thr.min` and `NaN > thr.max` are both `false`, so the metric records **no failure** and `pass` stays true. Same for `Infinity` against a `min`-only threshold (`Infinity < 10` is false). Worse, `roundActuals` passes non-finite through (`Number.isFinite(v) ? round : v`) and `JSON.stringify(NaN)`/`Infinity` emit `null`, so the determinism self-check compares `"null" == "null"` and reports **byte-identical** — a NaN run is considered deterministic.
- **Fix:** reject non-finite actuals in `evaluateScenario`: `if (!Number.isFinite(actual)) failures.push({metric, actual, threshold:'non-finite'})`. Optionally hard-fail in `roundActuals`/self-check.

### 2. NaN **velocity** is never guarded; only NaN position is

- **Location:** `src/physics/CarController.ts:442-462` (enforceGround) vs `scripts/physics-harness/harness.ts:120-126` (step) and `harness.ts:113-115` (`forwardSpeedMs` reads raw `getVelocityRef()`)
- **Trigger:** any force/solver NaN contaminates `body.linvel()` while `translation()` stays finite.
- **Today:** `enforceGround` checks only `pos` NaN. A NaN `linvel` propagates through `applyGripForce`/`applyBrake`/`applyDrag` (NaN × impulse), `forwardSpeedMs` returns NaN, and — per Finding 1 — the metric silently passes and the self-check passes. `CarController.getSpeed()` masks NaN via `vel.x || 0` but the harness's `forwardSpeedMs` does not.
- **Fix:** NaN-guard linvel in the harness `step()` (or `forwardSpeedMs`): if any velocity component is non-finite, zero the body's linvel/angvel for that handle before `world.step()`.

---

## MEDIUM

### 3. head-on-collision `timeToRecoverS` can be trivially 0 (recoverStep == brakingStep)

- **Location:** `scripts/physics-harness/scenarios/head-on-collision.ts:38-54`
- **Trigger:** at the frame braking engages, `fwd` is in `[0, 3)` m/s (collision has slowed the car but not yet reversed it). Both `brakingStep = i` and `recoverStep = i` are set in the same iteration; `(recoverStep - brakingStep) * dt` = 0.
- **Today:** `timeToRecoverS = 0` passes `{max: 3.0}` even though the car subsequently reverses to −33 km/h (as the current baseline shows), because nothing requires a negative-forward-speed episode before "recovery". The metric measures "braking engaged, car happened to be ≥ 0 on that exact frame," not recovery from backward slide.
- **Fix:** gate `recoverStep` on a prior negative window: only record recovery after `minForwardSpeedKmh < 0`, and reset `recoverStep` when `fwd` dips negative again. (The `brakingStep === -1 || recoverStep === -1 → durationS` sentinel is otherwise handled correctly.)

### 4. `--seed` values are silently coerced

- **Location:** `scripts/physics-harness/run.ts:54`
- **Trigger:** `--seed 0`, `--seed abc`, `--seed 1.5`, `--seed -5`.
- **Today:** `Number(v) || DEFAULT_SEED` turns `0`/`NaN` into seed 1337 (user cannot select seed 0); `1.5` runs physics with `mulberry32(1.5 >>> 0) === mulberry32(1)` but the report/baseline records `seed: 1.5`; `-5` silently wraps to 4294967291. Consequences: a `--baseline` written with `--seed 1.5` will byte-mismatch a later `--seed 1` run despite identical physics (spurious determinism failure); `--seed 0` users silently get the default.
- **Fix:** parse explicitly: reject non-integers/negatives with a usage error, or normalize with a documented `seed >>> 0` before storing in the report.

### 5. `--only` id validation is partial

- **Location:** `scripts/physics-harness/run.ts:44-45`, `run.ts:136-142`
- **Trigger:** `--only coast-down,bogus`; `--only coast-down,coast-down`; `--only` at end of argv; `--only=coast-down`.
- **Today:** unknown ids are silently dropped (filter returns matches; the `selected.length === 0` guard only fires when *all* ids are unknown). Duplicates are not deduped, so the scenario runs twice in the loop and appears twice in the report. `--only` with no value → `''` → `opts.only = []` → **all** scenarios run. `--only=coast-down` is not recognized and silently runs all.
- **Fix:** validate every id against `scenarios` (error + exit 2 on any unknown), dedupe, and treat a bare `--only` / unsupported `--only=...` as an error instead of "run everything."

### 6. 200-sample `getClosestT` resolution corrupts lateral/wrong-way metrics on a 1.4 km track

- **Location:** `scripts/physics-harness/scenarios/full-ai-lap.ts:35,47`, `wrong-way-ai.ts:39`; spline sampling in `src/track/SplinePath.ts:36-51`
- **Trigger:** `getClosestT(p, 200)` on `indianapolis` (~1.4 km) yields ~7 m between samples.
- **Today:** the "lateral" distance `p.distanceTo(spline.getPoint(closestT))` mixes up to ~3.5 m of *along-track* sample error plus a constant ~0.5 m vertical offset (car at y≈0.5, spline at y=0) into the wall-pin metric. A car near the `5.5 m` pin boundary can be miscounted as pinned or missed; `alignment` tangents carry direction error from the 7 m spacing. Same measurement noise affects `corner-hold.ts:47` (1000 samples there, so smaller).
- **Fix:** sample 2D (xz) distance with a higher count (≥1000) in the harness metrics, and drop the y-component when comparing to road-width thresholds.

### 7. `lapsCompleted` is not a physical-lap measurement

- **Location:** `scripts/physics-harness/scenarios/full-ai-lap.ts:57` using `AIController.getLap()` (`src/ai/AIController.ts:393-422, 428-430`)
- **Trigger:** any AI lap that is completed while `AIController`'s `currentT` ratchet or a recovery teleport masks the wrap.
- **Today:** `currentT` is a window-min over 50 samples *starting at targetT (look-ahead)*, which empirically runs ahead of the car (instrumented run: car still ~1.4 m past the grid at t=1 s while `currentT = 0.991`). The lap counter increments only on `prevT > 0.9 && closestT < 0.1` inside `updateTargetT`, and `teleportToSpline()` (`AIController.ts:436-450`) rewrites `currentT` directly, bypassing that check — a recovery teleport that crosses the start line silently loses a lap. The scenario therefore measures the AI's internal t-heuristic, not whether the car physically crossed the line.
- **Fix:** derive laps in the harness from an independent line-crossing (e.g., cumulative distance traveled along `getClosestT` points, or a start/finish plane test) instead of `ai.getLap()`.

---

## LOW

### 8. `createContext` requires `RAPIER.init()` but does not guard it

- **Location:** `scripts/physics-harness/harness.ts:71-74` (world construction)
- **Trigger:** any consumer importing `harness.ts` directly (vitest, another script) and calling `createContext` without first `await RAPIER.init()`.
- **Today:** throws a cryptic `Cannot read properties of undefined (reading 'rawintegrationparameters_new')` (verified) rather than a clear error. `run.ts:133` handles init, but the exported module API doesn't.
- **Fix:** assert an initialized flag (e.g., module-level `let rapierInitialized`) in `createContext` and throw `'call RAPIER.init() before createContext()'`, or export an async `createContext` that awaits init.

### 9. A threshold with neither `min` nor `max` silently passes; a threshold key with no corresponding actual is ignored

- **Location:** `scripts/physics-harness/harness.ts:175-185`
- **Trigger:** `thresholds: { m: {} }` or a threshold entry whose metric is never returned by `run()`.
- **Today:** the inner `if/else if` skips both bounds → no failure; a metric absent from `actuals` but present in `thresholds` is never iterated (only the reverse direction, missing actual, is caught). A malformed scenario config reports `pass: true`.
- **Fix:** validate at `evaluateScenario` entry that every threshold has ≥1 finite bound and that every threshold key exists in `actuals`.

### 10. `spawn()` `gridIndex` is unvalidated

- **Location:** `scripts/physics-harness/harness.ts:99` → `src/track/Track.ts:93-105`
- **Trigger:** negative or oversized `gridIndex` (e.g., `-1` → `row=-1, col=-1` → car placed ahead of the line and laterally offset −3.75 m; no error).
- **Today:** silently spawns at a nonsense grid slot; a harness author typo (e.g., `gridIndex: -1`) would not be surfaced.
- **Fix:** clamp/assert `0 <= gridIndex < gridRows*2` in `spawn()`.

### 11. AI avoidance list is captured at construction; cars spawned later are invisible

- **Location:** `scripts/physics-harness/harness.ts:106-107` (`new AIController(car, spline, difficulty, opts.allCars ?? [])`); `src/ai/AIController.ts:464-466` exposes `setAllCars` but the harness never calls it.
- **Trigger:** a scenario that spawns an AI first and a second car after it, expecting avoidance.
- **Today:** the fresh `[]`/passed array is snapshotted; `setAllCars` is never wired into the harness, so late-spawned cars are invisible to the AI. Current scenarios pass no `allCars` at all, so avoidance is entirely inactive in the harness — diverging from the game's multi-car behavior.
- **Fix:** pass a shared live array (`ctx.cars.map(h => h.car)` maintained by `spawn`) or call `ai.setAllCars(...)` on each `spawn`.

### 12. A scenario that patches `Math.random` itself silently overrides the CLI seed

- **Location:** `scripts/physics-harness/harness.ts:201-208` (`runScenarioDeterministic`)
- **Trigger:** a future scenario calls `seedRandom(otherSeed)` internally (nesting is otherwise safe — `restoreRandom()`'s double-call is a no-op and the `finally` restores the native fn; verified).
- **Today:** the nested patch replaces the harness seed for the rest of that run; the determinism self-check re-runs the *same* scenario with the *same* override, so it cannot detect that the CLI `--seed` was overridden. The `--seed` flag silently loses effect for that scenario.
- **Fix:** snapshot `Math.random` identity before `scenario.run` and fail/restore if the scenario replaced it.

---

## Verification Notes

Empirically confirmed with `tsx` against the working tree:

- `evaluateScenario` with `{a: Infinity, b: NaN, c: 25}` + `{a:{min:10}, b:{max:5}, c:{min:0,max:20}}` → only `c` fails; `Infinity` and `NaN` pass. Missing-metric failures are correctly recorded (`actual: null` after JSON).
- The both-min-and-max "else-if" probe (`actual > max` with `min` defined) **is handled correctly** (failure recorded) — not reported.
- `mulberry32(0)` is non-degenerate; negative seeds wrap to `>>> 0`; `--seed 0/abc` → `Number(...) || DEFAULT_SEED` → 1337; `--seed 1.5` accepted.
- `new RAPIER.World(...)` before `RAPIER.init()` throws `rawintegrationparameters_new`.
- `restoreRandom()` twice is safe; re-seeding after a double restore works.
- Instrumented 40 s seeded `full-ai-lap` run: car physically drives (speeds up to 260 km/h) while `AIController.currentT` ratchets ahead of the car (car ~1.4 m past grid at t=1 s, `currentT = 0.991`) and `getLap()` never exceeds 0 — corroborating Findings 2/7 and the current `lapsCompleted: 0` baseline failure.

## Probed and confirmed HANDLED (not reported)

- Missing metric (`actual === undefined`) → failure recorded (`harness.ts:177-180`).
- Metric exceeding `max` when `min` is also defined → failure recorded (else-if chain is correct).
- Scenario throwing mid-run → `finally` restores `Math.random`, error propagates to `main().catch`, exit 1.
- Baseline missing → determinism comparison skipped; baseline present → byte comparison runs.
- `--json` unwritable / EISDIR → throws, caught, exit 1.
- Unknown `carId` in `spawn()` → `getCarById` throws `Unknown car` (propagates, exit 1).
- `velocityMs: 0` → falsy-skip is intended (default zero velocity); `-15` correctly applies backward velocity for the wrong-way spawn.
- Node-safety of the import graph (`Track`, `TrackBuilder.buildPhysicsOnly`, `TrackDefinitions`, `SplinePath`, `CarFactory`, `CarController`): the harness runs under plain Node (results + probes succeed); DOM use in `TrackBuilder` is confined to `buildTrack`-only functions never reached by `buildPhysicsOnly`. No report.
- `getRoadHeight` NaN-position path resolves to spline y=0 and the `enforceGround` position-NaN reset lands on-track for `indianapolis` (origin is on the spline).
