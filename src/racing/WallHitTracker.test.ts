import { describe, it, expect } from 'vitest'
import { WallHitTracker, resolveColliderHandles, ColliderHost } from './WallHitTracker'

function makeBody(colliderHandles: number[]): ColliderHost & { handle: number } {
  return {
    handle: colliderHandles[0] + 1000,
    collider: (index: number) => ({ handle: colliderHandles[index] }),
    numColliders: () => colliderHandles.length
  }
}

describe('resolveColliderHandles wiring (12-7 review)', () => {
  it('resolves the player handle from the FIRST COLLIDER, not the RigidBody handle', () => {
    const player = makeBody([101])
    expect(player.handle).not.toBe(101)
    const { playerColliderHandle } = resolveColliderHandles(player, [])
    expect(playerColliderHandle).toBe(101)
  })

  it('collects barrier handles from all colliders of all barrier bodies', () => {
    const player = makeBody([101])
    const barriers = [makeBody([201, 202]), makeBody([301, 302, 303])]
    const { barrierColliderHandles } = resolveColliderHandles(player, barriers)
    expect([...barrierColliderHandles].sort((a, b) => a - b)).toEqual([201, 202, 301, 302, 303])
  })

  it('feeds resolved handles straight into WallHitTracker (full wiring)', () => {
    const player = makeBody([101])
    const barriers = [makeBody([201])]
    const { playerColliderHandle, barrierColliderHandles } = resolveColliderHandles(player, barriers)
    const tracker = new WallHitTracker()
    const result = tracker.registerCollision(201, 101, true, playerColliderHandle, barrierColliderHandles)
    expect(result).toBe(true)
    expect(tracker.wallHits).toBe(1)
  })

  it('passing the RigidBody handle instead of the collider handle registers NOTHING', () => {
    const player = makeBody([101])
    const barriers = [makeBody([201])]
    const { playerColliderHandle, barrierColliderHandles } = resolveColliderHandles(player, barriers)
    const tracker = new WallHitTracker()
    const wrongHandle = player.handle
    const result = tracker.registerCollision(wrongHandle, 201, true, playerColliderHandle, barrierColliderHandles)
    expect(result).toBe(false)
    expect(tracker.wallHits).toBe(0)
  })
})

describe('WallHitTracker (12-7)', () => {
  describe('player barrier collision detection', () => {
    it('registers a hit when the player collider is handle1 and the other collider is a barrier', () => {
      const tracker = new WallHitTracker()
      const playerCollider = 101
      const barrierColliders = new Set([201, 202])
      const result = tracker.registerCollision(101, 201, true, playerCollider, barrierColliders)
      expect(result).toBe(true)
      expect(tracker.wallHits).toBe(1)
    })

    it('registers a hit when the player collider is handle2 (handle order swapped)', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerCollision(201, 101, true, 101, new Set([201]))
      expect(result).toBe(true)
      expect(tracker.wallHits).toBe(1)
    })

    it('does NOT register when the event is a contact-stop (started=false)', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerCollision(101, 201, false, 101, new Set([201]))
      expect(result).toBe(false)
      expect(tracker.wallHits).toBe(0)
    })

    it('does NOT register when the player collider is not involved (car vs car)', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerCollision(301, 401, true, 101, new Set([201]))
      expect(result).toBe(false)
      expect(tracker.wallHits).toBe(0)
    })

    it('does NOT register when the other body is not a barrier (car vs ground)', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerCollision(101, 501, true, 101, new Set([201]))
      expect(result).toBe(false)
      expect(tracker.wallHits).toBe(0)
    })
  })

  describe('cooldown', () => {
    it('blocks a second hit while cooldown is active', () => {
      const tracker = new WallHitTracker(0.5)
      tracker.registerCollision(101, 201, true, 101, new Set([201]))
      const second = tracker.registerCollision(101, 201, true, 101, new Set([201]))
      expect(second).toBe(false)
      expect(tracker.wallHits).toBe(1)
    })

    it('allows a hit again after the cooldown decays below zero', () => {
      const tracker = new WallHitTracker(0.5)
      tracker.registerCollision(101, 201, true, 101, new Set([201]))
      tracker.update(0.6)
      const second = tracker.registerCollision(101, 201, true, 101, new Set([201]))
      expect(second).toBe(true)
      expect(tracker.wallHits).toBe(2)
    })

    it('cooldown never goes below zero', () => {
      const tracker = new WallHitTracker(0.5)
      tracker.registerCollision(101, 201, true, 101, new Set([201]))
      tracker.update(5)
      tracker.update(5)
      expect(tracker.wallHits).toBe(1)
    })
  })

  describe('speed-delta fallback', () => {
    it('does NOT count a hard-braking slowdown as a wall hit without a collision signal', () => {
      const tracker = new WallHitTracker()
      const result = tracker.registerSpeedDrop(60, 5)
      expect(result).toBe(false)
      expect(tracker.wallHits).toBe(0)
    })
  })
})
