import type { SpatialPoint } from '@heygrady/hexagonoids-engine'

/** How loud another ship is when it is next to the player. The player's own sounds are 1. */
const LOUDEST = 0.4

/**
 * From this far on, in radians, nothing of another ship is heard. The screen ends about 17 degrees above and
 * below the player, and 29 degrees away in the corners.
 */
const EARSHOT = (28 * Math.PI) / 180

/** How loud something is that another ship does, at a distance from the player's ship. */
export function loudnessAt(ear: SpatialPoint, place: SpatialPoint): number {
  const dot = ear.x * place.x + ear.y * place.y + ear.z * place.z
  const distance = Math.acos(Math.min(1, dot))
  return LOUDEST * Math.max(0, 1 - distance / EARSHOT)
}

/** Whether another ship's engine is heard. All of them share one quiet sound. */
export function isEngineNear(ear: SpatialPoint, place: SpatialPoint): boolean {
  return loudnessAt(ear, place) > LOUDEST / 2
}
