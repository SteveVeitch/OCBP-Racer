export function computeDropCount(intensity: number, quality: 'low' | 'medium' | 'high'): number {
  const maxDrops = quality === 'high' ? 3000 : quality === 'medium' ? 1000 : 0
  const clamped = Math.max(0, Math.min(1, intensity))
  return Math.floor(clamped * maxDrops)
}
