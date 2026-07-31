---
baseline_commit: 53cbe6a3633f6b1357cd563c672ea09edefde605
---

# Story 12.8: Resolve Stale Wall-Hit Heuristic in Test Harness

Status: done

## Story

As a **developer**,
I want **the test harness "Wall hits tracked in simulation" test to use the collision-based wall hit detection instead of the removed `delta > 15` speed-drop heuristic**,
so that **the diagnostic harness matches the shipped race-metrics behavior and doesn't re-introduce the braking false-positive pattern we deleted**.

## Background

Story 12-7 removed the speed-delta wall-hit heuristic from `Game.ts` and replaced it with collision-based detection (`WallHitTracker` + Rapier `drainCollisionEvents`). The code review of 12-7 flagged that a stale copy of the heuristic remains in the browser diagnostic harness at `src/test-harness.ts:889-896` (`delta > 15` counts as a wall hit while driving circles around a track). This was deferred as low severity (non-shipped path), and this story resolves the deferred item.

The deferred-work ledger entry (added 2026-07-31):

> Stale speed-delta wall-hit heuristic remains in the test harness [src/test-harness.ts:889-896] — `delta > 15` counts as a wall hit in the diagnostic harness. Not the shipped path (removed from Game.ts in 12-7), so low severity; left for a future harness cleanup.

## Acceptance Criteria

### AC 1: Harness test uses collision-based detection

- [x] The "Wall hits tracked in simulation" test in `src/test-harness.ts` uses `WallHitTracker` fed by Rapier `drainCollisionEvents` (the shipped path) instead of a local `delta > 15` counter
- [x] The test builds a track, creates the player car, and drives it into a barrier
- [x] A real barrier collision increments `wallHits` through the collision-event path
- [x] The harness test passes when run via the `?test` query param browser harness

### AC 2: No speed-delta heuristic remains in the harness

- [x] The `lastSpeed` / `delta > 15` heuristic block is removed from `src/test-harness.ts`
- [x] Grep for `delta > 15` (or the equivalent stale heuristic) returns zero matches in `src/test-harness.ts`

### AC 3: Harness reflects shipped cooldown behavior

- [x] The test respects the `WallHitTracker` 0.5s cooldown (multiple frames of contact do not multi-count one impact)
- [x] The test asserts the final `wallHits` count is the expected number of distinct impacts (not "any number ≥ 0")

### AC 4: Build and full-suite green

- [x] `npm test` passes (Vitest suite unaffected; existing `WallHitTracker.test.ts` and `RaceDetectionLogic.test.ts` untouched)
- [x] `npm run build` (tsc + vite) passes clean
- [x] The browser harness (`npm run dev` + `?test`) still completes all phases without regression

## Tasks / Subtasks

- [x] Replace the heuristic block in the harness test (AC 1, AC 2)
  - [x] Import `WallHitTracker` (and `resolveColliderHandles` if needed) in `src/test-harness.ts`
  - [x] Create an `EventQueue(true)` and drain collision events after each `pw.step(...)` while the car drives into the barrier
  - [x] Drive the car into a barrier deterministically (e.g., start on-track and steer toward the barrier wall, or position the car at the barrier boundary)
  - [x] Wire the drain callback to `wallHitTracker.registerCollision(...)` using the player collider handle and barrier collider handle set from `resolveColliderHandles`
  - [x] Call `wallHitTracker.update(dt)` per frame so cooldown decays realistically
  - [x] Remove the `let wallHits = 0`, `let lastSpeed = 0`, `delta > 15` block
- [x] Strengthen assertions (AC 3)
  - [x] Assert `wallHits` equals the expected number of distinct impacts from the scripted collision sequence
  - [x] Keep the `wallHits >= 0` type sanity check only if it still makes sense after the rewrite (expected-count assertion supersedes it)
- [x] Verify build + tests (AC 4)
  - [x] `npm test`
  - [x] `npm run build`
  - [x] Optionally boot dev server and run the `?test` harness in a browser

## Dev Notes

### Files to modify

- `src/test-harness.ts` — the "Wall hits tracked in simulation" test (Phase 16, currently lines ~876-902)
  - Current state: builds `PhysicsWorld`, `Track(TRACKS[0])`, `CarFactory`; drives car with alternating steer for 600 frames; counts `delta > 15` speed drops as wall hits; asserts `wallHits` is a number ≥ 0
  - What changes: the wall-hit counter becomes a `WallHitTracker` fed from `drainCollisionEvents`; the assertion becomes an expected-count check
  - What must be preserved: `pw.init()` + `pw.dispose()` lifecycle, `track.build(scene, pw.getWorld())`, the `car.update(...)` / `pw.step(...)` loop structure, and the test's place in Phase 16
- `src/racing/WallHitTracker.ts` — READ-ONLY. Ships `WallHitTracker`, `resolveColliderHandles`, `ColliderHost`, `ResolvedColliderHandles` (all added in 12-7). The harness should consume these, not re-implement wall-hit logic
- `src/physics/PhysicsWorld.ts` — READ-ONLY. `step(dt, eventQueue?: EventQueue)` already accepts an optional queue (line 36-40); the harness passes its own `new EventQueue(true)`

### Key technical facts (verified during 12-7)

1. **Shipped drain pattern** (`src/core/Game.ts:1124-1132`): after `this.physics.step(dt, this.collisionEventQueue)`, call `collisionEventQueue.drainCollisionEvents((h1, h2, started) => { ... })`. Guard the drain with `barrierColliderHandles.size > 0`.
2. **Handle resolution** (`src/racing/WallHitTracker.ts:resolveColliderHandles`): player handle = `playerBody.collider(0).handle`; barrier handles = union of `body.collider(i).handle` over all barrier bodies. These are COLLIDER handles, not RigidBody handles.
3. **Colliders now emit events**: 12-7 review patch added `setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)` on the player car collider (`CarFactory.ts:370`) and all barrier colliders (`TrackBuilder.ts:362`). Without this the drain delivers nothing — do NOT remove those calls.
4. **Cooldown**: `WallHitTracker` constructor takes `cooldownDuration` (default 0.5s); `update(dt)` decays it; `registerCollision` returns `false` during cooldown. The harness loop runs at `1/60` so ~30 frames of contact count as one hit.
5. **EventQueue autodrain**: use `new EventQueue(true)` (auto-drain) exactly like `Game.ts:155` so queued events don't accumulate across steps.
6. **PhysicsWorld init is async**: harness tests use `await pw.init()` (fetches WASM). Keep `async`/`testAsync` pattern.

### Things NOT to change (guardrails)

- Do NOT touch `src/racing/WallHitTracker.ts`, `src/racing/WallHitTracker.test.ts`, or `src/core/RaceDetectionLogic.test.ts` — the shipped path and its Vitest coverage are complete and green.
- Do NOT re-add any speed-drop heuristic anywhere, including the harness. AC 2 explicitly forbids it.
- Do NOT remove `setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)` from `CarFactory.ts` or `TrackBuilder.ts`.
- Do NOT convert the harness test to a Vitest file — it lives in the browser `?test` harness by design.

### Scripted collision approach (recommended)

The current loop drives in circles and never reliably hits a barrier, which is why the heuristic was needed. For a deterministic collision:
- Option A (recommended): after `track.build(...)`, query the first barrier body's collider position via `barrierBody.collider(0).translation()` and position the car just off the barrier's centerline, then throttle straight into it. Continue stepping ~90 frames so the contact registers, then assert `wallHits === 1`.
- Option B: keep the driving loop but steer directly at the near-side barrier and assert `wallHits >= 1` with cooldown respected. Less deterministic; prefer A.

Keep the assert style consistent with the harness's `assert(condition, message)` helper.

### Verification

- Expected: `npm test` → all Vitest files pass (harness is NOT in the Vitest suite, so the count stays 243).
- Expected: `npm run build` → tsc + vite clean.
- Expected: harness `?test` run → Phase 16 wall-hit test passes with collision-based counting.

## Project Structure Notes

- Story lives at `_bmad-output/implementation-artifacts/stories/12-8-resolve-stale-wallhit-heuristic.md`
- Test harness is `src/test-harness.ts` (browser-based, entry via `?test` query param), distinct from co-located Vitest tests in `src/**/*.test.ts`
- Wall-hit detection modules live in `src/racing/` (`WallHitTracker.ts` + co-located `.test.ts`)
- Physics wrapper is `src/physics/PhysicsWorld.ts`; `Game.ts` is the only consumer of the collision drain today

## References

- [Source] `src/test-harness.ts:876-902` — the stale heuristic test being rewritten
- [Source] `src/core/Game.ts:1121-1132` — shipped drain pattern to mirror
- [Source] `src/racing/WallHitTracker.ts` — tracker + `resolveColliderHandles` API
- [Source] `src/racing/WallHitTracker.test.ts` — Vitest coverage for the tracker (do not modify)
- [Source] `src/cars/CarFactory.ts:367-370` and `src/track/TrackBuilder.ts:357-362` — colliders with `ActiveEvents.COLLISION_EVENTS` (do not modify)
- [Spec] `_bmad-output/implementation-artifacts/deferred-work.md` — "Deferred from: code review of story 12-7 (2026-07-31)" entry being resolved
- [Spec] `_bmad-output/implementation-artifacts/stories/12-7-adversarial-review-fixes.md` — parent story; AC 1/AC 3 define the shipped collision path

### ATDD Artifacts

- Checklist: `_bmad-output/test-artifacts/atdd-checklist-12-8-resolve-stale-wallhit-heuristic.md`
- Red-phase scaffold: rewritten "Wall hits tracked in simulation" test (Phase 16) in `src/test-harness.ts` — collision-based via `WallHitTracker` + `EventQueue(true)` drain, asserts exactly 1 distinct impact

## Dev Agent Record

### Agent Model Used

- opencode (big-pickle) via BMAD bmad-dev-story workflow

### Debug Log References

- `npm test` → 18 files / 243 tests passed
- `npm run build` → tsc + vite clean (built in ~1.35s)
- Browser harness `?test` (chromium via temp Playwright spec) → 138/138 passed, 0 failed; "Wall hits tracked in simulation" (Phase 16) passed with collision-based counting
- Temp spec `src/e2e/zz-temp-harness-check.spec.ts` created for headless verification then deleted

### Completion Notes List

- Rewrote "Wall hits tracked in simulation" (Phase 16) in `src/test-harness.ts` to use the shipped collision path: `WallHitTracker` + `resolveColliderHandles(car.getBody(), barrierBodies)` + `new EventQueue(true)` drained after each `pw.step(1/60, eventQueue)`, feeding `registerCollision(handle1, handle2, started, playerColliderHandle, barrierColliderHandles)`, with `wallHitTracker.update(1/60)` per frame so the 0.5s cooldown decays.
- Deterministic collision: computes the direction from `barrierBodies[0].collider(0).translation()` toward the track center via `track.getSpline().getPoint(0)`, spawns the car 3.5m on the road side aimed at the barrier (`setLookAt(Math.atan2(-dir.x, -dir.z))`), throttles straight into it for 90 frames.
- Removed the stale `let wallHits = 0` / `let lastSpeed = 0` / `delta > 15` speed-drop heuristic block entirely; assertion tightened from `>= 0` to exactly 1 distinct impact (contact is sustained by continuous throttle, so the cooldown yields a single `started` event).
- Guardrails respected: `WallHitTracker.ts`, `WallHitTracker.test.ts`, `RaceDetectionLogic.test.ts`, and the `setActiveEvents` lines in `CarFactory.ts:370` / `TrackBuilder.ts:362` were NOT modified.
- Harness test intentionally stays in the browser `?test` harness (not a Vitest file); Vitest count unchanged at 243.

### File List

- `src/test-harness.ts` — MODIFIED: Phase 16 "Wall hits tracked in simulation" rewritten to collision-based detection (imports + test body)
