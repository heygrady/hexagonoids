import type { RNG } from '@neat-evolution/utils'

import { GLOBE_ROCKS, MAX_SPEED } from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import { unitPointToQuaternion } from '../physics/latLng.js'
import { headingToAngularVelocity } from '../physics/quaternionPhysics.js'
import { addOpponents } from '../player/addOpponents.js'
import { restartGame } from '../player/playerActions.js'
import { fillGlobe } from '../rock/globeRocks.js'
import { spawnShip } from '../ship/shipActions.js'
import type { GameState, PlayerState } from '../types.js'
import { findRoom } from './findRoom.js'

/** Bring a pilot's ship in, somewhere on the globe where there is room. It already flies, in any direction. */
export function bringInPilot(
  game: GameState,
  player: PlayerState,
  rng: RNG,
  isRockOnScreen?: EngineHooks['isRockOnScreen']
): void {
  const point = findRoom(game, rng, isRockOnScreen, true)
  const ship = spawnShip(game, player.id, point, rng)
  ship.yaw = rng.gen() * Math.PI * 2
  ship.orientation = unitPointToQuaternion(point.x, point.y, point.z)
  ship.angularVelocity = headingToAngularVelocity(
    ship.orientation,
    ship.yaw,
    MAX_SPEED / 2
  )
  player.shipId = ship.id
  player.alive = true
  player.regeneratedAt = game.now
}

/**
 * Start a world in which pilots live all over the globe, and one overseer flies through. No pilot sees the overseer, and
 * nothing hits that ship. Its shots hit rocks and ships. This game has no end.
 *
 * The pilots are opponents, as in the arena, and somebody else presses their keys. They come in one after another.
 * `rocks` is how much rock there is on the globe, counted in large ones.
 */
export function startOverseer(
  game: GameState,
  playerId: string,
  pilots: number,
  rng: RNG,
  rocks = GLOBE_ROCKS
): void {
  restartGame(game, playerId, rng)
  game.mode = 'overseer'
  game.globeRocks = rocks
  if (game.rockSupply) fillGlobe(game, rng)
  addOpponents(game, pilots)
}
