import type { ShipState } from '../types.js'

/** Unit vectors in world space that lie flat on the globe under a ship. */
export interface ShipAxes {
  forwardX: number
  forwardY: number
  forwardZ: number
  rightX: number
  rightY: number
  rightZ: number
}

/**
 * Which way is forward and which way is right for a ship. Anything that needs a
 * ship's direction gets it here.
 *
 * `ship.yaw` alone does not say where a ship points. It is measured in the ship's
 * own frame (`ship.orientation`), which turns against the map as the ship flies.
 */
export function getShipAxes(
  ship: Pick<ShipState, 'orientation' | 'yaw'>
): ShipAxes {
  const { x, y, z, w } = ship.orientation
  const x2 = x + x
  const y2 = y + y
  const z2 = z + z
  const xx = x * x2
  const xy = x * y2
  const xz = x * z2
  const yy = y * y2
  const yz = y * z2
  const zz = z * z2
  const wx = w * x2
  const wy = w * y2
  const wz = w * z2

  // Rotated local up (0,1,0).
  const upX = xy - wz
  const upY = 1 - xx - zz
  const upZ = yz + wx

  // Rotated local forward (0,0,1), where the ship points when yaw is 0.
  const localX = xz + wy
  const localY = yz - wx
  const localZ = 1 - xx - yy

  // Turn it around up by the yaw.
  const sinYaw = Math.sin(ship.yaw)
  const cosYaw = Math.cos(ship.yaw)
  const crossX = upY * localZ - upZ * localY
  const crossY = upZ * localX - upX * localZ
  const crossZ = upX * localY - upY * localX
  const dot = upX * localX + upY * localY + upZ * localZ
  const oneMinusCos = 1 - cosYaw
  const forwardX = localX * cosYaw + crossX * sinYaw + upX * dot * oneMinusCos
  const forwardY = localY * cosYaw + crossY * sinYaw + upY * dot * oneMinusCos
  const forwardZ = localZ * cosYaw + crossZ * sinYaw + upZ * dot * oneMinusCos

  return {
    forwardX,
    forwardY,
    forwardZ,
    // up × forward
    rightX: upY * forwardZ - upZ * forwardY,
    rightY: upZ * forwardX - upX * forwardZ,
    rightZ: upX * forwardY - upY * forwardX,
  }
}
