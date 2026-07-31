---
id: SPEC-12-7-adversarial-review-fixes
companions:
  - ../../../_bmad-output/implementation-artifacts/stories/12-7-adversarial-review-fixes.md
sources: []
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Fix Epic 12 Adversarial Review Findings

## Why

An adversarial review of Epic 12 (stories 12-1…12-6) proved the flagship features shipped broken: collision-based wall hit detection compares a Rapier collider handle to a rigid-body handle (different namespaces) so it never fires; the speed-delta heuristic it was meant to replace still false-positives on hard braking; the weather quality LOD is a mathematical no-op that can produce NaN; and the Escape menu-back regression contradicts the documented control defaults. All of it passed 222/222 tests because the new code paths have zero coverage. This is a **pain to solve** — the code claims behavior it does not deliver.

## Capabilities

- **CAP-1**
  - **intent:** Collision-based wall hit detection fires for the player car when it contacts a track barrier.
  - **success:** A player-car/barrier contact increments `wallHits` at most once per 0.5s cooldown via Rapier collision events; events involving only AI cars or non-barrier bodies never increment `wallHits`; the player-side comparison uses collider handles, never a rigid-body handle.
- **CAP-2**
  - **intent:** Hard braking without a barrier contact is not counted as a wall hit.
  - **success:** A >20 km/h deceleration with no barrier collision yields 0 wall hits; the `RaceDetectionLogic.test.ts` suite encodes this and passes.
- **CAP-3**
  - **intent:** The collision-based wall-hit decision is unit-testable and covered.
  - **success:** Tests prove barrier event → hit, non-barrier event → no hit, and that the player check keys on collider handles; `npm test` is green at baseline + new tests.
- **CAP-4**
  - **intent:** Weather particle count tracks the graphics-quality setting even when quality changes mid-race.
  - **success:** High→Medium drops to `floor(intensity × 1000)`, High→Low disables drops, Low→High restores them; no NaN/Infinity at any transition; Medium caps at 1000, High at 3000.
- **CAP-5**
  - **intent:** Escape is the menu Back key again while remaining distinct from Pause.
  - **success:** Escape navigates back from SETTINGS/CAR_SELECT/TRACK_SELECT/LEADERBOARD/CAR_PREVIEW/RESULTS/PAUSED, pauses only in RACING/COUNTDOWN, and the rebinding UI shows distinct Pause and Back actions.

## Constraints

- Do not change `EventQueue(autoDrain=true)`; `updatePhysics` drains after every fixed 120 Hz step so no collision events are lost.
- Player car has one cuboid collider (`src/cars/CarFactory.ts:367-369`); barriers are two fixed bodies each with many cuboid colliders (`src/track/TrackBuilder.ts:321-368`). Barrier cleanup on track change/restart must keep working.
- Rapier collision events deliver `ColliderHandle`; `RigidBody.handle` is a separate namespace — the player side must compare collider handles (`body.collider(0)?.handle` or resolve both sides to parent body handles).
- `WeatherParticleSystem.setIntensity` must store intensity and recompute `count = floor(intensity × getMaxDrops())`; never divide by `MAX_DROPS_LOW = 0`.
- `npm run build` must compile clean; `npm test` must pass the 222 baseline plus new tests.

## Non-goals

- Audio node disconnect completeness, shadow-map dispose in `applyTimeOfDay`/`applyWeather`, `EventQueue.free()`, `Track.getRoadHeight` spline consolidation, and env geometry-cache eviction are out of scope (review findings #5, #6, #8–#14).
- No changes to camera behavior, AI difficulty profiles, leaderboard schema, or procedural audio synthesis content.

## Success signal

A reviewer can demonstrate in a running race that (1) hitting a barrier registers exactly one wall hit while braking alone registers zero, (2) toggling graphics quality mid-race visibly changes rain density (0 / 1000 / 3000) with no errors, and (3) Escape closes settings and other menu screens, while the full test suite and build stay green.

## Assumptions

- The player check fix is sufficient without removing the speed-delta heuristic entirely, provided the heuristic can no longer fire absent a corroborating collision signal.
- Contextual Escape resolution (Pause in race states, Back in menus) is preferred over removing Escape from `back` (review recommendation, Option 3).

## Open Questions

- None.
