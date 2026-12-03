---
project_name: 'OCBP Racer'
user_name: 'Steve'
date: '2026-07-30'
sections_completed: ['technology_stack', 'language_rules', 'framework_rules', 'testing_rules', 'code_quality_rules', 'workflow_rules', 'critical_dont_miss_rules']
existing_patterns_found: 8
status: 'complete'
rule_count: 31
optimized_for_llm: true
---

# Project Context for AI Agents

_This file contains critical rules and patterns that AI agents must follow when implementing code in this project. Focus on unobvious details that agents might otherwise miss._

---

## Technology Stack & Versions

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Language | TypeScript | ^7.0.2 | `strict: true`, `noUnusedLocals`, `noUnusedParameters` |
| 3D Rendering | Three.js | ^0.185.1 | WebGL2, PCFSoftShadowMap, ACESFilmicToneMapping, SRGBColorSpace |
| Physics | Rapier3D | ^0.19.3 | WASM-accelerated, compat mode (`@dimforge/rapier3d-compat`) |
| Bundler | Vite | ^8.3.5 | Dev on :3000, HMR, `target: es2020`; chunking via `rolldownOptions.output.codeSplitting` (Vite 8 / Rolldown) |
| Unit Tests | Vitest | ^4.1.12 | `globals: true`, `environment: node`, `include: src/**/*.test.ts` |
| E2E Tests | Playwright | ^1.61.1 | Full browser tests |
| State Management | Vanilla TS (no framework) | — | 11-state machine, manual transition guards |
| UI Rendering | HTML/CSS overlay on Three.js canvas | — | No canvas-based UI, no React/Vue/Svelte |
| Procedural Audio | Web Audio API oscillators | — | No audio files; engine/turbo/tire/wind via oscillator nodes |

## Critical Implementation Rules

### Language-Specific Rules

- **TypeScript strict mode** is enforced — `strict: true`, `noUnusedLocals`, `noUnusedParameters` — unused code produces a build error
- **ES modules** — `"type": "module"`, named exports preferred, no default exports
- **No JS framework** — vanilla TypeScript classes; no decorators, JSX, or framework reactivity
- **Test files co-located** — `*.test.ts` lives beside the source file it tests
- **Error handling** — `try/catch` with silent fallbacks for localStorage/optional features; `console.warn` for recoverable issues, `console.error` for fatal; never throw in event handlers
- **NaN guard** — every physics tick must check for NaN in car position/velocity and reset to `(0, 0.5, 0)` if detected

### Framework-Specific Rules

- **Three.js entity model** — `Group` for composite objects (cars), `InstancedMesh` for particles (rain: 3000 drops), custom `BufferGeometry` for track road/barriers
- **Fixed-timestep physics at 120 Hz** — accumulator pattern, frame cap clamped to 0.1s max
- **Rapier compat mode** — `import '@dimforge/rapier3d-compat'` then `RAPIER.init();` once; `RigidBody` for cars (dynamic), barriers are fixed/static
- **Ground-enforced car body** — car Y snapped to `y = 0.5` every physics tick (not true suspension); all cars share the same Rapier physics controller
- **Fog** — `FogExp2` with color `#0d1520`, density `0.006`; toggleable via settings
- **Headlights** — 2 `SpotLight` per car (intensity 8, range 30, angle 0.4), active only at night/dusk/dawn
- **Post-processing** — `EffectComposer` + `UnrealBloomPass`; quality presets: Low (disabled), Medium (half-res, 0.4 strength), High (full-res, 0.6 strength)
- **HDR env maps** — loaded dynamically from `assets/hdr/*.exr` at runtime (not bundled); dedicated preview scene has its own EffectComposer

### Testing Rules

- **Vitest for unit/integration** — `environment: node`, `globals: true`, test files in `src/**/*.test.ts`
- **Playwright for E2E** — full browser tests under `e2e/`
- **Test naming convention** — `describe` includes AC ID tag: `CarController (10-2-UNIT-01) > RPM > with gearbox`
- **Co-located tests** — test file placed next to the source module, never in `__tests__/`
- **No mocking of Three.js/Rapier** — use real instances; physics world and scene are lightweight enough for unit tests

### Code Quality & Style Rules

- **No comments** — code should be self-documenting; never add comments unless the user explicitly asks
- **UI font** — `Rajdhani` (Google Fonts), system-ui fallback; buttons 22px uppercase with 3px letter-spacing
- **Color palette** — primary `#00ff88` (neon green), secondary `#ff3366` (hot pink), accent `#ffcc00` (gold), backgrounds `rgba(10, 10, 26, 0.92)`
- **Naming** — `camelCase` for variables/functions/methods, `PascalCase` for classes/types/interfaces
- **No console.log** — use `console.warn` for recoverable issues, `console.error` for failures; test-harness provides `log()` / `logError()`

### Development Workflow Rules

- **SDD gate** — all code changes must go through the BMAD pipeline (`bmad-create-story` → `bmad-spec` → `bmad-testarch-atdd` → `bmad-dev-story` → `bmad-code-review`)
- **Spec-audit at code review** — every code review must verify that the implementation matches the spec ACs exactly. Use `_bmad-output/implementation-artifacts/review-checklist.md` as the canonical checklist.
- **Conventional commits** — `feat:`, `fix:`, `chore:`, `refactor:`, `test:` prefixes
- **Pre-push checks** — `npm run build` (tsc + vite) and `npm test` must pass before pushing
- **Release flow** — tag with `v{major}.{minor}.{patch}`, run `vite build`, ZIP `dist/` + `serve.bat`, create GitHub release with `gh release create`

### Critical Don't-Miss Rules

- **State machine VALID_TRANSITIONS** — every transition must be in the whitelist or it silently returns `false` + `console.warn`
- **`transition()` returns `boolean`** — don't assume the state changed; check the return value if it matters
- **2 physics steps per frame** — fixed 120 Hz accumulator means two Rapier steps per render frame at 60 FPS
- **No audio files** — engine/turbo/tire/wind/collision all via Web Audio API oscillators and noise; no `Audio` or `Howl`
- **UI is HTML overlay, not canvas** — Three.js canvas fills viewport, all menus/HUD are DOM elements with CSS
- **Car preview has its own scene** — separate `Scene`, `Camera`, `EffectComposer` from the main race scene
- **Settings in localStorage** — key `ocbp-settings`, auto-loaded in StateMachine constructor; partial updates via `updateSettings()`
- **Gamepad + keyboard merged (OR)** — both input sources active simultaneously; gamepad disconnect falls back to keyboard transparently
- **Release channel filtering** — `getCarsForReleaseChannel()` / `getTracksForReleaseChannel()` filter by `releaseChannel`; default is `blue` (all content)
- **HDR files not bundled** — `assets/hdr/*.exr` loaded at runtime via `EXRLoader`; must exist at those paths

---

## Usage Guidelines

**For AI Agents:**

- Read this file before implementing any code
- Follow ALL rules exactly as documented
- When in doubt, prefer the more restrictive option
- Update this file if new patterns emerge

**For Humans:**

- Keep this file lean and focused on agent needs
- Update when technology stack changes
- Review quarterly for outdated rules
- Remove rules that become obvious over time

Last Updated: 2026-07-30
