# Review Request: Blind Hunter (bmad-review-adversarial-general)

Target: story 12-12 physics scenario harness (UNCOMMITTED working-tree changes).

Project root: C:\Users\steve\Documents\OCBP Racer

## Task

Invoke the `bmad-review-adversarial-general` skill on this diff. You are reviewing a NEW, UNCOMMITTED headless physics scenario harness for a Three.js/Rapier racing game (OCBP Racer).

The change under review (story 12-12, harness that drives the real CarController/AIController/Rapier headlessly in Node):

NEW FILES:
- scripts/physics-harness/run.ts — CLI runner: RAPIER.init() with console.warn silenced, runs each scenario twice (determinism self-check on unrounded actuals), writes latest.json + appends history.jsonl (git rev-parse HEAD), optional --baseline writes baseline.json, exits 0 all pass / 1 any fail / 2 no match.
- scripts/physics-harness/harness.ts — createContext(trackId, seed): real RAPIER.World (gravity {x:0,y:-30,z:0}, timestep 1/120), TrackBuilder.buildPhysicsOnly barriers, CarFactory cars, seeded AIController; step() calls car.setRoadHeight + car.update(PHYSICS_DT, input) then world.step() mirroring src/core/Game.ts; helpers makeInput, runSteps, evaluateScenario, runScenarioDeterministic (seeds Math.random, restores in finally).
- scripts/physics-harness/seeded-rng.ts — mulberry32 PRNG; seedRandom patches Math.random, restoreRandom restores.
- scripts/physics-harness/scenarios/index.ts — registry of 6 scenarios.
- scripts/physics-harness/scenarios/coast-down.ts — car at 60 m/s, throttle released 2 s; threshold decelKmh >= 28.8.
- scripts/physics-harness/scenarios/head-on-collision.ts — player (stingray-z06) + AI (weissach-gt3) collide head-on at 25 m/s each, dead-center on tangent; on impact (everFast>10 then fwd<3) applies brake; thresholds timeToRecoverS <= 3.0, minForwardSpeedKmh >= -3.6.
- scripts/physics-harness/scenarios/barrier-pin-escape.ts — car at 60 m/s steered into barrier 1.5 s then full throttle; thresholds maxPinTimeS <= 3.0, endSpeedKmh >= 20.
- scripts/physics-harness/scenarios/corner-hold.ts — finds highest-curvature point on Indianapolis spline, spawns car at 25 m/s aligned with tangent, full throttle no steer 5 s; threshold maxLateralDeviationM <= 6.0.
- scripts/physics-harness/scenarios/wrong-way-ai.ts — AI spawned facing backward with velocity -15 m/s; measures time until fwd·tangent > 0.5 sustained 0.25 s; threshold timeToForwardAlignedS <= 4.0.
- scripts/physics-harness/scenarios/full-ai-lap.ts — seeded AI at normal difficulty races Indianapolis 40 s; thresholds lapsCompleted >= 1, maxWrongWaySeconds <= 2.0, wallPinTimeS <= 4.0.

MODIFIED FILES:
- src/track/TrackBuilder.ts — added buildPhysicsOnly(spline, world, divisions) that calls this.createBarrierCollision(...) (pure Rapier colliders, no canvas textures).
- package.json — added scripts "harness" and "harness:baseline" (tsx), devDeps tsx + @types/node.
- tsconfig.json — include now ["src", "scripts/physics-harness"], added "types": ["node"].

## Instructions

Read the actual files in the repo to review them (paths above; also _bmad-output/physics-harness/README.md and results/*.json). Focus on: real bugs (logic, unit, threshold, determinism, resource leaks — e.g. unbound worlds/scenes accumulating, colliders never freed), scenario validity (does the scenario actually test what its comment claims?), correctness against the real game loop pattern in src/core/Game.ts, RAPIER API misuse, seed/PRNG pitfalls, and anything that would make this harness mislead tuning decisions. This harness is the regression gate for a physics rework in story 12-11, so false positives AND false negatives are both serious.

Report findings as a structured Markdown list, each: severity (Critical/High/Medium/Low), one-line title, file:line evidence, explanation, suggested fix. No filler. If a suspected issue is speculative, say so.

## Output

Write your full findings report to: `_bmad-output/reviews/12-12-physics-scenario-harness/findings-blind.md`
Then update the layer status to "done" in `_bmad-output/reviews/12-12-physics-scenario-harness/status.json` (set layers.blind.status, startedAt, finishedAt as ISO timestamps). Also return a concise summary in your final message.
