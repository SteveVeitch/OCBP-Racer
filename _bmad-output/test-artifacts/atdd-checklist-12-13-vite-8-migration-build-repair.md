---
stepsCompleted:
  - step-01-preflight-and-context
  - step-02-generation-mode
  - step-03-test-strategy
  - step-04-generate-tests
  - step-05-validate-and-complete
lastStep: step-05-validate-and-complete
lastSaved: '2026-12-03'
workflowType: 'testarch-atdd'
storyId: '12.13'
storyKey: 12-13-vite-8-migration-build-repair
storyFile: _bmad-output/implementation-artifacts/stories/12-13-vite-8-migration-build-repair.md
atddChecklistPath: _bmad-output/test-artifacts/atdd-checklist-12-13-vite-8-migration-build-repair.md
generatedTestFiles: []
inputDocuments:
  - _bmad-output/specs/spec-12-13-vite-8-migration-build-repair/SPEC.md
  - _bmad-output/specs/spec-12-13-vite-8-migration-build-repair/stack.md
  - _bmad-output/implementation-artifacts/stories/12-13-vite-8-migration-build-repair.md
  - vite.config.ts
  - tsconfig.json
  - package.json
  - playwright.config.ts
  - scripts/physics-harness/_debug-ailap.ts
  - _bmad-output/project-context.md
---

# ATDD Checklist — 12-13 Vite 8 Migration and Build Repair

**Date:** 2026-12-03
**Author:** Steve
**Primary Test Level:** Command-level verification (type check, production build, browser smoke, existing suites)

Stack: frontend (Vite 8.3.5, Vitest 4.1.12, Playwright 1.61). Baseline commit: `62448bd`.

## Story Summary

As a **developer**,
I want **`npm run build` to succeed on the installed toolchain (Vite 8 / Vitest 4.1.12) and the planning docs to match it**,
so that **the pre-push checks are green again and releases can be cut from `main`**.

## Generation Mode

No new test files are generated. The story changes build configuration, one import, and documentation, and it restricts the diff to five files. The acceptance checks are existing commands whose pass or fail result is observable, so this checklist defines each check as a command with a red result on the baseline and the green result the implementation must produce.

## Test Strategy

| AC | Check | Command | Level | Priority |
| --- | --- | --- | --- | --- |
| AC 1 | Type check is clean | `npx tsc --noEmit` | Type check | P0 |
| AC 2 | Production build succeeds | `npm run build` | Build | P0 |
| AC 2 | Dependency versions untouched | `git diff --stat -- package.json package-lock.json` | VCS | P0 |
| AC 3 | Supported chunking API in config | `Select-String -Path vite.config.ts -Pattern 'manualChunks\|rollupOptions'` returns nothing | Static | P0 |
| AC 3 | Separate Three.js chunk | `Get-ChildItem dist/assets -Filter 'three*.js'` returns at least one file | Build output | P0 |
| AC 3 | No deprecation warning | `npm run build` output contains no `manualChunks` or `rollupOptions` warning | Build output | P1 |
| AC 4 | Config values preserved | `git diff 62448bd -- vite.config.ts` touches only the chunking block | VCS | P0 |
| AC 4 | Dev server and HMR | `npm run dev`, load `http://localhost:3000`, edit a source file | Manual smoke | P1 |
| AC 5 | Unit suite | `npm test` | Vitest | P0 |
| AC 5 | Browser suite | `npm run test:e2e` | Playwright | P0 |
| AC 6 | Production bundle runs | `npm run build`, `npx vite preview --port 4173`, load and start a race | Manual smoke | P0 |
| AC 6 | Bundle size budget | Node one-liner in `stack.md` reports under 2.00 MB gzipped JS | Measurement | P0 |
| AC 7 | Documents match toolchain | `Select-String` for `Vite 8` / `8.x` / `^8.3.5` / `^4.1.12` in the three documents | Static | P1 |
| All | Scope respected | `git diff --stat 62448bd` lists exactly five files | VCS | P0 |

## Red-Phase Evidence (baseline `62448bd`, recorded 2026-12-03)

| Check | Result on baseline | Status |
| --- | --- | --- |
| `npx tsc --noEmit` | exit 1: `scripts/physics-harness/_debug-ailap.ts(2,13): error TS6133: 'THREE' is declared but its value is never read.` | RED |
| `npx vite build` | exit 1: `TypeError: manualChunks is not a function` (55 modules transformed, then build failed) | RED |
| `dist/assets/three*.js` | absent (no successful build) | RED |
| `vite.config.ts` contains `rollupOptions` / `manualChunks` | lines 12 and 14 | RED |
| Documents name Vite 5.4 / 5.4 / ^5.4.21 | `epics.md:72`, `ARCHITECTURE-SPINE.md:97`, `project-context.md:25` | RED |
| `npm test` | 20 files, 259 passed | GREEN (regression baseline) |
| `npm run test:e2e` | not run at baseline; see Notes | UNMEASURED |
| Dev server, HMR, production preview, bundle size | not measurable while the build fails | BLOCKED |

The three document checks and the config check are red by inspection. They are listed so the green run has a complete before-and-after record.

## Implementation Checklist

### Check: type check (AC 1)

- [ ] Delete `import * as THREE from 'three'` at `scripts/physics-harness/_debug-ailap.ts:2`
- [ ] `npx tsc --noEmit` exits 0

### Check: production build and chunking (AC 2, AC 3)

- [ ] In `vite.config.ts`, replace `build.rollupOptions.output.manualChunks` with `build.rolldownOptions.output.codeSplitting.groups` as described in `stack.md`
- [ ] `npm run build` exits 0
- [ ] `dist/assets/` contains a `three*.js` chunk that is not the entry chunk
- [ ] Build output shows no deprecation warning for `manualChunks` or `rollupOptions`
- [ ] `git diff --stat -- package.json package-lock.json` is empty

### Check: dev server (AC 4)

- [ ] `npm run dev` serves on `http://localhost:3000`; main menu appears; browser console is empty
- [ ] A source edit triggers an HMR update without a reload (revert the edit afterwards)

### Check: test suites (AC 5)

- [ ] `npm test`: 259 passed across 20 files
- [ ] `npm run test:e2e`: all specs pass on chromium, firefox and webkit
- [ ] For any failing spec: run the same spec on baseline `62448bd` and record both results in the story completion notes

### Check: production bundle (AC 6)

- [ ] `npx vite preview --port 4173`: main menu appears with an empty console; a race starts and the car responds to input
- [ ] Gzipped JS total (one-liner in `stack.md`) is under 2.00 MB; record the figure in the completion notes

### Check: documentation (AC 7)

- [ ] `epics.md:72` AR4 reads `Vite 8`
- [ ] `ARCHITECTURE-SPINE.md:97` reads `8.x`
- [ ] `project-context.md:25-26` read `^8.3.5` (with `rolldownOptions.output.codeSplitting` named) and `^4.1.12`

### Check: scope

- [ ] `git diff --stat 62448bd` lists exactly: `vite.config.ts`, `scripts/physics-harness/_debug-ailap.ts`, `epics.md`, `ARCHITECTURE-SPINE.md`, `project-context.md`

## Running the Checks

```powershell
npx tsc --noEmit
npm run build
Get-ChildItem dist/assets -Filter *.js | Select-Object Name, Length
Select-String -Path vite.config.ts -Pattern 'manualChunks|rollupOptions'
npm test
npm run test:e2e
npx vite preview --port 4173
git diff --stat 62448bd
```

Bundle size, from the project root after `npm run build`:

```powershell
node -e "const fs=require('fs'),z=require('zlib'),p='dist/assets';let t=0;for(const f of fs.readdirSync(p).filter(f=>f.endsWith('.js'))){const g=z.gzipSync(fs.readFileSync(p+'/'+f)).length;t+=g}console.log((t/1048576).toFixed(2)+' MB gzipped JS')"
```

## Notes

- `npm run test:e2e` was not run while preparing this checklist. Playwright starts `npm run dev`, which does not type-check, so the suite can run on the baseline if a comparison is needed. Run it once before changing `vite.config.ts` if a clean before-and-after record is wanted.
- `npm run test:e2e` runs three browser projects and can take several minutes.
- No fixtures, data factories, mocks or `data-testid` attributes are needed.
- Knowledge fragments consulted: `test-quality.md` (one assertion per check, deterministic commands), `test-levels-framework.md` (check level chosen per criterion).
