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
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/](?!examples)/, priority: 2 },
            { name: 'loaders', test: /node_modules[\\/]three[\\/]examples[\\/]jsm[\\/]loaders[\\/]/, priority: 1 },
            { name: 'postprocessing', test: /node_modules[\\/]three[\\/]examples[\\/]jsm[\\/](?:postprocessing|shaders)[\\/]/, priority: 1 }
          ]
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
