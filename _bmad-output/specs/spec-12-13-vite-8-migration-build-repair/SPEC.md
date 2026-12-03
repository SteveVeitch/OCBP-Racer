---
id: SPEC-12-13-vite-8-migration-build-repair
companions:
  - stack.md
sources:
  - _bmad-output/implementation-artifacts/stories/12-13-vite-8-migration-build-repair.md
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Vite 8 Migration and Build Repair

## Why

This is a pain to solve combined with a deprecation to meet. Dependabot merges on `origin/main` raised Vite from `^5.4.21` to `^8.3.5`. As a result `npm run build` fails on `main`: Vite 8 removed the object form of `manualChunks`, which `vite.config.ts` uses, so the production bundle can no longer be produced and releases cannot be cut. A second, unrelated failure (an unused import in a harness debug script) breaks the `tsc` step of the same command. The project rule that `npm run build` and `npm test` must pass before pushing is therefore unmet, and the planning documents still describe Vite 5.4.

## Capabilities

- **CAP-1** — Clean type check
  - **intent:** Developer can type-check the whole project, including the physics harness scripts, with zero errors.
  - **success:** `npx tsc --noEmit` exits 0 and `tsconfig.json` is unchanged.

- **CAP-2** — Production build on the installed toolchain
  - **intent:** Developer can produce the production bundle from the dependency set already declared in `package.json`.
  - **success:** `npm run build` exits 0 with `vite` at `^8.3.5` and `vitest` at `^4.1.12`; `package.json` and `package-lock.json` show no diff.

- **CAP-3** — Three.js cached independently of application code
  - **intent:** Developer can rely on Three.js being shipped in its own chunk so that application changes do not invalidate the browser's cached copy.
  - **success:** After `npm run build`, `dist/assets/` contains a non-entry JavaScript chunk whose file name starts with `three`; `vite.config.ts` contains no `manualChunks` and no `rollupOptions`; the build prints no deprecation warning for either.

- **CAP-4** — Dev server behaviour unchanged on Vite 8
  - **intent:** Developer can run the dev server and the browser test suite exactly as before the upgrade.
  - **success:** `npm run dev` serves on port 3000, the game reaches the main menu with an empty browser console, an edit to a source file updates the page without a reload, and `npm run test:e2e` passes or every failing spec is shown to fail on baseline `62448bd` too.

- **CAP-5** — Production bundle runs within the size budget
  - **intent:** Developer can serve the built `dist/` and get a working game.
  - **success:** `npx vite preview` serves a build that reaches the main menu with an empty console, a race can be started and driven, and the total gzipped size of `dist/assets/*.js` is under 2 MB (NFR7).

- **CAP-6** — Documentation matches the installed toolchain
  - **intent:** Developer and agents read a toolchain description that matches what is installed.
  - **success:** `epics.md` AR4 says Vite 8, `ARCHITECTURE-SPINE.md` lists Vite 8.x, and `project-context.md` lists Vite `^8.3.5` and Vitest `^4.1.12` with the chunking option named.

## Constraints

- Keep `vite` at `^8.3.5` and `vitest` at `^4.1.12`. No downgrade, no `overrides`, no lockfile changes.
- Configure chunking through `build.rolldownOptions.output.codeSplitting.groups`. The object form of `manualChunks` is removed in Vite 8 and the function form is deprecated, with an upstream report of its assignments being silently discarded.
- Do not loosen type checking: `noUnusedLocals` and `noUnusedParameters` stay on and `scripts/physics-harness` stays in the `tsconfig.json` include.
- Do not modify `src/physics/**`, `src/ai/**`, `package.json`, `package-lock.json`, `tsconfig.json`, `playwright.config.ts`, `serve.bat`, or any harness script other than deleting the single unused import. Stories 12-11 and 12-12 own that work.
- Preserve `server.port: 3000`, `server.open: true`, `build.target: 'es2020'`, `build.chunkSizeWarningLimit: 3000`, and the `test` block unchanged.
- Chunk-group regular expressions use `[\\/]` as the path separator, because the project is developed on Windows.
- Project rules apply: no comments in code, no new unit test that imports `vite.config.ts`, conventional commit prefix.

## Non-goals

- No game code changes. End-to-end failures that also fail on the baseline are recorded with evidence, not fixed here.
- No gameplay or physics changes, and no work on stories 12-11 or 12-12.
- No change to the release flow (`vite build`, ZIP `dist/` with `serve.bat`).
- No bundle optimisation beyond meeting the 2 MB gzipped budget.

## Success signal

On a clean checkout of the finished commit, `npm run build` and `npm test` both pass, `npx vite preview` serves a game that reaches the main menu with an empty console and starts a race, `dist/assets/` holds a separate `three` chunk, and the three planning documents name Vite 8.

## Assumptions

- The end-to-end suite is runnable locally: Playwright browsers for Chromium, Firefox and WebKit are installed on the development machine.
- Node 26.14.0 on the development machine satisfies the Vite 8 requirement (20.19+ or 22.12+). The repository has no CI configuration, so no other environment needs checking.
- Chunk granularity beyond a separate `three` chunk (keeping `loaders` and `postprocessing` as their own chunks) is left to the implementing agent; a single `three` chunk is acceptable.
- Rapier's default imports are not affected by the Vite 8 CommonJS interop change, because `@dimforge/rapier3d-compat` ships as native ES modules. The race-start check in CAP-5 confirms it.
- Whether the bundle met the 2 MB gzipped budget before the upgrade is unmeasured. If it is over after the change, the figure is recorded and raised rather than hidden.

## Open Questions

- None. Toolchain versions, the chunking API, the scope boundary, and the success criteria are all fixed by this spec.
