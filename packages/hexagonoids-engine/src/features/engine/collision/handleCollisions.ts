import type { RNG } from '@neat-evolution/utils'

import { destroyBullet } from '../bullet/bulletActions.js'
import {
  ARENA_KILL_VALUE,
  BURST_SHIP_KILL_GAIN,
  BURST_SMALL_ROCK_GAIN,
  FIRE_COOLDOWN,
  ROCK_SMALL_SIZE,
} from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import { killPlayer, scorePlayer } from '../player/playerActions.js'
import { splitRock } from '../rock/rockActions.js'
import type { BulletState, GameState, ShipState } from '../types.js'

import type { CollisionPair } from './detectCollisions.js'

/**
 * Give points to the player who fired a bullet, also when the ship that fired it is gone. Between two rounds nobody gets
 * any.
 */
function scoreForBullet(
  state: GameState,
  bullet: BulletState,
  points: number,
  hooks?: EngineHooks
): void {
  if (state.endedAt !== null) return
  const player = state.players.get(bullet.playerId)
  if (player == null) return
  scorePlayer(state, player.id, points)
  hooks?.onScoreChanged?.(player.id, player.score, points)
}

/** Destroy a ship. The last one of a person ends the round. */
function crash(state: GameState, ship: ShipState, hooks?: EngineHooks): void {
  const wasOver = state.endedAt != null
  killPlayer(state, ship.playerId)
  hooks?.onPlayerDied?.(ship.playerId)
  if (state.endedAt != null && !wasOver) hooks?.onGameOver?.(ship.playerId)
}

/**
 * Dispatch collision pairs to the appropriate handlers.
 * Mutates game state in response to collisions.
 */
export function handleCollisions(
  state: GameState,
  collisions: CollisionPair[],
  rng: RNG,
  hooks?: EngineHooks
): void {
  if (collisions.length === 0) return

  // Track already-processed entities to avoid double processing
  const processedBullets = new Set<string>()
  const processedRocks = new Set<string>()
  const processedShips = new Set<string>()

  /** The outlines on screen have the last word, if somebody draws them. */
  const isRejected = ({ a, b, type }: CollisionPair): boolean =>
    hooks?.verifyCollision?.(a, b, type) === false

  for (const pair of collisions) {
    switch (pair.type) {
      case 'bullet-rock': {
        const bulletId = pair.a.id
        const rockId = pair.b.id

        // Skip already-processed entities
        if (processedBullets.has(bulletId) || processedRocks.has(rockId)) break
        processedBullets.add(bulletId)
        processedRocks.add(rockId)

        const bullet = state.bullets.get(bulletId)
        const rock = state.rocks.get(rockId)
        if (bullet == null || rock == null) break

        scoreForBullet(state, bullet, rock.value, hooks)
        if (rock.size === ROCK_SMALL_SIZE && state.endedAt === null) {
          const player = state.players.get(bullet.playerId)
          if (player != null && player.burstFuel !== 'ships') {
            player.burst = Math.min(1, player.burst + BURST_SMALL_ROCK_GAIN)
            if (!player.opponent) {
              player.burstShots = 0
              player.fireWait = FIRE_COOLDOWN
            }
          }
        }
        hooks?.onCollision?.(pair.a, pair.b, pair.type)

        // Destroy bullet and split rock
        destroyBullet(state, bulletId)
        splitRock(state, rock, rng)
        break
      }
      case 'ship-rock': {
        const shipId = pair.a.id

        // Skip already-processed entities
        if (processedShips.has(shipId) || processedRocks.has(pair.b.id)) break
        if (isRejected(pair)) break
        processedShips.add(shipId)

        const ship = state.ships.get(shipId)
        if (ship == null) break

        hooks?.onCollision?.(pair.a, pair.b, pair.type)
        crash(state, ship, hooks)
        break
      }
      case 'bullet-ship': {
        const bulletId = pair.a.id
        const shipId = pair.b.id
        if (processedBullets.has(bulletId) || processedShips.has(shipId)) break
        const bullet = state.bullets.get(bulletId)
        const ship = state.ships.get(shipId)
        if (bullet == null || ship == null || isRejected(pair)) break
        processedBullets.add(bulletId)
        processedShips.add(shipId)

        scoreForBullet(state, bullet, ARENA_KILL_VALUE, hooks)
        if (state.endedAt === null) {
          const shooter = state.players.get(bullet.playerId)
          if (shooter != null && shooter.burstFuel !== 'rocks') {
            shooter.burst = Math.min(1, shooter.burst + BURST_SHIP_KILL_GAIN)
            if (!shooter.opponent) {
              shooter.burstShots = 0
              shooter.fireWait = FIRE_COOLDOWN
            }
          }
        }
        hooks?.onCollision?.(pair.a, pair.b, pair.type)
        destroyBullet(state, bulletId)
        crash(state, ship, hooks)
        break
      }
      case 'ship-ship': {
        if (processedShips.has(pair.a.id) || processedShips.has(pair.b.id)) {
          break
        }
        const ship = state.ships.get(pair.a.id)
        const other = state.ships.get(pair.b.id)
        if (ship == null || other == null || isRejected(pair)) break
        processedShips.add(ship.id)
        processedShips.add(other.id)

        // Both are lost, and nobody scores.
        hooks?.onCollision?.(pair.a, pair.b, pair.type)
        crash(state, ship, hooks)
        crash(state, other, hooks)
        break
      }
    }
  }
}
