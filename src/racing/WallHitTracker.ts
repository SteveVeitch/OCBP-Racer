export interface ColliderHost {
  collider(index: number): { handle: number }
  numColliders?(): number
}

export interface ResolvedColliderHandles {
  playerColliderHandle: number
  barrierColliderHandles: Set<number>
}

export function resolveColliderHandles(
  playerBody: ColliderHost,
  barrierBodies: ReadonlyArray<ColliderHost>
): ResolvedColliderHandles {
  const playerColliderHandle = playerBody.collider(0).handle
  const barrierColliderHandles = new Set<number>()
  for (const body of barrierBodies) {
    const count = body.numColliders ? body.numColliders() : 1
    for (let i = 0; i < count; i++) {
      barrierColliderHandles.add(body.collider(i).handle)
    }
  }
  return { playerColliderHandle, barrierColliderHandles }
}

export class WallHitTracker {
  wallHits = 0

  private cooldown = 0
  private readonly cooldownDuration: number

  constructor(cooldownDuration = 0.5) {
    this.cooldownDuration = cooldownDuration
  }

  registerCollision(
    handle1: number,
    handle2: number,
    started: boolean,
    playerColliderHandle: number,
    barrierColliderHandles: ReadonlySet<number>
  ): boolean {
    if (!started) return false
    const other = this.otherCollider(handle1, handle2, playerColliderHandle)
    if (other < 0) return false
    if (this.cooldown > 0) return false
    if (!barrierColliderHandles.has(other)) return false
    this.wallHits++
    this.cooldown = this.cooldownDuration
    return true
  }

  registerSpeedDrop(_prevSpeed: number, _currentSpeed: number): boolean {
    return false
  }

  update(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt)
  }

  reset(): void {
    this.wallHits = 0
    this.cooldown = 0
  }

  private otherCollider(handle1: number, handle2: number, playerColliderHandle: number): number {
    if (handle1 === playerColliderHandle) return handle2
    if (handle2 === playerColliderHandle) return handle1
    return -1
  }
}
