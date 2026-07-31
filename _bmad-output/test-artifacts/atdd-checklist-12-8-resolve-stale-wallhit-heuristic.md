---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-04c-aggregate
lastStep: step-05-validate-and-complete
lastSaved: '2026-07-31'
storyId: '12.8'
storyKey: 12-8-resolve-stale-wallhit-heuristic
storyFile: _bmad-output/implementation-artifacts/stories/12-8-resolve-stale-wallhit-heuristic.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-12-8-resolve-stale-wallhit-heuristic.md
generatedTestFiles:
  - src/test-harness.ts (rewrite "Wall hits tracked in simulation" test, Phase 16)
inputDocuments:
  - _bmad-output/specs/spec-12-8-resolve-stale-wallhit-heuristic/SPEC.md
  - _bmad-output/implementation-artifacts/stories/12-8-resolve-stale-wallhit-heuristic.md
  - src/test-harness.ts
  - src/racing/WallHitTracker.ts
  - src/core/Game.ts
  - src/physics/PhysicsWorld.ts
---

# ATDD Checklist — 12-8 Resolve Stale Wall-Hit Heuristic in Test Harness

Stack: frontend (Vite + Three.js + Rapier). Test framework: browser `?test` harness (`src/test-harness.ts`) + Vitest unit suite (243 tests, untouched).

## Generation Mode

AI generation (default). No browser recording: the acceptance mechanism is the in-browser `?test` harness; the change is a code-level test rewrite, not a UI flow.

## Test Strategy

| AC | Test scenario | Level | Priority |
|---|---|---|---|
| AC1 | Collision-based wall-hit counting: drive car into a barrier, count hits via `WallHitTracker` fed by `drainCollisionEvents` | Harness (browser `?test`) | P0 |
| AC2 | No `delta > 15` / `lastSpeed` heuristic remains in harness | Static grep | P0 |
| AC3 | Cooldown respected: one scripted impact = exactly 1 hit (sustained contact does not multi-count) | Harness (browser `?test`) | P0 |
| AC4 | `npm test` green (Vitest 243), `npm run build` clean, full harness passes | Build + suite | P1 |

## Red-phase scaffold (target: `src/test-harness.ts`, Phase 16)

The current test (lines 876-902) uses the stale `delta > 15` heuristic and a trivially-true `wallHits >= 0` assertion. Red-phase scaffold replaces that test with the collision-based version below. In the current harness state the scaffold cannot pass: `WallHitTracker`/`EventQueue` are not imported, no collision events are drained, and the assertion expects exactly 1 distinct impact (current heuristic code has no such signal). This is INTENTIONAL (TDD red phase).

### New imports (add to `src/test-harness.ts` header)

```typescript
import RAPIER, { EventQueue } from '@dimforge/rapier3d-compat'
import { WallHitTracker, resolveColliderHandles } from './racing/WallHitTracker'
```

### Replacement test body

```typescript
test('Wall hits tracked in simulation', async () => {
  const pw = new PhysicsWorld()
  await pw.init()
  const scene = new THREE.Scene()
  const track = new Track(TRACKS[0])
  const barrierBodies = track.build(scene, pw.getWorld())
  const factory = new CarFactory(pw.getWorld())
  const car = factory.createCar(CARS[0], scene)
  const startPos = track.getStartPosition(0)
  car.setPosition(new THREE.Vector3(startPos.x, 0.5, startPos.z))
  car.setLookAt(track.getStartRotation())

  const wallHitTracker = new WallHitTracker()
  const { playerColliderHandle, barrierColliderHandles } = resolveColliderHandles(car.getBody(), barrierBodies)
  const eventQueue = new EventQueue(true)

  const barrierPos = barrierBodies[0].collider(0).translation()
  car.setPosition(new THREE.Vector3(barrierPos.x, 0.5, barrierPos.z))
  car.setLookAt(Math.PI / 2)

  for (let i = 0; i < 90; i++) {
    car.update(1 / 60, { throttle: 1, brake: 0, steer: 0, pause: false, confirm: false, back: false, cameraSwitch: false })
    pw.step(1 / 60, eventQueue)
    eventQueue.drainCollisionEvents((handle1, handle2, started) => {
      wallHitTracker.registerCollision(handle1, handle2, started, playerColliderHandle, barrierColliderHandles)
    })
    wallHitTracker.update(1 / 60)
  }

  assert(wallHitTracker.wallHits === 1, `Expected exactly 1 distinct impact, got ${wallHitTracker.wallHits}`)
  pw.dispose()
})
```

### Red-phase static check (AC2)

- [ ] `grep "delta > 15" src/test-harness.ts` → zero matches
- [ ] `grep "lastSpeed" src/test-harness.ts` → zero matches
- [ ] No `let wallHits = 0` local counter remains in the harness

## Red-phase verification (2026-07-31, pending dev-story)

- [ ] Rewritten harness test fails against current harness state (missing imports / no collision path / assertion targets 1)
- [ ] Vitest suite still 243 passing (untouched)
- [ ] `npm run build` still clean before implementation

## Green requirements (for dev-story)

1. Apply the replacement test body above; add the two header imports.
2. Drive the car into a barrier deterministically (Option A: position car at `barrierBodies[0].collider(0).translation()`, throttle straight in, ~90 frames of contact ≈ 30 inside the 0.5s cooldown → 1 hit).
3. Drain `eventQueue` after every `pw.step(...)` and call `wallHitTracker.update(1/60)` per frame so cooldown decays.
4. Assert `wallHitTracker.wallHits === 1` (not `>= 0`).
5. Remove the `let wallHits = 0`, `let lastSpeed = 0`, `delta > 15` block and its trivially-true assertions.
6. Do NOT touch `WallHitTracker.ts`, `WallHitTracker.test.ts`, `RaceDetectionLogic.test.ts`, or the `setActiveEvents` lines in `CarFactory.ts`/`TrackBuilder.ts`.

## Guardrails

- Harness test stays in `src/test-harness.ts` (browser `?test`); do NOT convert to Vitest.
- Reuse `WallHitTracker` + `resolveColliderHandles`; do not re-implement wall-hit logic.
- Assertion must reflect shipped cooldown (exactly 1 distinct impact), not "any number ≥ 0".

## Next Steps (task-by-task activation)

1. `bmad-dev-story` on `_bmad-output/implementation-artifacts/stories/12-8-resolve-stale-wallhit-heuristic.md`
2. Run `npm test` → expect 243 Vitest passing (harness not in Vitest suite)
3. Run `npm run build` → tsc + vite clean
4. Boot `npm run dev` + `?test` in a browser → Phase 16 wall-hit test passes via collision events

## Validation Summary (step 5)

- Prerequisites: story approved (AC 1-4), spec distilled, guardrails documented — PASS
- Red-phase scaffold generated as code block (not a new file): browser harness test rewrite — PASS
- Acceptance-criteria mapping table covers AC1-AC4 with priorities — PASS
- Red-phase marker: scaffold cannot pass against current harness state (imports absent, no drain, exact-count assertion) — PASS
- No placeholder assertions: scaffold asserts `wallHits === 1` exact-count — PASS
- Temp artifacts stored under `_bmad-output/test-artifacts/` — PASS
- Story handoff: `_bmad-output/implementation-artifacts/stories/12-8-resolve-stale-wallhit-heuristic.md` with ATDD Artifacts link — PASS
- Key risk: deterministic collision relies on placing the car at `barrierBodies[0].collider(0).translation()` and throttling straight in; if Rapier pushes the car away before contact (physics timestep resolution), dev-story should step with higher throttle or position the car deeper inside the barrier overlap and confirm contact via the drain. Fallback: Option B (steer at near-side barrier, assert ≥ 1).
