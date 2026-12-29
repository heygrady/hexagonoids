import type { RNG } from '@neat-evolution/utils'
import { spawnBullet } from '../bullet/bulletActions.js'
import {
  BOT_BURST_PAUSE_EMPTY,
  BOT_BURST_PAUSE_Q1,
  BOT_BURST_PAUSE_Q2,
  BOT_BURST_PAUSE_Q3,
  BOT_BURST_PAUSE_Q4,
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
 * `0` means unlimited spray (human > 60%). Bots are capped at 5 shots and never spray freely.
 */
export function burstShotLimit(burst: number, opponent = false): number {
  if (opponent) {
    if (burst > 0.7) return 5
    if (burst > 0.45) return 3
    if (burst > 0.2) return 2
    return 1
  }
  if (burst > 0.6) return 0
  if (burst > 0.4) return 3
  if (burst > 0.2) return 2
  return 1
}

/**
 * Pause duration (ms) after a burst completes at the given burst reserve (0..1).
 */
export function burstPauseMs(burst: number, opponent = false): number {
  if (opponent) {
    if (burst > 0.7) return BOT_BURST_PAUSE_Q4
    if (burst > 0.45) return BOT_BURST_PAUSE_Q3
    if (burst > 0.2) return BOT_BURST_PAUSE_Q2
    if (burst > 0) return BOT_BURST_PAUSE_Q1
    return BOT_BURST_PAUSE_EMPTY
  }
  if (burst > 0.6) return FIRE_COOLDOWN
  if (burst > 0.4) return BURST_PAUSE_Q3
  if (burst > 0.2) return BURST_PAUSE_Q2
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
  const isMetered = player != null && (player.opponent || game.meteredFire)
  const gap = elapsed(game, ship.firedAt)
  const wait = isMetered ? player.fireWait : FIRE_COOLDOWN
  if (gap < wait) {
    return null
  }
  const bullet = spawnBullet(game, ship, rng)
  ship.firedAt = game.now
  if (isMetered) {
    const opp = player.opponent
    const resetGap = opp ? BOT_BURST_PAUSE_Q4 : BURST_PAUSE_Q3
    const emptyPause = opp ? BOT_BURST_PAUSE_EMPTY : BURST_PAUSE_EMPTY
    if (gap >= resetGap) {
      player.burstShots = 0
    }
    if (player.burst > 0) {
      const remaining = player.burst - BURST_SHOT_COST
      player.burst = remaining < 1e-9 ? 0 : remaining
    }
    const burst = player.burst
    if (!opp && burst > 0.6) {
      player.burstShots = 0
      player.fireWait = FIRE_COOLDOWN
    } else if (burst <= 0) {
      player.burstShots = 0
      player.fireWait = emptyPause
    } else {
      player.burstShots += 1
      const limit = burstShotLimit(burst, opp)
      if (player.burstShots >= limit) {
        player.burstShots = 0
        player.fireWait = burstPauseMs(burst, opp)
      } else {
        player.fireWait = FIRE_COOLDOWN
      }
    }
  }
  return bullet
}
