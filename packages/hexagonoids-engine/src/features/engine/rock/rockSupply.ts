import type { RNG } from '@neat-evolution/utils'
import { dot, type SpatialPoint } from '../maths/points.js'

import { findPeople } from '../arena/findPeople.js'
import {
  ARENA_LEFTOVER,
  ARENA_WAVE_GROWTH,
  ROCK_AIM_SPREAD,
  ROCK_LARGE_SIZE,
  ROCK_RANGE,
  ROCK_SMALL_SIZE,
  WAVE_FIRST_ROCKS,
  WAVE_LEFTOVER_ROCKS,
  WAVE_MOST_ROCKS,
} from '../constants.js'
import type { EngineHooks } from '../hooks.js'
import { unitPointToQuaternion } from '../physics/latLng.js'
import { headingToAngularVelocity } from '../physics/quaternionPhysics.js'
import type { GameState, RockState, ShipState } from '../types.js'
import { supplyGlobe } from './globeRocks.js'
import { headingTowardPoint, spawnRock } from './rockActions.js'
import { ROCK_WORTH } from './rockHelpers.js'

/** What rocks gather around: a ship, or the middle of the title screen. */
export type RockCentre = Pick<ShipState, 'x' | 'y' | 'z' | 'angularVelocity'>

type IsRockOnScreen = EngineHooks['isRockOnScreen']

const RANGE_DOT = Math.cos(ROCK_RANGE)
/** Twice the range. From further away, even a rock that flies at the ship is too long on its way. */
const FAR_DOT = Math.cos(ROCK_RANGE * 2)

/** How many places to try before a rock settles for one that somebody is near. */
const ENTRY_TRIES = 8

/** How much further out to look each time for a place that is off screen, and how far at most. */
const FURTHER_STEP = Math.PI / 180
const FURTHER_LIMIT = Math.PI / 2

/** The number of large rocks in a wave. The first wave is 1. Each brings one more, up to a limit. */
export function waveSize(wave: number): number {
  return Math.min(WAVE_MOST_ROCKS, WAVE_FIRST_ROCKS + wave - 1)
}

/** The point at a distance (radians) from a centre, in a direction (radians, from an arbitrary zero). */
export function pointAround(
  centre: SpatialPoint,
  bearing: number,
  distance: number
): SpatialPoint {
  const { x, y, z } = centre
  // Two directions along the ground, at a right angle to each other.
  const nearPole = Math.abs(y) > 0.95
  let ax = nearPole ? 0 : z
  let ay = nearPole ? -z : 0
  let az = nearPole ? y : -x
  const length = Math.hypot(ax, ay, az)
  ax /= length
  ay /= length
  az /= length
  const bx = y * az - z * ay
  const by = z * ax - x * az
  const bz = x * ay - y * ax

  const ahead = Math.cos(distance)
  const alongA = Math.sin(distance) * Math.cos(bearing)
  const alongB = Math.sin(distance) * Math.sin(bearing)
  return {
    x: x * ahead + ax * alongA + bx * alongB,
    y: y * ahead + ay * alongA + by * alongB,
    z: z * ahead + az * alongA + bz * alongB,
  }
}

/**
 * Where something comes in, a rock or an opponent's ship: at the edge of a centre's range, off screen, and
 * out of range of the others.
 */
export function findEntry(
  centres: readonly SpatialPoint[],
  centre: SpatialPoint,
  rng: RNG,
  isRockOnScreen: IsRockOnScreen
): SpatialPoint {
  let bearing = 0
  let lowest = Number.POSITIVE_INFINITY
  for (let i = 0; i < ENTRY_TRIES; i++) {
    const tried = rng.gen() * Math.PI * 2
    const point = pointAround(centre, tried, ROCK_RANGE)
    let nearest = -1
    for (const other of centres) {
      if (other !== centre) nearest = Math.max(nearest, dot(point, other))
    }
    const hidden = isRockOnScreen?.(point) !== true
    if (hidden && nearest < RANGE_DOT) return point
    // No good. Remember the best of them: off screen first, then the furthest from the others.
    const badness = nearest + (hidden ? 0 : 10)
    if (badness < lowest) {
      lowest = badness
      bearing = tried
    }
  }

  let distance = ROCK_RANGE
  let point = pointAround(centre, bearing, distance)
  while (distance < FURTHER_LIMIT && isRockOnScreen?.(point) === true) {
    distance += FURTHER_STEP
    point = pointAround(centre, bearing, distance)
  }
  return point
}

/** A heading that takes a rock towards a centre, more or less. */
function aimAt(point: SpatialPoint, centre: SpatialPoint, rng: RNG): number {
  return (
    headingTowardPoint(point, centre) + (rng.gen() * 2 - 1) * ROCK_AIM_SPREAD
  )
}

/**
 * Rocks come in exactly at the edge of the range. This much is added to it, so that rounding does not decide
 * whether a ship in the same place has them in range too.
 */
const ROUNDING = 1e-9

/** Count a rock that comes in for `centre`, there and for everyone else in range of it. */
function countIn(
  near: number[],
  centres: readonly SpatialPoint[],
  centre: SpatialPoint,
  point: SpatialPoint,
  worth = 1
): void {
  for (const [i, other] of centres.entries()) {
    if (other === centre || dot(point, other) >= RANGE_DOT - ROUNDING) {
      near[i] = (near[i] ?? 0) + worth
    }
  }
}

/** Send large rocks in towards a place. `centres` are all the places that rocks should not start near. */
export function spawnWave(
  game: GameState,
  centre: SpatialPoint,
  count: number,
  rng: RNG,
  isRockOnScreen?: IsRockOnScreen,
  centres: readonly SpatialPoint[] = [centre]
): RockState[] {
  return Array.from({ length: count }, () => {
    const point = findEntry(centres, centre, rng, isRockOnScreen)
    const heading = aimAt(point, centre, rng)
    return spawnRock(game, point, ROCK_LARGE_SIZE, rng, heading)
  })
}

/**
 * Whether a thing that is out of range of the nearest centre is lost: it flies away, or it is more than twice the
 * range away. `closeness` is the dot product of the two.
 */
export function isLost(
  thing: RockCentre,
  centre: RockCentre,
  closeness: number
): boolean {
  if (closeness < FAR_DOT) return true
  // How fast the dot product grows: more than 0 while they get closer.
  const a = thing.angularVelocity
  const b = centre.angularVelocity
  const closing =
    (a.x - b.x) * (thing.y * centre.z - thing.z * centre.y) +
    (a.y - b.y) * (thing.z * centre.x - thing.x * centre.z) +
    (a.z - b.z) * (thing.x * centre.y - thing.y * centre.x)
  return closing < 0
}

interface RockCount {
  /** How many rocks each centre has: those in range, and those on their way to it. */
  near: number[]
  /** The rocks that nobody has a use for any more. */
  lost: RockState[]
}

interface CountRules {
  /** What a small, a medium and a large rock count for. */
  worth: Record<RockState['size'], number>
  /** A rock can be lost when it is further than this from every centre, as a dot product. */
  lostDot: number
}

/** With waves, every rock counts as one. */
const WAVE_RULES: CountRules = {
  worth: { 0: 1, 1: 1, 2: 1 },
  lostDot: RANGE_DOT,
}

/**
 * The arena counts in large rocks. A new one starts right at the range, and may fly past the person at a distance. It is
 * lost only a little further out, or it would come in again and again.
 */
const ARENA_RULES: CountRules = {
  worth: ROCK_WORTH,
  lostDot: Math.cos(ROCK_RANGE * 1.25),
}

/**
 * Count the rocks around each centre, and find the lost ones.
 *
 * A rock is lost when it is out of range of every centre, off screen, and flies away from the nearest or is
 * more than twice the range away. That last case is a ship that started again somewhere else.
 */
function countRocks(
  game: GameState,
  centres: readonly RockCentre[],
  isRockOnScreen: IsRockOnScreen,
  { worth, lostDot }: CountRules
): RockCount {
  const near = centres.map(() => 0)
  const lost: RockState[] = []

  for (const rock of game.rocks.values()) {
    let nearest: RockCentre | undefined
    let nearestIndex = 0
    let nearestDot = Number.NEGATIVE_INFINITY
    const count = worth[rock.size]
    for (let i = 0; i < centres.length; i++) {
      const centre = centres[i]
      if (centre === undefined) continue
      const closeness = dot(rock, centre)
      if (closeness >= RANGE_DOT) near[i] = (near[i] ?? 0) + count
      if (closeness > nearestDot) {
        nearest = centre
        nearestIndex = i
        nearestDot = closeness
      }
    }
    if (nearest === undefined || nearestDot >= RANGE_DOT) continue

    if (
      nearestDot < lostDot &&
      isLost(rock, nearest, nearestDot) &&
      isRockOnScreen?.(rock) !== true
    ) {
      lost.push(rock)
    } else {
      near[nearestIndex] = (near[nearestIndex] ?? 0) + count
    }
  }

  return { near, lost }
}

/** Let a lost rock come in again around the centre with the fewest, and count it there. */
function returnRock(
  rock: RockState,
  near: number[],
  centres: readonly RockCentre[],
  /** All the places that it should not start near. */
  avoid: readonly SpatialPoint[],
  rng: RNG,
  isRockOnScreen: IsRockOnScreen,
  worth = 1
): void {
  const centre = centres[near.indexOf(Math.min(...near))]
  if (centre === undefined) return
  const point = findEntry(avoid, centre, rng, isRockOnScreen)
  const heading = aimAt(point, centre, rng)
  const speed = rock.angularVelocity.length()
  rock.x = point.x
  rock.y = point.y
  rock.z = point.z
  rock.orientation = unitPointToQuaternion(point.x, point.y, point.z)
  rock.angularVelocity = headingToAngularVelocity(
    rock.orientation,
    heading,
    speed
  )
  countIn(near, centres, centre, point, worth)
}

/**
 * Bring back the lost rocks. Each comes in again around the centre with the fewest rocks, with the same size and
 * speed. So the world around a ship is like the screen of the old arcade game: what leaves on one side comes back
 * on another.
 *
 * Returns how many rocks each centre has.
 */
export function returnLostRocks(
  game: GameState,
  centres: readonly RockCentre[],
  rng: RNG,
  isRockOnScreen?: IsRockOnScreen
): number[] {
  const { near, lost } = countRocks(game, centres, isRockOnScreen, WAVE_RULES)
  for (const rock of lost) {
    returnRock(rock, near, centres, centres, rng, isRockOnScreen)
  }
  return near
}

/**
 * Waves in the arena are for the people in it. The opponents stay near them and share their rocks.
 *
 * Waves as in the other game do not work with many ships. If each ship had its own, there would be rocks everywhere all
 * the time. And ships leave small pieces, which would come back again and again and keep the next wave away. So here a
 * small piece that is lost is gone, and the pieces that are left count for less than a whole rock.
 */
function supplyArena(
  game: GameState,
  rng: RNG,
  isRockOnScreen: IsRockOnScreen
): void {
  const people = findPeople(game)
  if (people.length === 0) return
  const ships = [...game.ships.values()]
  const { near, lost } = countRocks(game, people, isRockOnScreen, ARENA_RULES)
  for (const rock of lost) {
    if (rock.size === ROCK_SMALL_SIZE) game.rocks.delete(rock.id)
    else {
      const worth = ARENA_RULES.worth[rock.size]
      returnRock(rock, near, people, ships, rng, isRockOnScreen, worth)
    }
  }

  for (const [i, person] of people.entries()) {
    if ((near[i] ?? 0) > game.arenaRocks * ARENA_LEFTOVER) continue
    const player = game.players.get(person.playerId)
    if (player === undefined) continue
    const count = game.arenaRocks + Math.min(ARENA_WAVE_GROWTH, player.wave)
    player.wave++
    const wave = spawnWave(game, person, count, rng, isRockOnScreen, ships)
    for (const rock of wave) countIn(near, people, person, rock)
  }
}

/**
 * Keep rocks around every ship. Rocks that drift away come back, and a player who has shot nearly everything
 * around the ship gets the next wave.
 *
 * Each player has waves of their own. Ships that are close together share the rocks around them. No wave
 * comes while the world holds a wave's worth for every ship: those that the others have too many of soon
 * come round. So a crowd of ships is not a crowd of rocks.
 *
 * The arena has its own waves, see `supplyArena`. The overseer's world has none, see `supplyGlobe`.
 */
export function supplyRocks(
  game: GameState,
  rng: RNG,
  isRockOnScreen?: IsRockOnScreen
): void {
  if (!game.rockSupply || game.ships.size === 0) return
  if (game.mode !== 'single') {
    const supply = game.mode === 'arena' ? supplyArena : supplyGlobe
    supply(game, rng, isRockOnScreen)
    return
  }
  const ships = [...game.ships.values()]
  const near = returnLostRocks(game, ships, rng, isRockOnScreen)
  for (const [i, ship] of ships.entries()) {
    if ((near[i] ?? 0) > WAVE_LEFTOVER_ROCKS) continue
    const player = game.players.get(ship.playerId)
    if (player === undefined) continue
    const count = waveSize(player.wave + 1)
    if (game.rocks.size > count * ships.length) continue
    player.wave++
    const wave = spawnWave(game, ship, count, rng, isRockOnScreen, ships)
    for (const rock of wave) countIn(near, ships, ship, rock)
  }
}
