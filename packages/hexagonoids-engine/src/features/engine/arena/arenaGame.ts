import type { RNG } from '@neat-evolution/utils'

import {
  ALONE_ROCK_GROWTH,
  ARENA_COMPANY_RANGE,
  ARENA_GUN_RANGE,
  GLOBE_ROCKS,
  SMALL_WORLD_COMPANY_ANGLE,
  SMALL_WORLD_RADIUS,
} from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import { dot } from '../maths/points.js'
import { addOpponents } from '../player/addOpponents.js'
import { isOpponent } from '../player/isOpponent.js'
import { restartGame } from '../player/playerActions.js'
import { fillGlobe } from '../rock/globeRocks.js'
import { spawnShip } from '../ship/shipActions.js'
import type { GameState, PlayerState, ShipState } from '../types.js'
import { angleOn, closenessOn, perWorld } from '../world.js'
import { findPeople } from './findPeople.js'
import { findRoom } from './findRoom.js'

const gunRangeDot = perWorld((world) => closenessOn(world, ARENA_GUN_RANGE))

/**
 * Bring an opponent's ship in. It rests, with room around it, and it is safe for a moment, like a person's new ship.
 *
 * In the arena it comes in off screen, on the person's side of the globe. If there are several people, it picks one at
 * random. While no person has a ship, it comes in anywhere off screen.
 *
 * An overseer sees ships come in everywhere, also on the screen. They live for seconds, so there would always be too few
 * where none may come in.
 */
export function bringInOpponent(
  game: GameState,
  player: PlayerState,
  rng: RNG,
  isRockOnScreen?: EngineHooks['isRockOnScreen']
): void {
  const people = game.mode === 'arena' ? findPeople(game) : []
  const centre = people[Math.floor(rng.gen() * people.length)]
  const distance =
    game.world.radius < SMALL_WORLD_RADIUS
      ? Math.min(
          angleOn(game.world, ARENA_COMPANY_RANGE),
          SMALL_WORLD_COMPANY_ANGLE
        )
      : angleOn(game.world, ARENA_COMPANY_RANGE)
  const point = findRoom(game, rng, {
    clearOfRocks: true,
    near: centre && { centre, distance },
    isRockOnScreen: game.mode === 'overseer' ? undefined : isRockOnScreen,
  })
  const ship = spawnShip(game, player.id, point, rng)
  ship.yaw = rng.gen() * Math.PI * 2
  player.shipId = ship.id
  player.alive = true
  player.regeneratedAt = game.now
}

/**
 * Whether a shot of this ship comes from an opponent that no person sees. Such a shot does people no harm, so nobody is
 * hit by a ship that is not on the screen.
 */
export function isAfar(
  game: GameState,
  player: PlayerState,
  ship: ShipState
): boolean {
  if (!isOpponent(player)) return false
  const range = gunRangeDot(game.world)
  return findPeople(game).every((person) => dot(ship, person) < range)
}

/** A world with rocks all over the globe. */
function startWorld(
  game: GameState,
  mode: 'arena' | 'overseer',
  playerId: string,
  opponents: number,
  rng: RNG,
  rocks: number
): void {
  restartGame(game, playerId, rng)
  game.mode = mode
  game.globeRocks = rocks
  const isAlone = mode === 'arena' && opponents === 0
  game.rockGrowth = isAlone ? rocks * ALONE_ROCK_GROWTH : 0
  if (game.rockSupply) fillGlobe(game, rng)
  addOpponents(game, opponents)
}

/**
 * Start a game on the whole globe. The opponents come in one after another, soon after the start, and they always come back.
 * Somebody else presses their keys: see `createOpponentPilots`. `rocks` is how much rock there would be on Home, counted in
 * large ones.
 *
 * Without opponents a person is alone with the rocks. Nobody else thins them out, so there are more and more of them.
 */
export function startArena(
  game: GameState,
  playerId: string,
  opponents: number,
  rng: RNG,
  rocks = GLOBE_ROCKS
): void {
  startWorld(game, 'arena', playerId, opponents, rng, rocks)
}

/**
 * Start the arena's world with an overseer in place of a person. No pilot sees the overseer, and nothing hits that ship. Its
 * shots hit rocks and ships. This game has no end.
 */
export function startOverseer(
  game: GameState,
  playerId: string,
  opponents: number,
  rng: RNG,
  rocks = GLOBE_ROCKS
): void {
  startWorld(game, 'overseer', playerId, opponents, rng, rocks)
}
