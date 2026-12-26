import {
  buildSpatialIndex,
  type SpatialPoint,
} from '../../spatial-index/index.js'
import {
  BULLET_RADIUS,
  RADIUS,
  SHIP_RADIUS,
  SHIP_REGENERATION_GRACE_PERIOD,
} from '../constants.js'
import type { ManagedSpatialQueries } from '../createManagedSpatialQueries.js'
import { elapsed } from '../gameTime.js'
import type {
  BulletState,
  CollisionType,
  EntityRef,
  GameState,
  ShipState,
} from '../types.js'

export interface CollisionPair {
  a: EntityRef
  b: EntityRef
  type: CollisionType
  distance: number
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

function dotProduct(a: SpatialPoint, b: SpatialPoint): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function chordDistanceFromDot(dotValue: number, radius: number): number {
  return (
    Math.sqrt(Math.max(0, 2 - 2 * Math.max(-1, Math.min(1, dotValue)))) * radius
  )
}

/** Whether a ship can be hit. One that has just come back is safe for a moment. */
export function canBeHit(state: GameState, ship: ShipState): boolean {
  if (!ship.alive) return false
  const returnedAt = state.players.get(ship.playerId)?.regeneratedAt
  return (
    returnedAt == null ||
    elapsed(state, returnedAt) >= SHIP_REGENERATION_GRACE_PERIOD
  )
}

function checkBulletRockCollisions(
  bullets: Map<string, BulletState>,
  radius: number,
  spatialQueries: Pick<ManagedSpatialQueries, 'findFirstRockIntersect'>,
  pairs: CollisionPair[]
): void {
  if (bullets.size === 0) return
  for (const bullet of bullets.values()) {
    const rockCandidate = spatialQueries.findFirstRockIntersect(
      bullet,
      BULLET_RADIUS
    )
    if (rockCandidate != null) {
      const dot = dotProduct(bullet, rockCandidate.point)
      pairs.push({
        a: { id: bullet.id, type: 'bullet' },
        b: { id: rockCandidate.entity.id, type: 'rock' },
        type: 'bullet-rock',
        distance: chordDistanceFromDot(dot, radius),
      })
    }
  }
}

/**
 * Reports every rock that touches a ship, not only the first. The caller's `verifyCollision` hook can turn
 * one down, and then the next one still counts.
 */
function checkShipRockCollisions(
  state: GameState,
  radius: number,
  spatialQueries: Pick<ManagedSpatialQueries, 'queryRocksIntersect'>,
  pairs: CollisionPair[]
): void {
  if (state.ships.size === 0) return
  for (const ship of state.ships.values()) {
    if (!canBeHit(state, ship)) continue

    for (const rock of spatialQueries.queryRocksIntersect(ship, SHIP_RADIUS)) {
      const dot = dotProduct(ship, rock.point)
      pairs.push({
        a: { id: ship.id, type: 'ship' },
        b: { id: rock.entity.id, type: 'rock' },
        type: 'ship-rock',
        distance: chordDistanceFromDot(dot, radius),
      })
    }
  }
}

/** Arena only: ships that touch another ship, or a bullet that is not their own. */
function checkArenaCollisions(
  state: GameState,
  radius: number,
  pairs: CollisionPair[]
): void {
  const ships = [...state.ships.values()].filter((s) => canBeHit(state, s))
  const bulletRange = SHIP_RADIUS + BULLET_RADIUS
  for (const bullet of state.bullets.values()) {
    for (const ship of ships) {
      if (bullet.playerId === ship.playerId) continue
      const distance = chordDistanceFromDot(dotProduct(bullet, ship), radius)
      if (distance > bulletRange) continue
      pairs.push({
        a: { id: bullet.id, type: 'bullet' },
        b: { id: ship.id, type: 'ship' },
        type: 'bullet-ship',
        distance,
      })
    }
  }
  for (const [i, ship] of ships.entries()) {
    for (const other of ships.slice(i + 1)) {
      const distance = chordDistanceFromDot(dotProduct(ship, other), radius)
      if (distance > SHIP_RADIUS * 2) continue
      pairs.push({
        a: { id: ship.id, type: 'ship' },
        b: { id: other.id, type: 'ship' },
        type: 'ship-ship',
        distance,
      })
    }
  }
}

/**
 * Detect all colliding entity pairs this tick.
 * Uses great-circle distance on the sphere surface.
 */
export function detectCollisions(
  state: GameState,
  radius: number = RADIUS,
  spatialQueries?: Pick<
    ManagedSpatialQueries,
    'findFirstRockIntersect' | 'queryRocksIntersect'
  >
): CollisionPair[] {
  const pairs: CollisionPair[] = []
  if (state.rocks.size > 0) {
    const queries = spatialQueries ?? buildSpatialIndex(state)
    checkBulletRockCollisions(state.bullets, radius, queries, pairs)
    checkShipRockCollisions(state, radius, queries, pairs)
  }
  if (state.mode === 'arena') checkArenaCollisions(state, radius, pairs)
  return pairs
}
