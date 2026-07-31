---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-05-validate-and-complete
lastStep: step-05-validate-and-complete
lastSaved: '2026-07-31'
storyId: '12.7'
storyKey: 12-7-adversarial-review-fixes
storyFile: _bmad-output/implementation-artifacts/stories/12-7-adversarial-review-fixes.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-12-7-adversarial-review-fixes.md
generatedTestFiles:
  - src/racing/WallHitTracker.test.ts
  - src/rendering/dropCount.test.ts
  - src/input/InputManager.test.ts (modified)
inputDocuments:
  - _bmad-output/specs/spec-12-7-adversarial-review-fixes/SPEC.md
  - _bmad-output/implementation-artifacts/stories/12-7-adversarial-review-fixes.md
---

# ATDD Checklist — 12-7 Adversarial Review Fixes

Stack: frontend (Vitest). Test framework: vitest run.

## Red-phase tests generated

| Test file | Covers AC | Red reason |
|---|---|---|
| `src/racing/WallHitTracker.test.ts` | AC1, AC2, AC3 | module `./WallHitTracker` does not exist |
| `src/rendering/dropCount.test.ts` | AC4 | module `./dropCount` does not exist |
| `src/input/InputManager.test.ts` (+1 test) | AC5 | `DEFAULT_KEY_BINDINGS.back` lacks 'Escape' |

## RED state verified 2026-07-31

- 3 failed (WallHitTracker module missing, dropCount module missing, back-binding assertion)
- 222 existing tests still pass (no regression)

## Green requirements (for dev-story)

1. Create `src/racing/WallHitTracker.ts` exposing `WallHitTracker` per the test contract (registerCollision with collider-handle comparison, cooldown decay via update(), no speed-drop counting).
2. Create `src/rendering/dropCount.ts` exposing `computeDropCount(intensity, quality)` with caps 0/1000/3000.
3. Update `DEFAULT_KEY_BINDINGS.back` to include 'Escape'; resolve the PAUSED-state double-fire (Escape → both pause-resume and menu-back) so Escape does not toggle pause twice in one frame.
4. Wire WallHitTracker into `Game.ts` collision drain (replace broken body-handle comparison) and route wall-hit increments through it.
5. Wire `computeDropCount` into `WeatherParticleSystem` (store intensity; recompute count on quality change; never divide by 0).
