/// <reference types="vitest" />
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 3000,
    open: true
  },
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
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/test-harness.ts', 'src/main.ts', 'src/**/*.test.ts']
    }
  }
})
