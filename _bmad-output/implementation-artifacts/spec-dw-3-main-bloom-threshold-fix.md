---
title: 'DW-3: Restore main bloom pass threshold to 0.85'
type: 'bugfix'
created: '2026-08-01'
status: 'done'
baseline_revision: b59e9853a509b966e90707986c5df5176e9c9e4d
final_revision: da5835d
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
---

<intent-contract>

## Intent

**Problem:** The main render bloom pass is constructed and re-configured with a threshold of 1.5 (src/core/Game.ts:302, :368, :381). After ACES tonemapping, scene luminance rarely exceeds 1.5, so the pass never blooms and the effect is effectively disabled, contradicting the spec-mandated threshold of 0.85 (already used by the preview bloom pass).

**Approach:** Set the main bloom pass threshold to 0.85 in `setupPostProcessing` and in the medium and high branches of `applyGraphicsQuality`, keeping the existing per-quality strength and resolution values. Add a unit test that pins the threshold at 0.85 so the regression cannot silently return.

## Boundaries & Constraints

**Always:**
- Main bloom pass threshold must be 0.85 in the constructor and in the medium/high branches of `applyGraphicsQuality`.
- Per-quality strength (0.35 medium / 0.5 high) and resolution (half / full) values stay unchanged.
- Preview bloom pass threshold (0.85) and its per-quality values stay unchanged.
- Unit test must live in `src/core/Game.test.ts` (co-located, Vitest, node environment — verified that importing `./Game` and constructing `UnrealBloomPass` work in that environment).
- No comments in code; `camelCase` variables, `PascalCase` types; TypeScript strict.
- Do NOT edit `_bmad-output/implementation-artifacts/deferred-work.md`; the orchestrator records resolution.

**Block If:** None.

**Never:**
- Do not change strength, resolution, or enabled flags of any bloom pass.
- Do not modify the preview bloom pass thresholds.
- Do not add new dependencies or change the build config.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| MAIN_CONSTRUCT | `setupPostProcessing` runs | Main `UnrealBloomPass.threshold` = 0.85 | No error expected |
| QUALITY_MEDIUM | graphicsQuality = 'medium' | `bloomPass.threshold` = 0.85, strength 0.35, half-res | No error expected |
| QUALITY_HIGH | graphicsQuality = 'high' | `bloomPass.threshold` = 0.85, strength 0.5, full-res | No error expected |
| QUALITY_LOW | graphicsQuality = 'low' | `bloomPass` disabled, no threshold change required | No error expected |

</intent-contract>

## Code Map

- `src/core/Game.ts` -- owns `setupPostProcessing()` (bloom pass construction) and `applyGraphicsQuality()` (medium/high threshold re-application)
- `src/core/Game.test.ts` -- new co-located Vitest test asserting the threshold

## Tasks & Acceptance

**Execution:**
- [x] `src/core/Game.ts` -- export `MAIN_BLOOM_THRESHOLD = 0.85` and `createMainBloomPass(width, height)`, use the constant in the `setupPostProcessing` construction and in the medium/high branches of `applyGraphicsQuality` -- single source of truth for the spec-mandated threshold, testable without a WebGL context
- [x] `src/core/Game.test.ts` -- new test file asserting `MAIN_BLOOM_THRESHOLD` is 0.85 and a pass constructed via `createMainBloomPass` reports threshold 0.85 -- regression guard

**Acceptance Criteria:**
- Given the game initializes post-processing, when the main bloom pass is constructed, then its threshold is 0.85.
- Given graphics quality is set to medium or high, when `applyGraphicsQuality` runs, then the main bloom pass threshold remains 0.85.
- Given the unit test suite runs, then `src/core/Game.test.ts` passes and pins the threshold at 0.85.

## Spec Change Log

## Review Triage Log

### 2026-08-01 — Review pass
- intent_gap: 0
- bad_spec: 0
- patch: 1: (high 0, medium 1, low 0)
- defer: 3: (high 0, medium 2, low 1)
- reject: 8
- addressed_findings:
  - `[medium]` `[patch]` Regression test did not exercise the `applyGraphicsQuality` medium/high branch threshold (AC2 was asserted nowhere — reverting those branches to 1.5 would leave the suite green). Added a pure `mainBloomThresholdFor(quality)` helper used by both branches and extended `Game.test.ts` to pin medium/high → 0.85 and low → 0.

## Design Notes

The threshold is hoisted into an exported constant and a small exported factory so a node-environment unit test can exercise the exact construction path used by the game (verified working: importing `./Game` and constructing `UnrealBloomPass` succeed under the project's Vitest `node` environment). The medium/high branches re-assert the same constant; this preserves the intent's explicit instruction to change those branches while guaranteeing they can never drift from the constructor value.

## Verification

**Commands:**
- `npm test` -- expected: all unit tests pass, including the new `Game.test.ts`
- `npm run build` -- expected: tsc + vite build succeed with no errors (strict, noUnusedLocals/noUnusedParameters)

## Auto Run Result

**Status:** done

**Summary:** Restored the main render bloom pass to the spec-mandated threshold of 0.85. The main bloom pass is now constructed via an exported `createMainBloomPass` factory and both the medium and high branches of `applyGraphicsQuality` resolve their threshold through an exported `mainBloomThresholdFor(quality)` helper — all backed by a single `MAIN_BLOOM_THRESHOLD = 0.85` constant, eliminating the 1.5 literals that silently disabled bloom after ACES tonemapping.

**Files changed:**
- `src/core/Game.ts` — exported `MAIN_BLOOM_THRESHOLD`, `createMainBloomPass`, `mainBloomThresholdFor`; `setupPostProcessing` uses the factory; medium/high branches use the helper (threshold 0.85)
- `src/core/Game.test.ts` — new co-located Vitest suite (5 tests) pinning the constant, the factory construction (threshold/strength/radius), and the medium/high/low quality threshold resolution

**Review findings breakdown:** 1 patch fixed (regression test now exercises the `applyGraphicsQuality` threshold path via the helper; suite grew 2→5 tests). 3 findings deferred (pre-existing, not caused by this change): `onResize` clobbers the medium-quality half-resolution bloom; `applyGraphicsQuality` switch lacks a default branch for unvalidated quality values; code strength/resolution values (0.35/0.5, radius 0.5) diverge from epics.md (strength 0.6, radius 0.4). Per the invocation instruction these are recorded here, not appended to the deferred-work ledger (the orchestrator owns it). 8 findings rejected as noise (speculative preview coupling, out-of-scope strength/radius constants, e2e visual verification, factory size params, module-graph coupling, public-API expansion, DW-3 test-name tag, zero/NaN size edge case with no realistic trigger).

**Follow-up review recommendation:** false — the single patched finding was a localized, additive test-strengthening with no behavior/API/security/data impact.

**Verification performed:** `npm test` → 248/248 passed; `npm run build` → clean (tsc strict + vite).

**Residual risks:** Deferred items (listed above) remain open for future focused work; the orchestrator's ledger sweep will capture them as appropriate.

