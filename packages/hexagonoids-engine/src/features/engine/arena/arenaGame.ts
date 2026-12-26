import type { RNG } from '@neat-evolution/utils'

import {
  ARENA_ENTRY_PERIOD,
  ARENA_GUN_RANGE,
  ARENA_RANGE,
  ARENA_RETURN_PERIOD,
  MAX_SPEED,
} from '../constants.js'
import { defaultPlayerState } from '../defaults.js'
import type { EngineHooks } from '../hooks.js'
import { dot, type SpatialPoint } from '../maths/points.js'
import { unitPointToQuaternion } from '../physics/latLng.js'
import { headingToAngularVelocity } from '../physics/quaternionPhysics.js'
import { isOpponent } from '../player/isOpponent.js'
import { restartGame } from '../player/playerActions.js'
import { headingTowardPoint } from '../rock/rockActions.js'
import { findEntry, isLost } from '../rock/rockSupply.js'
import { spawnShip } from '../ship/shipActions.js'
import type { GameState, PlayerState, ShipState } from '../types.js'

type IsRockOnScreen = EngineHooks['isRockOnScreen']

const RANGE_DOT = Math.cos(ARENA_RANGE)
const GUN_RANGE_DOT = Math.cos(ARENA_GUN_RANGE)

/** The ships of the people in the game: of all players who are not opponents. */
function findPeople(game: GameState): ShipState[] {
  const ships: ShipState[] = []
  for (const player of game.players.values()) {
    if (isOpponent(player) || player.shipId == null) continue
    const ship = game.ships.get(player.shipId)
    if (ship !== undefined) ships.push(ship)
  }
  return ships
}

/** The way in for an opponent: from the edge of a person's range, off screen, clear of others, and to that person. */
function findWayIn(
  game: GameState,
  person: ShipState,
  rng: RNG,
  isRockOnScreen?: IsRockOnScreen
) {
  const others: SpatialPoint[] = [
    ...game.ships.values(),
    ...game.rocks.values(),
  ]
  const { x, y, z } = findEntry(others, person, rng, isRockOnScreen)
  const orientation = unitPointToQuaternion(x, y, z)
  const yaw = headingTowardPoint({ x, y, z }, person)
  const angularVelocity = headingToAngularVelocity(
    orientation,
    yaw,
    MAX_SPEED / 2
  )
  return { x, y, z, orientation, yaw, angularVelocity }
}

/**
 * Bring an opponent's ship in. It comes the way rocks do: from the edge of a person's range, off screen, and
 * away from other ships and rocks. It is already on its way, so the fight comes to the person. If there are several
 * people, it picks one at random.
 *
 * Like a person's new ship it is safe for a moment. Large rocks wait just off screen, where it comes in.
 *
 * Nothing happens while no person has a ship. The opponent then comes in later.
 */
export function bringInOpponent(
  game: GameState,
  player: PlayerState,
  rng: RNG,
  isRockOnScreen?: IsRockOnScreen
): void {
  const people = findPeople(game)
  const person = people[Math.floor(rng.gen() * people.length)]
  if (person === undefined) return
  const way = findWayIn(game, person, rng, isRockOnScreen)
  const ship = spawnShip(game, player.id, way, rng)
  Object.assign(ship, way)
  player.shipId = ship.id
  player.alive = true
  player.regeneratedAt = game.now
}

/**
 * Bring back the opponents that have wandered off, so that a person meets them often. They come in again, like new
 * ones, while nobody sees them.
 */
export function returnLostOpponents(
  game: GameState,
  rng: RNG,
  isRockOnScreen?: IsRockOnScreen
): void {
  if (game.mode !== 'arena') return
  const people = findPeople(game)
  for (const player of game.players.values()) {
    if (!isOpponent(player) || player.shipId == null) continue
    const ship = game.ships.get(player.shipId)
    if (ship === undefined) continue
    let nearest: ShipState | undefined
    let closeness = Number.NEGATIVE_INFINITY
    for (const person of people) {
      const each = dot(ship, person)
      if (each <= closeness) continue
      nearest = person
      closeness = each
    }
    if (nearest === undefined || closeness >= RANGE_DOT) continue
    if (!isLost(ship, nearest, closeness)) continue
    if (isRockOnScreen?.(ship) === true) continue
    Object.assign(ship, findWayIn(game, nearest, rng, isRockOnScreen))
    player.regeneratedAt = game.now
  }
}

/**
 * Whether a player's gun works. An opponent's only works near a person, so nobody is hit by a ship that is not on
 * the screen.
 */
export function canShoot(
  game: GameState,
  player: PlayerState,
  ship: ShipState
): boolean {
  if (!isOpponent(player)) return true
  return findPeople(game).some((person) => dot(ship, person) >= GUN_RANGE_DOT)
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
