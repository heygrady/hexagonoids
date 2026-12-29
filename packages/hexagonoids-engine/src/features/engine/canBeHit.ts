import { isUnseen } from './arena/isUnseen.js'
import { SHIP_REGENERATION_GRACE_PERIOD } from './constants.js'
import { elapsed } from './gameTime.js'
import type { GameState, ShipState } from './types.js'

const DEG_TO_RAD = Math.PI / 180

/**
 * Great-circle distance between two lat/lng points on a sphere.
 * Uses the Haversine formula for numerical stability.
 */
export function greatCircleDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
  radius: number
): number {
  const lat1Rad = lat1 * DEG_TO_RAD
  const lat2Rad = lat2 * DEG_TO_RAD
  const dLat = lat2Rad - lat1Rad
  const dLng = (lng2 - lng1) * DEG_TO_RAD

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return radius * c
}

/**
 * Whether a ship can be hit. One that has just come back is safe for a moment, and the overseer always is. Pilots do not
 * see such a ship either.
 */
export function canBeHit(state: GameState, ship: ShipState): boolean {
  if (!ship.alive) return false
  const player = state.players.get(ship.playerId)
  if (player !== undefined && isUnseen(state, player)) return false
  const returnedAt = player?.regeneratedAt
  return (
    returnedAt == null ||
    elapsed(state, returnedAt) >= SHIP_REGENERATION_GRACE_PERIOD
  )
}
