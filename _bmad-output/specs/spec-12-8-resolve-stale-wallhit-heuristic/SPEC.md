---
id: SPEC-12-8-resolve-stale-wallhit-heuristic
companions:
  - ../implementation-artifacts/stories/12-8-resolve-stale-wallhit-heuristic.md
sources: []
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Resolve Stale Wall-Hit Heuristic in Test Harness

## Why

A mandate to meet: story 12-7 replaced the `delta > 15` speed-drop wall-hit heuristic in `Game.ts` with collision-based detection (`WallHitTracker` + Rapier `drainCollisionEvents`) and its code review deferred a stale copy of the removed heuristic that still lives in the browser diagnostic harness at `src/test-harness.ts:889-896`. The harness is the project's shipped diagnostic (`?test` browser run); leaving it on the deleted heuristic means the diagnostic re-asserts the exact braking false-positive pattern 12-7 removed, and its wall-hit test does not exercise the real collision path that ships.

## Capabilities

- **CAP-1** — Harness wall-hit test uses collision-based detection
  - **intent:** The "Wall hits tracked in simulation" harness test can prove wall hits fire through the shipped path (Rapier `drainCollisionEvents` → `WallHitTracker`).
  - **success:** The harness test builds a track and car, drives the car into a barrier, and asserts `wallHits === 1` for one distinct scripted impact, with no `delta > 15` counter involved.
- **CAP-2** — No speed-delta heuristic remains in the harness
  - **intent:** The test harness can be searched for the removed heuristic pattern and come up clean.
  - **success:** `grep` for the stale speed-drop pattern (e.g. `delta > 15`) in `src/test-harness.ts` returns zero matches.
- **CAP-3** — Harness assertion reflects shipped cooldown behavior
  - **intent:** The harness can distinguish one impact from repeated frames of contact, matching the shipped 0.5s `WallHitTracker` cooldown.
  - **success:** The test's final assertion checks an expected distinct-impact count (not "any number ≥ 0"), and sustained contact does not multi-count.

## Constraints

- Reuse shipped `WallHitTracker` + `resolveColliderHandles` (`src/racing/WallHitTracker.ts`); do not re-implement wall-hit logic in the harness.
- Keep `setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)` on the car collider (`CarFactory.ts`) and barrier colliders (`TrackBuilder.ts`) — without it the drain delivers nothing.
- The harness test stays in the browser `?test` harness (`src/test-harness.ts`); do not convert it to Vitest. `WallHitTracker.test.ts` and `RaceDetectionLogic.test.ts` are untouched.
- Use `EventQueue(true)` auto-drain passed to `PhysicsWorld.step(dt, queue)` like `Game.ts`; drain after each step; respect the 0.5s cooldown at the 1/60 loop.
- Success gates: `npm test` green (Vitest suite unaffected at 243), `npm run build` clean, browser `?test` harness completes all phases.

## Non-goals

- No new gameplay features, no `WallHitTracker` API changes, no harness restructuring beyond the single wall-hit test, no changes to `Game.ts` shipped drain logic.

## Success signal

A developer runs the browser harness (`?test`): Phase 16 "Wall hits tracked in simulation" passes using collision events, and `grep "delta > 15" src/test-harness.ts` finds nothing. `npm test` still reports 243 passing and `npm run build` is clean.
