# Review Request: Edge Case Hunter (bmad-review-edge-case-hunter)

Target: story 12-12 physics scenario harness (UNCOMMITTED working-tree changes).

Project root: C:\Users\steve\Documents\OCBP Racer

## Task

Invoke the `bmad-review-edge-case-hunter` skill on this diff. Walk every branching path and boundary condition in this NEW, UNCOMMITTED headless physics scenario harness for a Three.js/Rapier racing game (OCBP Racer). Report ONLY unhandled edge cases — no praise, no style nits.

Files to analyze (read them fully):
- scripts/physics-harness/run.ts (CLI: --only, --json, --baseline, --seed, --quiet; determinism self-check; exit codes)
- scripts/physics-harness/harness.ts (createContext, spawn, step, runSteps, evaluateScenario, runScenarioDeterministic)
- scripts/physics-harness/seeded-rng.ts (mulberry32, Math.random patch/restore)
- scripts/physics-harness/scenarios/{index,coast-down,head-on-collision,barrier-pin-escape,corner-hold,wrong-way-ai,full-ai-lap}.ts
- src/track/TrackBuilder.ts (only the new buildPhysicsOnly method)
- package.json, tsconfig.json (harness-related changes only)

Boundary conditions to specifically probe:
- evaluateScenario logic: metric missing (actual undefined), threshold with both min AND max (the else-if bug candidate — a metric exceeding max when min is also defined), NaN/infinite actuals (roundActuals passes through non-finite), metric present but threshold has neither min nor max.
- runScenarioDeterministic: seedRandom/restoreRandom nesting — if a scenario calls seedRandom itself, or throws before finally, is Math.random left patched? If restoreRandom is called twice?
- run.ts: empty --only list, --only with unknown id (selected.length check), --seed NaN/0/negative, --json path unwritable, --baseline when baseline exists vs not, determinism check when baseline.json missing vs present, scenario that throws mid-run (is the finally restore hit? is the error propagated?).
- spawn(): gridIndex out of range, carId unknown (getCarById returns?), opts.velocityMs exactly 0, allCars reference for AI avoidance.
- step(): car positions NaN (CarController NaN guard?), cars list mutated during iteration.
- coast-down: getSpeed() units (km/h vs m/s — startSpeedKmh measured before any steps), minSpeedKmh reported as Infinity if never updated.
- head-on-collision: brakingStep===-1 or recoverStep===-1 fallbacks (durationS sentinel), minForwardSpeedKmh reported 0 when never braked, the closing-speed direction convention.
- corner-hold: spline.getClosestT sample resolution vs road width, the corner-scan angle heuristic (a = 1 - |dot|), spawn exactly at corner point then 5 s full throttle with no steering — is maxLateralDeviationM ever measuring the start offset from the racing line?
- wrong-way-ai / full-ai-lap: getClosestT sample count (200) on a 0.22 km track, alignment dot>0.5 sustain logic, lap counter reset semantics (h.ai.getLap()), wallPin detection (speed<15 && lateral>5.5).
- Track/SplinePath/TrackDefinitions Node-safety: any hidden DOM/fetch/import.meta.url use in the import graph of these files (Track, TrackBuilder imports THREE etc.), CarController/CarFactory/AIController constructor side effects.

For each unhandled edge case: file:line, the boundary/input that triggers it, what happens today, and the smallest fix. If a suspected edge case is actually handled, do NOT report it. Return only genuinely unhandled cases, ranked by likelihood of real-world impact on harness correctness or determinism.

## Output

Write your full findings report to: `_bmad-output/reviews/12-12-physics-scenario-harness/findings-edge.md`
Then update the layer status to "done" in `_bmad-output/reviews/12-12-physics-scenario-harness/status.json` (set layers.edge.status, startedAt, finishedAt as ISO timestamps). Also return a concise summary in your final message.
