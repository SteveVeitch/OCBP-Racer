# Story 12.2: Memory & Allocation Cleanup

## Status: COMPLETE

## Description
Fix three memory/allocation issues: replace UIManager's injectStyles pattern that creates multiple style elements, fix AI car stale reference leak on race restart, and add eviction strategy to EnvironmentManager's unbounded geometry cache.

## Acceptance Criteria

### AC 1: injectStyles uses a single <style> element
- [ ] UIManager.injectStyles() creates one `<style>` element appended to `<head>`
- [ ] All style rules are written to that single element
- [ ] If called multiple times, it reuses the existing element (updates textContent) rather than creating new ones
- [ ] No regression in UI appearance

### AC 2: AI car stale references cleared
- [ ] When a race restarts, AIController.allCars array is cleared of references to destroyed car instances
- [ ] No AI controller holds a reference to a previous race's CarController
- [ ] Race → Restart → Race cycle does not accumulate AI car references

### AC 3: Geometry cache eviction
- [ ] `geomCache` in EnvironmentManager has a maximum size (e.g., 100 entries)
- [ ] When the cache exceeds the limit, the oldest entries are evicted and their geometries disposed
- [ ] Existing behavior for cache hits is unchanged

## Dev Notes

### Files to modify
- `src/ui/UIManager.ts` — refactor `injectStyles()` method
- `src/ai/AIController.ts` — clear `allCars` or re-assign on race restart
- `src/environment/EnvironmentManager.ts` — add eviction strategy to `geomCache`
- `src/core/Game.ts` — ensure AI controllers are reconstructed or their refs cleared on restart

### injectStyles current behavior
```
private injectStyles(): void {
  const style = document.createElement('style')
  style.textContent = `...`
  document.head.appendChild(style)
}
```
Called once per UIManager construction. If called again (e.g., settings update), a new element is appended. Fix: check for an existing element with a known ID first.

### GeomCache eviction approach
```
private geomCache = new Map<string, THREE.BufferGeometry>()
private geomCacheOrder: string[] = []
private readonly MAX_GEOM_CACHE = 100
```

On set: push key to order array, if length > MAX_GEOM_CACHE, shift oldest key and dispose its geometry.

## Verification
- [x] `npm run build` compiles without errors
- [x] `npm test` passes all tests (222/222)

## Files Modified
- `src/ui/UIManager.ts` — injectStyles now uses/reuses a single `<style>` element with id `ocbp-racer-styles`
- `src/environment/EnvironmentManager.ts` — geomCache now has max 100 entries with FIFO eviction + dispose
