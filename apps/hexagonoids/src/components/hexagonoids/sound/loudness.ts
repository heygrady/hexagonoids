import type { SpatialPoint } from '@heygrady/hexagonoids-engine'

/** How loud another ship is when it is next to the player. The player's own sounds are 1. */
const LOUDEST = 0.4

/**
 * From this far on, in radians, nothing of another ship is heard. The screen ends about 17 degrees above and
 * below the player, and 29 degrees away in the corners.
 */
const EARSHOT = (28 * Math.PI) / 180

/** Maximum stereo pan deflection so off-center arena cues stay natural on headphones. */
const MAX_PAN = 0.7

/** Distance lowpass cutoff bounds (Hz) from close to edge of earshot. */
const CLOSE_CUTOFF_HZ = 12_000
const FAR_CUTOFF_HZ = 1_800

export interface SpatialAudio {
  /** Scalar loudness in `[0, LOUDEST]`. */
  readonly gain: number
  /** Stereo pan in `[-0.7, +0.7]` (`-` left, `+` right). */
  readonly pan: number
  /** Distance-attenuated lowpass cutoff frequency in Hz. */
  readonly cutoffHz: number
}

/** How loud something is that another ship does, at a distance from the player's ship. */
export function loudnessAt(ear: SpatialPoint, place: SpatialPoint): number {
  const dot = Math.max(
    -1,
    Math.min(1, ear.x * place.x + ear.y * place.y + ear.z * place.z)
  )
  const distance = Math.acos(dot)
  return LOUDEST * Math.max(0, 1 - distance / EARSHOT)
}

/**
 * Spherical spatialization for an off-center sound relative to `ear` and the
 * camera's `rightAxis` unit vector. Returns gain, stereo pan (`-0.7..+0.7`),
 * and distance lowpass cutoff.
 */
export function spatialAt(
  ear: SpatialPoint,
  rightAxis: SpatialPoint,
  place: SpatialPoint
): SpatialAudio {
  const dot = Math.max(
    -1,
    Math.min(1, ear.x * place.x + ear.y * place.y + ear.z * place.z)
  )
  const distance = Math.acos(dot)
  const proximity = Math.max(0, 1 - distance / EARSHOT)
  const gain = LOUDEST * proximity

  // Project place onto the tangent plane at `ear` to get left/right bearing.
  const tx = place.x - ear.x * dot
  const ty = place.y - ear.y * dot
  const tz = place.z - ear.z * dot
  const tangentLen = Math.hypot(tx, ty, tz)
  let pan = 0
  if (tangentLen > 1e-6) {
    const lateral =
      (tx * rightAxis.x + ty * rightAxis.y + tz * rightAxis.z) / tangentLen
    const spread = Math.min(1, distance / (EARSHOT * 0.6))
    pan = Math.max(-MAX_PAN, Math.min(MAX_PAN, lateral * spread * MAX_PAN))
  }

  const cutoffHz = Math.round(
    FAR_CUTOFF_HZ + (CLOSE_CUTOFF_HZ - FAR_CUTOFF_HZ) * proximity
  )

  return { gain, pan, cutoffHz }
}

/** Whether another ship's engine is heard. All of them share one quiet sound. */
export function isEngineNear(ear: SpatialPoint, place: SpatialPoint): boolean {
  return loudnessAt(ear, place) > LOUDEST / 2
}
