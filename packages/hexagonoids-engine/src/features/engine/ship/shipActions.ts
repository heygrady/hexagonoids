import type { RNG } from '@neat-evolution/utils'
import { spawnBullet } from '../bullet/bulletActions.js'
import {
  BURST_PAUSE_EMPTY,
  BURST_PAUSE_Q1,
  BURST_PAUSE_Q2,
  BURST_PAUSE_Q3,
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
    player.burstShots = 0
    player.fireWait = FIRE_COOLDOWN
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
 * Number of rapid `FIRE_COOLDOWN` shots allowed per burst before a pause.
 * `0` means unlimited spray (> 75% burst reserve).
 */
export function burstShotLimit(burst: number): number {
  if (burst > 0.75) return 0
  if (burst > 0.5) return 3
  if (burst > 0.25) return 2
  return 1
}

/**
 * Pause duration (ms) after a burst completes at the given burst reserve (0..1).
 */
export function burstPauseMs(burst: number): number {
  if (burst > 0.75) return FIRE_COOLDOWN
  if (burst > 0.5) return BURST_PAUSE_Q3
  if (burst > 0.25) return BURST_PAUSE_Q2
  if (burst > 0) return BURST_PAUSE_Q1
  return BURST_PAUSE_EMPTY
}

/**
 * Fire a bullet from a ship (checks cooldown via game.now).
 * Within a burst, fire rate is always fixed at `FIRE_COOLDOWN`.
 * Returns the bullet if fired, null if on cooldown.
 */
export function fireBullet(
  game: GameState,
  ship: ShipState,
  rng: RNG
): BulletState | null {
  const player = game.players.get(ship.playerId)
  const gap = elapsed(game, ship.firedAt)
  const wait = player != null ? player.fireWait : FIRE_COOLDOWN
  if (gap < wait) {
    return null
  }
  const bullet = spawnBullet(game, ship, rng)
  ship.firedAt = game.now
  if (player != null) {
    if (gap >= BURST_PAUSE_Q3) {
      player.burstShots = 0
    }
    if (player.burst > 0) {
      const remaining = player.burst - BURST_SHOT_COST
      player.burst = remaining < 1e-9 ? 0 : remaining
    }
    const burst = player.burst
    if (burst > 0.75) {
      player.burstShots = 0
      player.fireWait = FIRE_COOLDOWN
    } else if (burst <= 0) {
      player.burstShots = 0
      player.fireWait = BURST_PAUSE_EMPTY
    } else {
      player.burstShots += 1
      const limit = burstShotLimit(burst)
      if (player.burstShots >= limit) {
        player.burstShots = 0
        player.fireWait = burstPauseMs(burst)
      } else {
        player.fireWait = FIRE_COOLDOWN
      }
    }
  }
  return bullet
}
