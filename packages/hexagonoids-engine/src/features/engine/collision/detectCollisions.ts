import {
  BULLET_RADIUS,
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROCK_MEDIUM_RADIUS,
  ROCK_SMALL_RADIUS,
  SHIP_RADIUS,
  SHIP_REGENERATION_GRACE_PERIOD,
} from '../constants.js'
import { elapsed } from '../gameTime.js'
import { dot, type SpatialPoint } from '../maths/points.js'
import { isUnseen } from '../overseer/isUnseen.js'
import { isOpponent } from '../player/isOpponent.js'
import type {
  CollisionType,
  EntityRef,
  GameState,
  RockState,
  ShipState,
} from '../types.js'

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
const touchesRock = (size: number) =>
  [
    Math.cos((size + ROCK_SMALL_RADIUS) / RADIUS),
    Math.cos((size + ROCK_MEDIUM_RADIUS) / RADIUS),
    Math.cos((size + ROCK_LARGE_RADIUS) / RADIUS),
  ] as const
const BULLET_TOUCHES_ROCK = touchesRock(BULLET_RADIUS)
const SHIP_TOUCHES_ROCK = touchesRock(SHIP_RADIUS)

/** The same for two things that are so far apart in a straight line. */
const touchesAt = (distance: number) => 1 - (distance / RADIUS) ** 2 / 2
const BULLET_TOUCHES_SHIP = touchesAt(BULLET_RADIUS + SHIP_RADIUS)
const SHIP_TOUCHES_SHIP = touchesAt(SHIP_RADIUS * 2)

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

/** The first rock that a bullet touches. */
function findRock(
  state: GameState,
  bullet: SpatialPoint
): RockState | undefined {
  for (const rock of state.rocks.values()) {
    if (dot(rock, bullet) >= BULLET_TOUCHES_ROCK[rock.size]) return rock
  }
  return undefined
}

function isOpponentShip(state: GameState, { playerId }: ShipState): boolean {
  const player = state.players.get(playerId)
  return player !== undefined && isOpponent(player)
}

/** Only with other ships in the game: ships that touch another ship, or a bullet that is not their own. */
function checkShipCollisions(state: GameState, pairs: CollisionPair[]): void {
  for (const bullet of state.bullets.values()) {
    for (const ship of state.ships.values()) {
      if (dot(bullet, ship) < BULLET_TOUCHES_SHIP) continue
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
      else if (isAfter && dot(ship, other) >= SHIP_TOUCHES_SHIP) {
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
  const pairs: CollisionPair[] = []
  for (const bullet of state.bullets.values()) {
    const rock = findRock(state, bullet)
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
    for (const rock of state.rocks.values()) {
      if (dot(rock, ship) < SHIP_TOUCHES_ROCK[rock.size]) continue
      pairs.push({
        a: { id: ship.id, type: 'ship' },
        b: { id: rock.id, type: 'rock' },
        type: 'ship-rock',
      })
    }
  }
  if (state.mode !== 'single') checkShipCollisions(state, pairs)
  return pairs
}
