import type { RNG } from '@neat-evolution/utils'

import type { SpatialPoint } from '../../spatial-index/index.js'
import {
  ARENA_ENTRY_PERIOD,
  ARENA_RETURN_PERIOD,
  MAX_SPEED,
} from '../constants.js'
import { defaultPlayerState } from '../defaults.js'
import type { EngineHooks } from '../hooks.js'
import { headingToAngularVelocity } from '../physics/quaternionPhysics.js'
import { isOpponent } from '../player/isOpponent.js'
import { restartGame } from '../player/playerActions.js'
import { headingTowardPoint } from '../rock/rockActions.js'
import { findEntry } from '../rock/rockSupply.js'
import { spawnShip } from '../ship/shipActions.js'
import type { GameState, PlayerState, ShipState } from '../types.js'

type IsRockOnScreen = EngineHooks['isRockOnScreen']

/** The ship to come in around: that of a person, picked at random if there are several. */
function pickCentre(game: GameState, rng: RNG): ShipState | undefined {
  const ships: ShipState[] = []
  for (const player of game.players.values()) {
    if (isOpponent(player) || player.shipId == null) continue
    const ship = game.ships.get(player.shipId)
    if (ship !== undefined) ships.push(ship)
  }
  return ships[Math.floor(rng.gen() * ships.length)]
}

/**
 * Bring an opponent's ship in. It comes the way rocks do: from the edge of a person's range, off screen, and
 * away from other ships and rocks. It is already on its way, so the fight comes to the person.
 *
 * Nothing happens while no person has a ship. The opponent then comes in later.
 */
export function bringInOpponent(
  game: GameState,
  player: PlayerState,
  rng: RNG,
  isRockOnScreen?: IsRockOnScreen
): void {
  const centre = pickCentre(game, rng)
  if (centre === undefined) return
  const others: SpatialPoint[] = [
    ...game.ships.values(),
    ...game.rocks.values(),
  ]
  const point = findEntry(others, centre, rng, isRockOnScreen)
  const ship = spawnShip(game, player.id, point, rng)
  ship.yaw = headingTowardPoint(point, centre)
  ship.angularVelocity = headingToAngularVelocity(
    ship.orientation,
    ship.yaw,
    MAX_SPEED / 2
  )
  player.shipId = ship.id
  player.alive = true
}

/**
 * Start a game against opponents. They are players too, and somebody else presses their keys.
 *
 * They come one after another, and the last after `ARENA_ENTRY_PERIOD`.
 */
export function startArena(
  game: GameState,
  playerId: string,
  opponents: number,
  rng: RNG
): void {
  restartGame(game, playerId, rng)
  game.mode = 'arena'
  for (let i = 0; i < opponents; i++) {
    const id = `opponent-${i + 1}`
    const wait = ((i + 1) / opponents) * ARENA_ENTRY_PERIOD
    game.players.set(id, {
      ...defaultPlayerState,
      id,
      alive: false,
      lives: Number.POSITIVE_INFINITY,
      startedAt: game.now,
      // As if it had crashed before the game, so that it comes in the way it comes back.
      diedAt: game.now + wait - ARENA_RETURN_PERIOD,
    })
  }
}
