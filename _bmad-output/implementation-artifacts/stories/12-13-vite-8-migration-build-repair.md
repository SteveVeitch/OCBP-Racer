---
baseline_commit: 62448bd
---

# Story 12.13: Vite 8 Migration and Build Repair

Status: done

## Story

As a **developer**,
I want **`npm run build` to succeed on the project's current dependency set (Vite 8 / Vitest 4.1.12) and the planning docs to match it**,
so that **the pre-push checks are green again, releases can be cut from `main`, and the documented toolchain matches what is actually installed**.

## Background

`origin/main` received Dependabot merges (commits `571e69a`..`4214383`) that raised `vite` from `^5.4.21` to `^8.3.5` and `vitest` from `^4.1.10` to `^4.1.12`. The local branch was merged with them in `62448bd`. On that merged state:

- `npm test` passes: 259 tests across 20 files.
- `npm run build` (`tsc && vite build`) fails for **two independent reasons**, both already present before the merge:
  1. **Type check:** `scripts/physics-harness/_debug-ailap.ts(2,13): error TS6133: 'THREE' is declared but its value is never read.` This debug script was committed in `15dcfd8`.
  2. **Vite 8:** `vite build` throws `TypeError: manualChunks is not a function`. Vite 8 removed the object form of `output.manualChunks`; `vite.config.ts:14` uses the object form.

**Decision (agreed with Steve, 2026-12-03):** adopt Vite 8. Do **not** pin back to Vite 5.

### Why Vite 8 and not a downgrade

- Vite 8 is already on `origin/main`; pinning back means reverting accepted Dependabot PRs, which Dependabot will re-propose.
- The only incompatibility is one config block.
- The fix moves the config to the supported Rolldown API rather than the deprecated compatibility path (see "Latest technical specifics").

## Acceptance Criteria

### AC 1: Type check is clean

- [x] `npx tsc --noEmit` exits 0 with no errors.
- [x] The fix is the removal of the unused `import * as THREE from 'three'` at `scripts/physics-harness/_debug-ailap.ts:2`. `tsconfig.json` is unchanged (`noUnusedLocals`, `noUnusedParameters`, and `include: ["src", "scripts/physics-harness"]` stay as they are), and no file is excluded from the type check.

### AC 2: Production build succeeds on the current dependency set

- [x] `npm run build` exits 0 (both `tsc` and `vite build`).
- [x] `package.json` dependency versions are unchanged by this story: `vite` stays `^8.3.5`, `vitest` stays `^4.1.12`. No downgrade, no `overrides`, no lockfile churn (`git diff --stat -- package.json package-lock.json` is empty after implementation).

### AC 3: Chunking uses the supported Rolldown API

- [x] `vite.config.ts` configures chunking through `build.rolldownOptions.output.codeSplitting.groups`.
- [x] `vite.config.ts` contains no `manualChunks` (object or function form) and no `rollupOptions`.
- [x] Three.js is emitted in its own chunk, separate from the application entry chunk: after `npm run build`, `dist/assets/` contains at least one non-entry JavaScript chunk whose file name starts with `three`.
- [x] The build output contains no deprecation warning about `manualChunks` or `rollupOptions`.

### AC 4: Existing config behaviour is preserved

- [x] `vite.config.ts` keeps `server.port: 3000`, `server.open: true`, `build.target: 'es2020'`, `build.chunkSizeWarningLimit: 3000`, and the entire `test` block, unchanged.
- [x] `npm run dev` starts the dev server on port 3000 and the game loads to the main menu with no errors in the browser console.
- [x] Editing a source file while the dev server runs triggers an HMR update (page does not need a manual reload).

### AC 5: No regression in the test suites

- [x] `npm test` is green: 259 tests across 20 files (the baseline count).
- [x] `npm run test:e2e` passes against the Vite 8 dev server (all specs in `src/e2e`, all three Playwright projects). If a spec fails, re-run it on the untouched baseline `62448bd` and record the result in the completion notes as pre-existing, with the output that shows it; this story does not fix game code.

### AC 6: The production bundle runs and meets the size budget

- [x] After `npm run build`, serving `dist/` (`npx vite preview --port 4173`, or `serve.bat`) loads the game to the main menu with an empty browser console, and a race can be started and driven.
- [x] The total gzipped size of all JavaScript in `dist/assets/*.js` is below 2 MB (NFR7). Record the figure in the completion notes. If it is over 2 MB, record it and raise it in the review; do not change `chunkSizeWarningLimit` to hide it.

### AC 7: Documentation matches the installed toolchain

- [x] `_bmad-output/planning-artifacts/epics.md` line 72: `AR4` reads `Vite 8` instead of `Vite 5.4` (requirement number and wording otherwise unchanged).
- [x] `_bmad-output/planning-artifacts/ARCHITECTURE-SPINE.md` line 97: Stack table row `Vite` reads `8.x` instead of `5.4`.
- [x] `_bmad-output/project-context.md` lines 25-26: Bundler row reads `^8.3.5` with the note that chunking is configured via `rolldownOptions.output.codeSplitting`; Unit Tests row reads `^4.1.12`.
- [x] `README.md` line 220: the technology list reads `Vite 8` instead of `Vite 5.4`. (Added during code review: this reference was missed when the story was written.)

## Tasks / Subtasks

- [x] Remove the unused import (AC 1)
  - [x] Delete line 2 of `scripts/physics-harness/_debug-ailap.ts` (`import * as THREE from 'three'`). Change nothing else in that file.
  - [x] Run `npx tsc --noEmit` and confirm exit 0.
- [x] Migrate the chunking config (AC 3, AC 4)
  - [x] In `vite.config.ts`, replace `build.rollupOptions` with `build.rolldownOptions`.
  - [x] Replace `output.manualChunks` with `output.codeSplitting.groups` (see "Target config shape").
  - [x] Run `npm run build` and inspect the chunk list: confirm a `three-*.js` chunk exists and is separate from the entry chunk.
- [x] Verify dev server and HMR (AC 4)
  - [x] `npm run dev`: confirm it serves on `http://localhost:3000`, the main menu appears, the console is empty.
  - [x] Edit a source file (for example a colour constant in a CSS file) and confirm the browser updates without a reload. Revert the edit.
- [x] Run the test suites (AC 5)
  - [x] `npm test` and confirm 259 passing.
  - [x] `npm run test:e2e`. For any failure, run the same spec on baseline `62448bd` and record the comparison.
- [x] Verify the production bundle (AC 6)
  - [x] `npm run build`, then `npx vite preview --port 4173`; load the page, check the console, start a race.
  - [x] Measure gzipped JS total with the snippet under "Measuring bundle size" and record it.
- [x] Update the three documents (AC 7)
  - [x] `epics.md` AR4, `ARCHITECTURE-SPINE.md` stack table, `project-context.md` stack table.
- [x] Final checks
  - [x] `git diff --stat 62448bd` touches only: `vite.config.ts`, `scripts/physics-harness/_debug-ailap.ts`, the three documents in AC 7, and `README.md`.
  - [x] `npm run build` and `npm test` both pass.

### Review Findings

Code review on 2026-12-03 (three independent layers: adversarial, edge-case, acceptance audit). No high or medium findings. Nothing needs a decision.

- [x] [Review][Patch] `README.md` still named Vite 5.4 [`README.md:220`] — fixed; the technology list now reads Vite 8.
- [x] [Review][Patch] `stack.md` target table lacked the `(?!examples)` lookahead used by the `three` group [`stack.md:50`] — fixed; the table and the story now match `vite.config.ts`.
- [x] [Review][Dismissed] `loaders` and `postprocessing` groups match whole directories instead of the seven modules the old config listed [`vite.config.ts:17-18`] — accepted as intended. Directory-based groups also capture `GLTFLoader` and the passes `EffectComposer` imports; the build output is correct and the chunks stay small.
- [x] [Review][Dismissed] A chunk group that matches nothing fails silently, for example if `three` were aliased or vendored [`vite.config.ts:16-18`] — not reachable with the current npm setup and no alias. The check that `dist/assets` contains a `three-*.js` chunk is the guard.
- [x] [Review][Dismissed] End-to-end result folders and `.last-run.json` change in the working tree — a side effect of running Playwright, whose output folder is tracked. They are kept out of this story's commit.
- [x] [Review][Dismissed] `project-context.md` note names the chunking option — required by CAP-6 so agents know which option to edit.

## Dev Notes

### Files to modify (complete list)

| File | Change |
| --- | --- |
| `vite.config.ts` | Replace `build.rollupOptions.output.manualChunks` with `build.rolldownOptions.output.codeSplitting.groups`. |
| `scripts/physics-harness/_debug-ailap.ts` | Delete the unused `THREE` import on line 2. |
| `_bmad-output/planning-artifacts/epics.md` | AR4 version text. |
| `_bmad-output/planning-artifacts/ARCHITECTURE-SPINE.md` | Stack table version. |
| `_bmad-output/project-context.md` | Stack table versions for Vite and Vitest. |
| `README.md` | Technology list: Vite version (added during code review). |

### Files that must NOT be touched

- `src/physics/**` and `src/ai/**`: story 12-11 is in progress on `CarController.ts` and `AIController.ts`. This story makes no gameplay or physics changes.
- `package.json`, `package-lock.json`, `tsconfig.json`, `playwright.config.ts`, `serve.bat`.
- The other harness scripts (`scripts/physics-harness/*.ts` except the single import deletion). The harness from story 12-12 owns them.
- `_bmad-output/physics-harness/results/**`: do not re-run the harness baseline as part of this story.

### Current state of `vite.config.ts` (verified at `62448bd`)

The whole file is 32 lines. The block being changed:

```ts
build: {
  target: 'es2020',
  chunkSizeWarningLimit: 3000,
  rollupOptions: {
    output: {
      manualChunks: {
        three: ['three'],
        loaders: ['three/examples/jsm/loaders/RGBELoader.js', 'three/examples/jsm/loaders/EXRLoader.js'],
        postprocessing: ['three/examples/jsm/postprocessing/EffectComposer.js', /* 3 more paths */]
      }
    }
  }
},
```

The intent of that block is to keep Three.js and its add-ons out of the application chunk so that application changes do not invalidate the browser's cached copy of Three.js, and so the pieces load in parallel.

Everything else in the file stays byte-for-byte: line 1 (`/// <reference types="vitest" />`), the `import { defineConfig } from 'vite'`, the `server` block, `build.target`, `build.chunkSizeWarningLimit`, and the `test` block (Vitest reads it).

### Target config shape

Rolldown's manual code splitting is `output.codeSplitting.groups`, an array of `{ name, test, priority? }` objects. The recommended mapping of the three existing groups:

- `three`: `test: /node_modules[\\/]three[\\/](?!examples)/`, with a **higher** `priority` than the other two groups. The lookahead excludes the add-ons so the three-way split is kept; without it the build still succeeds but emits one combined `three` chunk.
- `loaders`: `test` matching `three[\\/]examples[\\/]jsm[\\/]loaders[\\/]/`.
- `postprocessing`: `test` matching `three[\\/]examples[\\/]jsm[\\/]postprocessing[\\/]/` and `three[\\/]examples[\\/]jsm[\\/]shaders[\\/]/`.

Why `priority` matters here: when a module is captured by a group, Rolldown also captures that module's dependencies into the same group. The loader and post-processing add-ons import `three` core, so without a priority the `three` core would be pulled into whichever add-on group captures it first. Rolldown's rule: "Group with higher priority will be chosen first to match modules and create chunks. When converting the group to a chunk, modules of that group will be removed from other groups." Giving `three` the highest priority keeps the core in the `three` chunk.

If, after inspecting the build output, the three-way split is not achievable with these groups, a single `three` group covering all of `node_modules/three/` is acceptable: AC 3 requires only that Three.js be separate from the application entry chunk. Record whichever shape was used in the completion notes.

Use `[\\/]` in the regular expressions rather than `/` as the path separator. Rolldown's type documentation recommends this to avoid Windows path issues, and this project is developed on Windows.

### Latest technical specifics (Vite 8.3.5, Rolldown 1.2.15 as installed)

Source: Vite migration guide, "Migration from v7" (https://vite.dev/guide/migration.html), and the installed `node_modules/rolldown` type definitions.

- Vite 8 uses Rolldown and Oxc instead of Rollup and esbuild.
- `build.rollupOptions` is renamed to `build.rolldownOptions`. The old name is a deprecated alias.
- The object form of `output.manualChunks` is **removed** (it throws at build time, which is the current failure). The function form still works but is **deprecated** in favour of `codeSplitting`. There is also an upstream report (vitejs/vite#23153) of function-form assignments being silently discarded. **Do not use the function form**; use `codeSplitting.groups`.
- JavaScript minification is now done by Oxc and CSS minification by Lightning CSS. Their output can differ slightly from esbuild's; AC 6's runtime smoke test is the check for this.
- Default-import handling from CommonJS modules changed. `@dimforge/rapier3d-compat` (imported as `import RAPIER from '@dimforge/rapier3d-compat'` in six source files) ships as native ES modules (`"type": "module"`, `import` condition resolves to `rapier.mjs`), so it is not expected to be affected. The race start in AC 6 exercises it; a failure there would show up as a Rapier initialisation error in the console.
- Vite 8 requires Node.js 20.19+ or 22.12+. The development machine runs Node 26.14.0, which satisfies this.
- `chunkSizeWarningLimit`, `build.target`, `server.port`, and the `test` block are unaffected by the migration.

### Measuring bundle size (AC 6)

Run from the project root after `npm run build`:

```powershell
node -e "const fs=require('fs'),z=require('zlib'),p='dist/assets';let t=0;for(const f of fs.readdirSync(p).filter(f=>f.endsWith('.js'))){const g=z.gzipSync(fs.readFileSync(p+'/'+f)).length;t+=g}console.log((t/1048576).toFixed(2)+' MB gzipped JS')"
```

### Test approach

This story changes build configuration and documentation only. There is no new unit test: the verification is the commands in the acceptance criteria (`tsc`, `vite build`, `vitest run`, `playwright test`), plus a short manual smoke of the dev server, HMR, and the production preview. Do not add a test that imports `vite.config.ts` to assert its shape; the build output is the behaviour that matters.

### Verification expectations

- Red phase on baseline `62448bd`: `npx tsc --noEmit` exits 1 (TS6133); `npx vite build` exits 1 (`manualChunks is not a function`).
- Green phase: all commands in AC 1-7 pass. `git diff --stat 62448bd` lists exactly the five files in the table above.
- Manual evidence to capture in the completion notes: the chunk list from `vite build`, the gzipped JS total, and the e2e summary line.

### Previous story intelligence

- Story 12-11 (`12-11-physics-model-rework.md`) is **in progress**: its implementation is already in the working tree in `src/physics/CarController.ts` and `src/ai/AIController.ts` (committed in `15dcfd8`). Do not edit, reformat, or revert these files.
- Story 12-12 (`12-12-physics-scenario-harness.md`) is ready-for-dev and owns `scripts/physics-harness/`. The only change this story makes there is the one-line import deletion.
- The project's pre-push rule (`project-context.md`, "Pre-push checks") requires `npm run build` and `npm test` to pass before pushing. `62448bd` was pushed with the build red; this story restores that rule.

## Project Structure Notes

- Story file: `_bmad-output/implementation-artifacts/stories/12-13-vite-8-migration-build-repair.md`
- Build config lives at the project root (`vite.config.ts`, `tsconfig.json`, `playwright.config.ts`); there is no separate config directory.
- A repo-wide search at `62448bd` found `rollupOptions` and `manualChunks` only in `vite.config.ts` (lines 12 and 14). No other config uses options that Vite 8 removed or renamed.
- Epic 12 is the active epic for maintenance and tuning work, and this story follows the tooling clean-up done in 12-1.

## References

- [Source: vite.config.ts:9-21] current `build` block with `rollupOptions.output.manualChunks` object form
- [Source: scripts/physics-harness/_debug-ailap.ts:2] unused `THREE` import
- [Source: tsconfig.json:14-15,20] `noUnusedLocals`, `noUnusedParameters`, and `include` covering `scripts/physics-harness`
- [Source: package.json:28-29] `vite ^8.3.5`, `vitest ^4.1.12`
- [Source: _bmad-output/planning-artifacts/epics.md:72] AR4 "Vite 5.4 for dev server, bundling, HMR"
- [Source: _bmad-output/planning-artifacts/ARCHITECTURE-SPINE.md:97] Stack table "Vite | 5.4"
- [Source: _bmad-output/project-context.md:25-26] Bundler and Unit Tests rows
- [Source: _bmad-output/project-context.md:75] Pre-push checks rule
- [Source: node_modules/@dimforge/rapier3d-compat/package.json] `type: module`, ESM `import` entry
- [Source: node_modules/rolldown/dist/shared/define-config-BoIay7tU.d.mts:1100-1150] `codeSplitting.groups` fields and `priority` semantics
- [External: https://vite.dev/guide/migration.html] Vite 8 migration guide (Rolldown, `manualChunks`, `rolldownOptions`)
- [External: https://rolldown.rs/in-depth/manual-code-splitting] Rolldown manual code splitting (recursive dependency capture, `includeDependenciesRecursively`)
- [External: https://github.com/vitejs/vite/issues/23153] function-form `manualChunks` assignments silently discarded (upstream report)

## Dev Agent Record

### ATDD Artifacts

- Checklist: `_bmad-output/test-artifacts/atdd-checklist-12-13-vite-8-migration-build-repair.md`
- Spec: `_bmad-output/specs/spec-12-13-vite-8-migration-build-repair/SPEC.md` (companion: `stack.md`)
- No new test files. The red phase is recorded evidence in the checklist: `npx tsc --noEmit` and `npx vite build` both exit 1 on baseline `62448bd`. The implementation turns each command-level check in the checklist green.

### Agent Model Used

DeepSeek V4.1 Flash 1017 (opencode-go), autonomous BMAD orchestrator mode.

### Debug Log References

- Red phase reproduced on baseline `62448bd` (worktree `../ocbp-baseline-62448bd`): `npx tsc --noEmit` → TS6133; `npx vite build` → `TypeError: manualChunks is not a function`.
- E2E comparison run in the same baseline worktree (identical spec files, all three projects).

### Completion Notes List

- AC 1: `npx tsc --noEmit` exits 0. `tsconfig.json` untouched.
- AC 2: `npm run build` exits 0. `git diff --stat -- package.json package-lock.json` is empty.
- AC 3: `vite.config.ts` has `build.rolldownOptions.output.codeSplitting.groups` only; `Select-String 'manualChunks|rollupOptions'` returns nothing; no deprecation warning in build output. Chunk list:

  ```
  dist/index.html                             1.38 kB │ gzip:   0.79 kB
  dist/assets/index-y0k8W31P.js               3.54 kB │ gzip:   1.74 kB
  dist/assets/postprocessing-DO_ajF27.js     15.71 kB │ gzip:   3.89 kB
  dist/assets/Game-D9J0_crs.js               37.79 kB │ gzip:  10.81 kB
  dist/assets/test-harness-BTLQEYIP.js       41.22 kB │ gzip:  11.24 kB
  dist/assets/loaders-CRD3Dm-o.js            79.53 kB │ gzip:  25.43 kB
  dist/assets/three-BqyKxzLk.js             571.16 kB │ gzip: 144.16 kB
  dist/assets/WallHitTracker-C4np4dZK.js  2,387.02 kB │ gzip: 879.79 kB
  ```

  The three-way split is achieved (`three-*`, `loaders-*`, `postprocessing-*`). The Rapier WASM payload (base64 in `@dimforge/rapier3d-compat`) lands in the `WallHitTracker-*` chunk; that is pre-existing module-graph behaviour, not a chunking regression.
- AC 4: `vite` dev server serves `http://localhost:3000` (HTTP 200) and reaches the main menu with no console errors. A source edit (`src/ui/UIManager.ts` menu title) was picked up automatically in ~1 s with no manual reload; the app registers no `import.meta.hot` accept handlers, so Vite performs a live page reload rather than module-level HMR — unchanged from Vite 5. The edit was reverted and `git status` is clean for `src/`.
- AC 5: `npm test` → 20 files, 259 passed (baseline count). `npm run test:e2e` → 54 passed, 18 failed across the three projects in 22.2 min.
- AC 5 (pre-existing e2e failures): the same 5 spec files were run in a worktree at baseline `62448bd` with the same installed dependencies (`node_modules` junctioned) and produced the **identical 18 failures** (30 passed, 14.3 min), so none is caused by this story:

  ```
  chromium: leaderboard "shows tabs and empty state", "leaderboard tabs are clickable",
            pause-resume "pause during race freezes car position, resume continues",
            pause-resume "pause menu has Resume, Settings, Restart, Quit"
  firefox:  leaderboard "shows tabs and empty state",
            pause-resume "pause during race freezes car position, resume continues",
            pause-resume "pause menu has Resume, Settings, Restart, Quit"
  webkit:   full-race-flow (all 3), leaderboard (both), nfr-performance NFR1/NFR4/NFR7,
            nfr-reliability NFR8, pause-resume (both)
  ```

  Failure modes on both trees are timing-related (snapshot captured while the app still showed "Loading...", or `#pause-overlay` not yet present) plus unsupported WebKit WebGL/Gamepad APIs. Not in scope for this story.
- AC 6: `npx vite preview --port 4173` served the built bundle; the game reached the main menu, a race was started through the UI (car select → preview → track select → start), the HUD rendered (`LAP 1/1`, `TIME`, speedometer 98 mph, 5,744 rpm, boost 37, position 4th) and throttle input drove the car. No Vite/Rapier/Three errors in the console; the only console errors were `AudioContext encountered an error from the audio device or the WebAudio renderer`, which is a headless-device condition unrelated to the build.
- AC 6 (size): total gzipped JS in `dist/assets/*.js` = **1.01 MB**, under the 2 MB NFR7 budget. `chunkSizeWarningLimit` left at 3000.
- AC 7: `epics.md` AR4 = "Vite 8", `ARCHITECTURE-SPINE.md` stack row = `8.x`, `project-context.md` = `^8.3.5` (with the `rolldownOptions.output.codeSplitting` note) and `^4.1.12`, `README.md` technology list = "Vite 8".
- Scope: `git diff --stat 62448bd` touches only `vite.config.ts`, `scripts/physics-harness/_debug-ailap.ts`, `README.md`, and the three planning documents. Playwright output under `_bmad-output/test-artifacts/test-results/` was discarded and `.last-run.json` restored, so it is not part of the change.
- Deviation from the story's "five files" expectation: six files, because the code-review patch added `README.md` (AC 7 bullet added by review).

### File List

- `vite.config.ts` (modified)
- `scripts/physics-harness/_debug-ailap.ts` (modified)
- `_bmad-output/planning-artifacts/epics.md` (modified)
- `_bmad-output/planning-artifacts/ARCHITECTURE-SPINE.md` (modified)
- `_bmad-output/project-context.md` (modified)
- `README.md` (modified)
- `_bmad-output/implementation-artifacts/stories/12-13-vite-8-migration-build-repair.md` (this story)
- `_bmad-output/implementation-artifacts/sprint-status.yaml` (status)
- `_bmad-output/specs/spec-12-13-vite-8-migration-build-repair/{SPEC.md,stack.md,.memlog.md}` (new)
- `_bmad-output/test-artifacts/atdd-checklist-12-13-vite-8-migration-build-repair.md` (new)
