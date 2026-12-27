import { isUnseen } from '../arena/isUnseen.js'
import {
  BULLET_RADIUS,
  ROCK_LARGE_RADIUS,
  ROCK_MEDIUM_RADIUS,
  ROCK_SMALL_RADIUS,
  SHIP_RADIUS,
  SHIP_REGENERATION_GRACE_PERIOD,
} from '../constants.js'
import { elapsed } from '../gameTime.js'
import { dot, type SpatialPoint } from '../maths/points.js'
import { isOpponent } from '../player/isOpponent.js'
import type {
  CollisionType,
  EntityRef,
  GameState,
  RockState,
  ShipState,
} from '../types.js'
import { perWorld } from '../world.js'

export interface CollisionPair {
  a: EntityRef
  b: EntityRef
  type: CollisionType
}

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

/** From this dot product on, a circle of this size touches a rock: a small, a medium and a large one. */
const touchesRock = (size: number, radius: number) =>
  [
    Math.cos((size + ROCK_SMALL_RADIUS) / radius),
    Math.cos((size + ROCK_MEDIUM_RADIUS) / radius),
    Math.cos((size + ROCK_LARGE_RADIUS) / radius),
  ] as const

/** The same for two things that are so far apart in a straight line. */
const touchesAt = (distance: number, radius: number) =>
  1 - (distance / radius) ** 2 / 2

/** From which dot product on two things touch. */
const touching = perWorld(({ radius }) => ({
  bulletRock: touchesRock(BULLET_RADIUS, radius),
  shipRock: touchesRock(SHIP_RADIUS, radius),
  bulletShip: touchesAt(BULLET_RADIUS + SHIP_RADIUS, radius),
  shipShip: touchesAt(SHIP_RADIUS * 2, radius),
}))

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

/** Where the rocks are, three numbers for each. Every step writes over it, and it only grows. */
let places = new Float64Array(0)

/** Numbers in a row are read much faster than rocks, and every ship and bullet has to look at them all. */
function notePlaces(rocks: readonly RockState[]): void {
  const size = rocks.length * 3
  if (places.length < size) places = new Float64Array(size * 2)
  let i = 0
  for (const { x, y, z } of rocks) {
    places[i++] = x
    places[i++] = y
    places[i++] = z
  }
}

/** The index of the next rock that something touches, looking from `start` on. It is -1 when there is none. */
function findRock(
  rocks: readonly RockState[],
  { x, y, z }: SpatialPoint,
  touches: ReturnType<typeof touchesRock>,
  start = 0
): number {
  // Hardly any rock is as near as a large one has to be. The size only matters for those.
  const near = touches[2]
  for (let i = start; i < rocks.length; i++) {
    const at = i * 3
    const closeness =
      (places[at] as number) * x +
      (places[at + 1] as number) * y +
      (places[at + 2] as number) * z
    if (closeness < near) continue
    const rock = rocks[i]
    if (rock !== undefined && closeness >= touches[rock.size]) return i
  }
  return -1
}

function isOpponentShip(state: GameState, { playerId }: ShipState): boolean {
  const player = state.players.get(playerId)
  return player !== undefined && isOpponent(player)
}

/** Only with other ships in the game: ships that touch another ship, or a bullet that is not their own. */
function checkShipCollisions(state: GameState, pairs: CollisionPair[]): void {
  const { bulletShip, shipShip } = touching(state.world)
  for (const bullet of state.bullets.values()) {
    for (const ship of state.ships.values()) {
      if (dot(bullet, ship) < bulletShip) continue
      if (bullet.playerId === ship.playerId || !canBeHit(state, ship)) continue
      if (bullet.isFromAfar && !isOpponentShip(state, ship)) continue
      pairs.push({
        a: { id: bullet.id, type: 'bullet' },
        b: { id: ship.id, type: 'ship' },
        type: 'bullet-ship',
      })
    }
  }
  for (const ship of state.ships.values()) {
    // Each pair once: only the ships that come after this one.
    let isAfter = false
    for (const other of state.ships.values()) {
      if (other === ship) isAfter = true
      else if (isAfter && dot(ship, other) >= shipShip) {
        if (!canBeHit(state, ship) || !canBeHit(state, other)) continue
        pairs.push({
          a: { id: ship.id, type: 'ship' },
          b: { id: other.id, type: 'ship' },
          type: 'ship-ship',
        })
      }
    }
  }
}

/** All pairs that touch now. A bullet has at most one rock, and a ship has every rock that touches it. */
export function detectCollisions(state: GameState): CollisionPair[] {
  const { bulletRock, shipRock } = touching(state.world)
  const pairs: CollisionPair[] = []
  const rocks = [...state.rocks.values()]
  notePlaces(rocks)
  for (const bullet of state.bullets.values()) {
    const rock = rocks[findRock(rocks, bullet, bulletRock)]
    if (rock === undefined) continue
    pairs.push({
      a: { id: bullet.id, type: 'bullet' },
      b: { id: rock.id, type: 'rock' },
      type: 'bullet-rock',
    })
  }
  for (const ship of state.ships.values()) {
    if (!canBeHit(state, ship)) continue
    // The caller's `verifyCollision` can turn a rock down, and then the next one still counts.
    let i = findRock(rocks, ship, shipRock)
    for (let rock = rocks[i]; rock !== undefined; rock = rocks[i]) {
      pairs.push({
        a: { id: ship.id, type: 'ship' },
        b: { id: rock.id, type: 'rock' },
        type: 'ship-rock',
      })
      i = findRock(rocks, ship, shipRock, i + 1)
    }
  }
  if (state.mode !== 'single') checkShipCollisions(state, pairs)
  return pairs
}
