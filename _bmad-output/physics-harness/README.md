# Physics Scenario Harness

Headless, deterministic physics scenarios for OCBP Racer. Runs real Rapier + the
game's `CarController`/`AIController` under Node via `tsx` — no DOM, no canvas,
no fetch. Provides the measured red baseline that story **12-11 (physics model
rework)** turns green, and guards against regressions.

## Run

```sh
npm run harness            # all scenarios → _bmad-output/physics-harness/results/latest.json
npm run harness:baseline   # all scenarios + write results/baseline.json (golden)
npm run harness -- --only coast-down,corner-hold   # subset by id
npm run harness -- --seed 1234                     # custom seed (default 1337)
npm run harness -- --json out.json                 # custom output path
```

Exit code: `0` = every selected scenario passes, `1` = any failure or
determinism mismatch. A full-run, default-seed invocation is additionally gated
against the committed `baseline.json` (byte-identical check); subset/custom-seed
runs are not (they are expected to differ).

## Scenarios (all on Indianapolis — shortest full lap)

| id | Setup | Metrics | Thresholds |
| --- | --- | --- | --- |
| `coast-down` | Stingray Z06, 60 m/s launch on centerline/tangent, frictionless ground, throttle released, 2 s | `decelKmh` | `>= 3.6` (1 m/s) |
| `head-on-collision` | head-on at 25 m/s each (Stingray vs Weissach), brake on impact, 6 s | `timeToRecoverS`, `minForwardSpeedKmh` | `<= 3.0`, `>= -3.6` |
| `barrier-pin-escape` | 60 m/s steered into outer barrier, then full throttle, 6 s | `maxPinTimeS`, `endSpeedKmh` | `<= 3.0`, `>= 20` |
| `corner-hold` | 25 m/s at highest-curvature corner, full throttle, no steering, 5 s | `maxLateralDeviationM` | `<= 6.0` |
| `wrong-way-ai` | AI spawned backward at -25 m/s, alignment = dot > 0.5 sustained 0.5 s, seeded controller, 6 s | `timeToForwardAlignedS` | `<= 4.0` |
| `full-ai-lap` | single seeded AI (Normal), lap from independent signed along-track distance, 40 s | `lapsCompleted`, `maxWrongWaySeconds`, `wallPinTimeS` | `>= 1`, `<= 2.0`, `<= 4.0` |

Thresholds are fixed in `scenario-catalog.md` and MUST NOT be weakened to make a
red scenario pass; the physics rework (12-11) is what turns them green. The one
exception is `coast-down`: its threshold was re-based from `>= 28.8` to `>= 3.6`
by review decision 2026-08-09 (D1) once the metric became collision-free pure
drag (frictionless ground collider, centerline/tangent spawn, zero-overlap
verified). Do not re-weaken it further.

## Determinism

- Each scenario seeds `Math.random` (mulberry32) before the run and restores it
  after, so `AIController` behavior is bit-reproducible. A scenario that patches
  `Math.random` itself is detected and rejected (the CLI seed is authoritative).
- Physics runs at the game's fixed 120 Hz timestep (`PHYSICS_TIMESTEP = 1/120`),
  stepping a real `RAPIER.World`. Note the deferred 12-11 dependency: the shipped
  game currently integrates at Rapier's default 60 Hz (`PhysicsWorld.step` ignores
  `dt`), so the harness's 120 Hz is the *target* contract — story 12-11 must set
  `world.timestep = PHYSICS_TIMESTEP` for the game to match.
- The runner executes each scenario twice and fails on any mismatch.
- Two separate invocations produce a **byte-identical** `latest.json` (verified
  by hashing); `--baseline` stores the golden copy and every subsequent full-run
  diffs against it.

## Iteration loop

1. Run `npm run harness` and read `results/latest.json` (or the console lines).
2. Identify a failing scenario and its numeric delta (e.g. `timeToRecoverS: actual 6 (expected <= 3)`).
3. Tune physics in `src/` (or adjust the scenario's spawn/inputs in `scripts/physics-harness/scenarios/`).
4. Re-run `npm run harness` and compare against the committed `baseline.json`.
5. When the target set is green and guardrails still pass, run `npm run harness -- --baseline`
   to promote the new golden state, then commit `results/baseline.json` with the change.
6. Every history line is appended to `results/history.jsonl` (one compact JSON
   object per line: timestamp, commit, seed, pass/fail, per-scenario results).

## Adding a scenario

1. Create `scripts/physics-harness/scenarios/<id>.ts` exporting a `Scenario`:
   ```ts
   export const myScenario: Scenario = {
     id: 'my-scenario',
     trackId: 'indianapolis',
     durationS: 4.0,
     thresholds: { someMetric: { max: 2.0 } },
     run(seed) {
       const ctx = createContext(this.trackId, seed)
       const h = ctx.spawn({ carId: 'stingray-z06', gridIndex: 0, ai: true, difficulty: 'normal' })
       // drive, measure, return numeric metrics
       return { someMetric: 1.5 }
     }
   }
   ```
2. Register it in `scenarios/index.ts` (the `scenarios` array also drives
   `--only` validation). Each run executes every selected scenario twice — keep
   `durationS` short so the harness stays under ~60 s wall-clock.
3. Document it in this README's table and in `scenario-catalog.md` (intent,
   spawn, metrics, thresholds, expected-on-baseline).
4. Spawns must specify an explicit car (`stingray-z06` is the harness baseline),
   a valid `gridIndex` (0–3), and must not depend on the AI's internal lap
   counter — use independent along-track distance for anything lap-related.
5. Run with `--only my-scenario` to iterate quickly, then a full run before committing.

## Contract with 12-11

`baseline.json` (committed, re-based after the 12-12 review patches) is the
golden red baseline:

- `head-on-collision` **FAIL** — rebound pushes the player to `-33.0` km/h and
  braking never recovers to forward (the backward-braking bug; 12-11 AC3).
- `wrong-way-ai` **FAIL** — the un-reworked AI stays backward for the full 6 s
  (12-11 AC4; tightened by review decision D2 so the gate has a true red phase).
- `full-ai-lap` **FAIL** — the seeded AI completes 0 laps in 40 s (12-11 AC4).
- `coast-down`, `barrier-pin-escape`, `corner-hold` **PASS** — regression
  guardrails that must keep passing after the rework (12-11 AC1/AC5/AC2).

## Architecture

```
scripts/physics-harness/
  run.ts                  CLI runner: init rapier, run, evaluate, write artifacts
  harness.ts              shared context (world, physics-only track, spawn, step, dispose)
  seeded-rng.ts           mulberry32 + Math.random patch
  scenarios/index.ts      ordered scenario registry
  scenarios/*.ts          one scenario per file
_bmad-output/physics-harness/
  results/latest.json     current run (byte-stable)
  results/baseline.json   golden baseline (committed)
  results/history.jsonl   append-only run log (timestamped)
  README.md               this document
```

The harness uses `TrackBuilder.buildPhysicsOnly()` (`src/track/TrackBuilder.ts`),
which builds only the barrier colliders — no road mesh, no canvas textures — so
it runs in plain Node. The road also gets a real frictionless ground collider so
grip-dependent metrics measure drag, not spawn-contact collisions. It is
type-checked by `tsc` (included in `tsconfig.json`) but is never bundled into
`dist/` (Vite builds only from `index.html`).
