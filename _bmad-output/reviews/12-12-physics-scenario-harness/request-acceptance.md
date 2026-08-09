# Review Request: Acceptance Auditor

Target: story 12-12 physics scenario harness (UNCOMMITTED working-tree changes).

Project root: C:\Users\steve\Documents\OCBP Racer

## Task

You are an Acceptance Auditor. Review the provided diff against the spec file and any loaded context docs. Check for: violations of acceptance criteria, deviations from spec intent, missing implementation of specified behavior, contradictions between spec constraints and actual code. Output findings as a Markdown list. Each finding: one-line title, which AC/constraint it violates, and evidence from the diff.

SPEC FILE: `_bmad-output/specs/spec-12-12-physics-scenario-harness/SPEC.md`
- Companion catalog: `_bmad-output/specs/spec-12-12-physics-scenario-harness/scenario-catalog.md` (read it)
- Story: `_bmad-output/implementation-artifacts/stories/12-12-physics-scenario-harness.md` (read it, esp. Acceptance Criteria AC1-AC5)
- ATDD checklist: `_bmad-output/test-artifacts/atdd-checklist-12-12-physics-scenario-harness.md` (read it)

DIFF (new + modified files under review):
NEW: scripts/physics-harness/{run.ts,harness.ts,seeded-rng.ts,scenarios/{index,coast-down,head-on-collision,barrier-pin-escape,corner-hold,wrong-way-ai,full-ai-lap}.ts}
MODIFIED: src/track/TrackBuilder.ts (added buildPhysicsOnly(spline, world, divisions) calling createBarrierCollision), package.json (harness + harness:baseline scripts, devDeps tsx + @types/node), tsconfig.json (include src + scripts/physics-harness, "types": ["node"]).
ARTIFACTS: _bmad-output/physics-harness/README.md, _bmad-output/physics-harness/results/{latest.json,history.jsonl,baseline.json} (read these to verify CAP-3/AC-3 claims: summary block, exit-code, determinism, red baseline).

Read the actual files in the repo. Verify each AC against the code:

AC1 (headless real-physics runner): real RAPIER.init()+World (NOT PhysicsWorld.init browser fetch), real TrackBuilder barrier colliders, real CarFactory cars, real CarController/AIController, no WebGL/document/mock; 120 Hz fixed timestep; Math.random seeded with bit-reproducible results across two consecutive runs (check run.ts double-run + baseline byte-identical comparison).

AC2 (scenario catalog): 6 scenarios exist with spawn state, inputs, duration, metrics, thresholds; each reports {scenario, pass, duration, metrics, thresholds}; fails iff any metric crosses threshold; all metrics numbers. Note: the actual result JSON structure differs from the AC wording ({actuals} vs {metrics}) — judge if that's a material deviation.

AC3 (results to disk): latest.json written, history.jsonl appended one object/line with commit+timestamp; latest.json has a summary block (total/passed/failed/failed ids — CHECK: run.ts buildReport has total/passed/failed/results but does it have failed-ids?); baseline.json committed; non-zero exit on any fail.

AC4 (documented workflow): README documents scenarios, add-a-scenario, how to run, iteration loop; --only and --json flags exist.

AC5 (no regression): npm test 254/254 green, npm run build clean, harness in tsconfig but NOT in dist/; red baseline: coast-down, head-on-collision, wrong-way-ai should FAIL per the story's stated red list (completion notes say measured red is actually head-on-collision + full-ai-lap, with coast-down and wrong-way-ai passing — note the deviation and whether thresholds were weakened to make them pass).

Also verify SPEC constraints: Node-safe wasm init, no canvas-texture path, seed AIController startDelay, minimal tooling (tsx added), scenario runtime budget (<60 s wall-clock), explicit units.

Be precise and evidence-based. Quote file:line. Distinguish material AC violations from cosmetic wording differences. End with an explicit verdict list: PASS / FAIL / MINOR-DEVIATION for each of AC1-AC5 + each SPEC constraint.

## Output

Write your full findings report to: `_bmad-output/reviews/12-12-physics-scenario-harness/findings-acceptance.md`
Then update the layer status to "done" in `_bmad-output/reviews/12-12-physics-scenario-harness/status.json` (set layers.acceptance.status, startedAt, finishedAt as ISO timestamps). Also return a concise summary in your final message.
