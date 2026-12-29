import type { RNG } from '@neat-evolution/utils'
import { spawnBullet } from '../bullet/bulletActions.js'
import {
  BURST_COOLDOWN_EMPTY,
  BURST_COOLDOWN_FULL,
  BURST_COOLDOWN_Q1,
  BURST_COOLDOWN_Q2,
  BURST_COOLDOWN_Q3,
  BURST_SHOT_COST,
  FIRE_COOLDOWN,
} from '../constants.js'
import { defaultShipState } from '../defaults.js'
import { elapsed } from '../gameTime.js'
import { generateId } from '../generateId.js'
import type { SpatialPoint } from '../maths/points.js'
import { Vector3 } from '../maths/vectors.js'
import { unitPointToQuaternion } from '../physics/latLng.js'
import type { BulletState, GameState, ShipState } from '../types.js'

/**
 * Spawn a new ship for a player at a unit-sphere point.
 */
export function spawnShip(
  game: GameState,
  playerId: string,
  point: SpatialPoint,
  _rng: RNG
): ShipState {
  const id = generateId('ship')
  const orientation = unitPointToQuaternion(point.x, point.y, point.z)
  const ship: ShipState = {
    ...defaultShipState,
    id,
    playerId,
    orientation,
    x: point.x,
    y: point.y,
    z: point.z,
    angularVelocity: Vector3.Zero(),
  }
  game.ships.set(id, ship)
  const player = game.players.get(playerId)
  if (player != null) {
    player.burst = 1
  }
  return ship
}

/**
 * Remove a ship from the game.
 */
export function destroyShip(game: GameState, shipId: string): void {
  game.ships.delete(shipId)
}

/**
 * Tiered fire cooldown (ms) for a player's remaining burst reserve (0..1).
 */
export function burstCooldownMs(burst: number): number {
  if (burst <= 0) return BURST_COOLDOWN_EMPTY
  if (burst <= 0.25) return BURST_COOLDOWN_Q1
  if (burst <= 0.5) return BURST_COOLDOWN_Q2
  if (burst <= 0.75) return BURST_COOLDOWN_Q3
  return BURST_COOLDOWN_FULL
}

/**
 * Fire a bullet from a ship (checks cooldown via game.now).
 * Returns the bullet if fired, null if on cooldown.
 */
export function fireBullet(
  game: GameState,
  ship: ShipState,
  rng: RNG
): BulletState | null {
  const player = game.players.get(ship.playerId)
  const cooldown =
    player != null ? burstCooldownMs(player.burst) : FIRE_COOLDOWN
  if (elapsed(game, ship.firedAt) < cooldown) {
    return null
  }
  const bullet = spawnBullet(game, ship, rng)
  ship.firedAt = game.now
  if (player != null && player.burst > 0) {
    const remaining = player.burst - BURST_SHOT_COST
    player.burst = remaining < 1e-9 ? 0 : remaining
  }
  return bullet
}
