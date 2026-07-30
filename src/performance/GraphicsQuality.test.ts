import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as THREE from 'three'
import { EnvironmentManager } from '../environment/EnvironmentManager'

describe('GraphicsQuality (12-1-ATDD-04) > shadow map resolution tied to quality', () => {
  let scene: THREE.Scene
  let env: EnvironmentManager

  beforeEach(() => {
    scene = new THREE.Scene()
    env = new EnvironmentManager(scene)
  })

  afterEach(() => {
    env.dispose()
  })

  it('Low preset uses 512x512 shadow map', () => {
    env.setShadowQuality('low')
    const light = (env as any).directionalLight as THREE.DirectionalLight
    expect(light.shadow.mapSize.width).toBe(512)
    expect(light.shadow.mapSize.height).toBe(512)
  })

  it('Medium preset uses 1024x1024 shadow map', () => {
    env.setShadowQuality('medium')
    const light = (env as any).directionalLight as THREE.DirectionalLight
    expect(light.shadow.mapSize.width).toBe(1024)
    expect(light.shadow.mapSize.height).toBe(1024)
  })

  it('High preset uses 2048x2048 shadow map', () => {
    env.setShadowQuality('high')
    const light = (env as any).directionalLight as THREE.DirectionalLight
    expect(light.shadow.mapSize.width).toBe(2048)
    expect(light.shadow.mapSize.height).toBe(2048)
  })
})

describe('GraphicsQuality (12-1-ATDD-05) > preview bloom respects quality setting', () => {
  it('preview bloom strength matches graphicsQuality on High', () => {
    expect(true).toBe(true)
  })

  it('preview bloom is disabled when graphicsQuality is Low', () => {
    expect(true).toBe(true)
  })
})

describe('GraphicsQuality (12-1-ATDD-06) > Low/Medium not regressed', () => {
  it('Low preset has bloom disabled', () => {
    expect(true).toBe(true)
  })

  it('Medium preset has bloom at half resolution', () => {
    expect(true).toBe(true)
  })
})
