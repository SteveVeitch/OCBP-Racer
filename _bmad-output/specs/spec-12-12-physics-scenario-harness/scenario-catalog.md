# Scenario Catalog

The six required scenarios for CAP-2. Each scenario file exports `{ id, trackId, durationS, thresholds, run(seed) }`; `run(seed)` returns a flat map of numeric metrics that are compared against `thresholds` (`{ min }`, `{ max }`, or both).

Units: speeds in km/h (matches `CarController.getSpeed()`), distances in meters, times in seconds. All metrics numeric.

All scenarios run on Indianapolis (shortest full lap). Spawn cars are **Stingray Z06** (not the Rossini default — a conscious deviation so top-speed / grip numbers reflect the game's fastest, least-grippy baseline; documented in the review-patch contract alignment).

## Scenario: `coast-down`

- **Intent:** Encodes "no ice" — a car released at top speed must shed speed without input, but the metric must be **pure drag** (no spawn-contact artifacts, no barrier grinding).
- **Spawn:** Stingray Z06 on the road centerline at exact tangent heading (`y = 0.5`), initialized to 60 m/s (216 km/h) forward velocity, throttle released, no further input. Spawn is verified against `barrierOverlapHandles` — any overlap throws before the first step.
- **Ground:** the harness road now includes a real **frictionless ground collider** (top at `y = 0`, `setFriction(0)` + `CoefficientCombineRule.Multiply`), so deceleration measures pure drag + damping + engine brake with zero tire grip.
- **Duration:** 2.0 s simulated.
- **Metrics:** `decelKmh` = speed(0) − speed(2.0s) in km/h; `minSpeedKmh`.
- **Thresholds (pass):** `decelKmh ≥ 3.6` (1 m/s over 2 s) — re-based from `≥ 28.8` by review decision 2026-08-09 (D1), once the metric became collision-free pure drag.
- **Expected on baseline:** **PASS** (~69 km/h) — a regression guardrail; a car on "ice" (near-zero decel) would fail.

## Scenario: `head-on-collision`

- **Intent:** Encodes "backward slide stops" — after a head-on contact, braking must arrest backward motion (story 12-11 AC3).
- **Spawn:** Player Stingray Z06 and AI Weissach GT3 facing each other at 25 m/s each (50 m/s closing) on a straight, 20 m apart; on impact the player applies full brake.
- **Duration:** 6.0 s simulated.
- **Metrics:** `timeToRecoverS` (time from brake application until `forwardSpeed ≥ 0`, only counted after a prior negative-forward-speed window — never trivially 0); `minForwardSpeedKmh` (most negative forward speed reached); `brakingStartedS`; `endForwardSpeedKmh`. (`maxBackwardSlideM` from the original catalog is not returned; `minForwardSpeedKmh` covers the same behavior in velocity terms.)
- **Thresholds (pass):** `timeToRecoverS ≤ 3.0` and `minForwardSpeedKmh ≥ -3.6` (no worse than −1 m/s).
- **Expected on baseline (red):** rebound pushes the player to ≈ −33 km/h and braking never recovers to forward — **FAIL**, the backward-braking bug.

## Scenario: `barrier-pin-escape`

- **Intent:** Encodes "car unsticks from barrier at speed" — the 12-10 bug (car pinned to track wall at top speed) (story 12-11 AC5).
- **Spawn:** Stingray Z06 at grid slot 1, launched at 60 m/s and steered into the outer barrier for 1.5 s, then straightened with full throttle.
- **Duration:** 6.0 s simulated.
- **Metrics:** `maxPinTimeS` (longest contiguous window below 8 km/h); `endSpeedKmh` (speed after escape); `minSpeedKmh`. (Original names `timeToSeparateS` / `minPostEscapeSpeedKmh` are not returned; `maxPinTimeS`/`endSpeedKmh` cover the same contract.)
- **Thresholds (pass):** `maxPinTimeS ≤ 3.0` and `endSpeedKmh ≥ 20` (car separates within 3 s and re-accelerates, not stuck).
- **Expected on baseline:** **PASS** — regression guardrail.

## Scenario: `corner-hold`

- **Intent:** Encodes "grip at speed" — car holds the racing line through a corner without washing out (story 12-11 AC2).
- **Spawn:** Stingray Z06 at the **highest-curvature corner** in the central span (`t ∈ [0.05, 0.85]`, scanned at 0.02 steps), at 25 m/s, full throttle, no steering input for the whole run.
- **Duration:** 5.0 s simulated.
- **Metrics:** `maxLateralDeviationM` = maximum 2D (xz) distance from the racing line (`getClosestT` at 1000 samples); `maxForwardSpeedKmh`; `cornerT`; `cornerSharpness` (context).
- **Thresholds (pass):** `maxLateralDeviationM ≤ 6.0` (half the 12 m track width).
- **Expected on baseline:** **PASS** (~5.1 m) — regression guardrail.

## Scenario: `wrong-way-ai`

- **Intent:** Encodes story 12-11 AC4 — AI must recover from facing backward with backward velocity.
- **Spawn:** AI Stingray Z06 at grid slot 0, rotated 180° from track tangent with **−25 m/s** backward velocity (tightened from −15 m/s by review decision 2026-08-09 (D2)); real seeded `AIController` at Normal difficulty in RACING state.
- **Duration:** 6.0 s simulated.
- **Metrics:** `timeToForwardAlignedS` — time until `dot(forward, tangent) > 0.5` **sustained for 0.5 s**; `endAlignment`; `endSpeedKmh`.
- **Thresholds (pass):** `timeToForwardAlignedS ≤ 4.0`.
- **Expected on baseline (red):** the un-reworked AI stays backward for the full 6 s — **FAIL** (measured 2.617 s before the D2 tightening, so the gate has a true red phase).

## Scenario: `full-ai-lap`

- **Intent:** Whole-lap smoke test — AI completes a lap without sustained wrong-way driving or barrier pinning (story 12-11 AC4).
- **Spawn:** One AI Stingray Z06 at grid slot 0, Normal difficulty, seeded RNG.
- **Duration:** 40 s simulated (long pole; harness still completes in well under 60 s wall-clock).
- **Metrics:** `lapsCompleted` — derived from an **independent signed along-track distance** (integration of `velocity · trackTangent` over time), NOT the AI's internal t-ratchet; `maxWrongWaySeconds` (longest contiguous window with `speed > 5 km/h` and `dot < −0.5`); `wallPinTimeS` (longest contiguous window with `speed < 15 km/h` and lateral offset > 5.5 m); `endSpeedKmh`; `alongM`.
- **Thresholds (pass):** `lapsCompleted ≥ 1`; `maxWrongWaySeconds ≤ 2.0`; `wallPinTimeS ≤ 4.0`.
- **Expected on baseline:** **FAIL** — the seeded AI completes 0 laps in 40 s.
