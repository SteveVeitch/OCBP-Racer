# Stack: Vite 8 migration specifics

Implementation reference for SPEC-12-13. Versions are those installed at baseline `62448bd`: Vite 8.3.5, Rolldown 1.2.15, Vitest 4.1.12, Node 26.14.0.

## Baseline failures (both reproduced on `62448bd`)

| Step | Command | Failure |
| --- | --- | --- |
| Type check | `npx tsc --noEmit` | `scripts/physics-harness/_debug-ailap.ts(2,13): error TS6133: 'THREE' is declared but its value is never read.` |
| Bundle | `npx vite build` | `TypeError: manualChunks is not a function` |

Tests at baseline: `npm test` passes 259 tests across 20 files.

## Files to change (complete list)

| File | Change |
| --- | --- |
| `vite.config.ts` | Replace `build.rollupOptions.output.manualChunks` with `build.rolldownOptions.output.codeSplitting.groups`. |
| `scripts/physics-harness/_debug-ailap.ts` | Delete line 2, `import * as THREE from 'three'`. |
| `_bmad-output/planning-artifacts/epics.md` | Line 72, AR4: `Vite 5.4` becomes `Vite 8`. |
| `_bmad-output/planning-artifacts/ARCHITECTURE-SPINE.md` | Line 97, Stack table: `5.4` becomes `8.x`. |
| `_bmad-output/project-context.md` | Lines 25-26: Bundler row `^8.3.5` with the chunking option named; Unit Tests row `^4.1.12`. |

## Current `vite.config.ts` build block

```ts
build: {
  target: 'es2020',
  chunkSizeWarningLimit: 3000,
  rollupOptions: {
    output: {
      manualChunks: {
        three: ['three'],
        loaders: ['three/examples/jsm/loaders/RGBELoader.js', 'three/examples/jsm/loaders/EXRLoader.js'],
        postprocessing: ['three/examples/jsm/postprocessing/EffectComposer.js', 'three/examples/jsm/postprocessing/RenderPass.js', 'three/examples/jsm/postprocessing/UnrealBloomPass.js', 'three/examples/jsm/shaders/LuminosityHighPassShader.js', 'three/examples/jsm/shaders/CopyShader.js']
      }
    }
  }
},
```

Everything outside this block stays byte-for-byte, including line 1 (`/// <reference types="vitest" />`), the `server` block, and the `test` block that Vitest reads.

## Target chunking config

Rolldown's manual code splitting is `output.codeSplitting.groups`: an array of `{ name, test, priority? }`.

| Group | `test` | `priority` |
| --- | --- | --- |
| `three` | `/node_modules[\\/]three[\\/](?!examples)/` | highest of the three |
| `loaders` | matches `three[\\/]examples[\\/]jsm[\\/]loaders[\\/]/` | lower |
| `postprocessing` | matches `three[\\/]examples[\\/]jsm[\\/]postprocessing[\\/]/` and `three[\\/]examples[\\/]jsm[\\/]shaders[\\/]/` | lower |

Why `priority` is needed: when a group captures a module, Rolldown also captures that module's dependencies into the same group. The add-ons import `three` core, so without a priority the core is pulled into whichever add-on group captures it first. Rolldown's rule: "Group with higher priority will be chosen first to match modules and create chunks. When converting the group to a chunk, modules of that group will be removed from other groups."

The `(?!examples)` lookahead on the `three` group is also required for the three-way split. Without it the `three` group captures the add-ons too and the build emits a single 666 kB `three` chunk. Without the priority the `three` group captures nothing and the core merges into the `loaders` chunk. Both shapes still meet CAP-3's minimum of a `three` chunk, but neither matches the table above.

If the build output shows the three-way split cannot be held with these groups, a single `three` group is acceptable. CAP-3 requires only a `three` chunk separate from the entry chunk.

Do not use the function form of `manualChunks`: it is deprecated in Vite 8 and vitejs/vite#23153 reports its assignments being silently discarded.

## Vite 8 behaviour changes relevant to verification

- JavaScript is minified by Oxc and CSS by Lightning CSS instead of esbuild. Output can differ slightly; the production smoke test in CAP-5 is the check.
- Default imports from CommonJS modules are resolved differently. `@dimforge/rapier3d-compat` is `"type": "module"` with an ESM `import` entry (`rapier.mjs`), so its default import in six source files is not expected to change. A failure would appear as a Rapier initialisation error in the console when a race starts.
- `build.rollupOptions` is a deprecated alias for `build.rolldownOptions`.
- Vite 8 needs Node 20.19+ or 22.12+.

A repository-wide search at baseline found `rollupOptions` and `manualChunks` only in `vite.config.ts`.

## Verification commands

```powershell
npx tsc --noEmit                     # CAP-1: exit 0
npm run build                        # CAP-2: exit 0; note the chunk list
Get-ChildItem dist/assets -Filter *.js | Select-Object Name, Length   # CAP-3: a three-*.js chunk exists
npm run dev                          # CAP-4: serves on http://localhost:3000
npm test                             # 259 passing, 20 files
npm run test:e2e                     # CAP-4
npx vite preview --port 4173         # CAP-5: main menu, empty console, start a race
git diff --stat -- package.json package-lock.json   # empty
git diff --stat 62448bd              # only the five files listed above
```

## Measuring gzipped JavaScript (CAP-5)

Run from the project root after `npm run build`:

```powershell
node -e "const fs=require('fs'),z=require('zlib'),p='dist/assets';let t=0;for(const f of fs.readdirSync(p).filter(f=>f.endsWith('.js'))){const g=z.gzipSync(fs.readFileSync(p+'/'+f)).length;t+=g}console.log((t/1048576).toFixed(2)+' MB gzipped JS')"
```

The budget is 2 MB. `chunkSizeWarningLimit` stays at 3000 and is not adjusted to suppress a warning.

## References

- Vite migration guide: https://vite.dev/guide/migration.html
- Rolldown manual code splitting: https://rolldown.rs/in-depth/manual-code-splitting
- Installed type definitions: `node_modules/rolldown/dist/shared/define-config-BoIay7tU.d.mts` (`codeSplitting.groups` fields, around lines 1068-1162)
- Upstream report on function-form `manualChunks`: https://github.com/vitejs/vite/issues/23153
