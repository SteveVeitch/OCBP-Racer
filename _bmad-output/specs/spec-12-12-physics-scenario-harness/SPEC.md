---
id: SPEC-12-12-physics-scenario-harness
companions:
  - scenario-catalog.md
sources:
  - _bmad-output/implementation-artifacts/stories/12-12-physics-scenario-harness.md
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# External Physics Scenario Harness

## Why

Game-feel regressions in OCBP Racer — most recently the 12-10 clamp experiment rejected by playtest as "on ice" with backward slides and AI driving wrong-way — were caught only by human memory of a single session. Tuning decisions have no objective baseline, so every "feels worse" report restarts the same guess-and-check cycle. This spec builds a deterministic, headless validation harness so driving-physics changes are measured against repeatable pass/fail scenarios and JSON results on disk.

## Capabilities

- **CAP-1** — Headless real-physics runner
  - **intent:** Developer can run the real `CarController`, `AIController`, and Rapier world in Node with no browser, no Rapier mock, no WebGL, no `document`.
  - **success:** `npm run harness` constructs a real Rapier `World`, real track barrier colliders, real `CarFactory` cars, and real controllers; runs at the real 120 Hz fixed timestep; and two consecutive runs on the same commit produce byte-identical results.

- **CAP-2** — Scenario catalog with pass/fail thresholds
  - **intent:** Developer can encode any game-feel complaint as a repeatable scenario with spawn state, scripted/real inputs, duration, numeric metrics, and thresholds.
  - **success:** At minimum the six scenarios in `scenario-catalog.md` exist (`coast-down`, `head-on-collision`, `barrier-pin-escape`, `corner-hold`, `wrong-way-ai`, `full-ai-lap`); each reports `{ scenario, pass, duration, metrics, thresholds }`; a scenario fails iff any metric crosses its threshold; all metrics are numbers.

- **CAP-3** — Results recorded to disk
  - **intent:** Developer can read and diff run results, and gate CI on them.
  - **success:** `npm run harness` writes `_bmad-output/physics-harness/results/latest.json` and appends to `history.jsonl` (one object per line with commit + timestamp); `latest.json` has a `summary` block (total, passed, failed, failed ids); a committed `baseline.json` golden run exists for git-diff comparison; exit code is non-zero when any scenario fails, zero when all pass.

- **CAP-4** — Documented iteration workflow
  - **intent:** Developer and Open Code can iterate run → read JSON → tune → re-run → compare against the committed baseline.
  - **success:** `_bmad-output/physics-harness/README.md` documents what each scenario measures, how to add one, how to run, and the iteration loop; the harness supports `--only <scenario-id,...>` and `--json <path>` flags.

## Constraints

- Must use a Node-safe WASM init for `@dimforge/rapier3d-compat`; must NOT reuse `PhysicsWorld.init()`, which fetches `/rapier_wasm3d_bg.wasm` via browser `fetch`.
- Track physics must build without DOM: reuse `TrackBuilder.createBarrierCollision` (pure Rapier) or add a physics-only build path; must NOT call the canvas-texture asphalt path.
- `AIController`'s `Math.random()` `startDelay` must be seeded; results must be bit-reproducible across two runs on the same commit.
- Harness is an additive script whose results land in a JSON artifact, not a Vitest unit test file; runner choice must add minimal tooling (repo has no `tsx` today).
- Harness source must be included in tsconfig type-checking but NOT bundled into the app `dist/`; `npm test` (254/254 baseline) and `npm run build` stay green.
- Each scenario ≤ ~40 s simulated (`full-ai-lap` is the 40 s long pole) so `npm run harness` completes in seconds (< 60 s wall-clock).
- Speeds/metrics use explicit units (km/h from `CarController.getSpeed()`, meters, seconds).

## Non-goals

- Not making physics scenarios pass — turning the red baseline green is story 12-11's job.
- Not replacing the in-browser test harness, Playwright e2e, or Vitest unit tests; it fills the real-physics headless gap only.
- Not adding auto-tuning/optimization; the harness measures and reports, tuning decisions stay with Open Code and the developer.

## Success signal

A developer runs `npm run harness` on the current baseline and sees `head-on-collision`, `wrong-way-ai`, and `full-ai-lap` FAIL with numeric deltas in `latest.json` (the documented red baseline, re-based per review decisions 2026-08-09), can read the README to understand why, and after story 12-11 those same scenarios go green. Two runs on the same commit produce byte-identical `latest.json`.

## Assumptions

- Scenario spawn cars use default car config (Rossini 488) unless a scenario specifies otherwise.
- Indianapolis is the default scenario track except where a scenario specifies otherwise.
- The runner choice (tsx vs. Node `--experimental-strip-types` vs. Vitest-gated harness) is a dev-time decision left to the implementing agent within the minimal-tooling constraint.

## Open Questions

- None — scenario thresholds, runner constraints, and success criteria are fully specified by the story and this spec.
