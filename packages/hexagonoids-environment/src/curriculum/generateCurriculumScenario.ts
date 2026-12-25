import {
  createGame,
  type EngineInstance,
  getShipAxes,
  headingTowardPoint,
  ROCK_LARGE_SPEED,
  ROCK_MEDIUM_SPEED,
  ROCK_SMALL_SPEED,
  type ShipState,
  type SpatialPoint,
  spawnRock,
  startPlayer,
} from '@heygrady/hexagonoids-engine'

import { SOI_ANGULAR_RADIUS } from '../utils/constants.js'

export type ConeIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7

export type ScenarioVariant =
  | 'direct-towards'
  | 'direct-away'
  | 'lateral-left'
  | 'lateral-right'

export interface CurriculumScenarioParams {
  coneIndex: ConeIndex
  variant: ScenarioVariant
  rockSize: 0 | 1 | 2
  /** Jitter within cone, normalized to +-0.8 of cone half-width. */
  lateralOffset: number
}

export interface CurriculumGameState {
  engine: EngineInstance
  maxTicks: number
}

const PLAYER_ID = 'player-1'

/** Close distance for direct-away variant (radians). */
const CLOSE_DISTANCE = 0.08

/** Perpendicular offset for lateral variants (radians). */
const LATERAL_DISTANCE = 0.15

function rockSpeedForSize(size: 0 | 1 | 2): number {
  switch (size) {
    case 2:
      return ROCK_LARGE_SPEED
    case 1:
      return ROCK_MEDIUM_SPEED
    case 0:
      return ROCK_SMALL_SPEED
  }
}

/**
 * The place at an angle from the ship's nose, where more is further right, and at a
 * distance along the ground. Both are in radians.
 */
function placeAround(
  ship: ShipState,
  angle: number,
  distance: number
): SpatialPoint {
  const axes = getShipAxes(ship)
  const ahead = Math.cos(angle) * Math.sin(distance)
  const right = Math.sin(angle) * Math.sin(distance)
  const up = Math.cos(distance)
  return {
    x: ship.x * up + axes.forwardX * ahead + axes.rightX * right,
    y: ship.y * up + axes.forwardY * ahead + axes.rightY * right,
    z: ship.z * up + axes.forwardZ * ahead + axes.rightZ * right,
  }
}

/**
 * Create a game state with a single rock positioned relative to the ship
 * according to the curriculum scenario parameters.
 *
 * The ship spawns at a seeded random position via startPlayer().
 * One rock is placed in the specified cone direction with the given variant.
 * Wave spawning is suppressed so only the single rock exists.
 */
export function createCurriculumGameState(
  params: CurriculumScenarioParams,
  seed: string,
  dtMs: number
): CurriculumGameState {
  const { coneIndex, variant, rockSize, lateralOffset } = params

  // 1. Create game and start player
  const engine = createGame({ seed, useFastThrust: true })
  const { state, rng } = engine
  startPlayer(state, PLAYER_ID, rng)

  const player = state.players.get(PLAYER_ID)
  if (player == null) {
    throw new Error('Failed to start player')
  }

  const ship =
    player.shipId != null ? state.ships.get(player.shipId) : undefined
  if (ship == null) {
    throw new Error('Ship not found after startPlayer')
  }

  // 2. Compute the cone's direction from the nose (0 = ahead, positive = right)
  const coneHalfWidth = Math.PI / 8 // PI/4 / 2
  const coneAngle = coneIndex * (Math.PI / 4) + lateralOffset * coneHalfWidth

  // 3. Compute rock position and heading based on variant
  let rock: SpatialPoint
  let rockHeading: number

  switch (variant) {
    case 'direct-towards': {
      // Rock at SOI edge in cone direction, heading back toward ship
      rock = placeAround(ship, coneAngle, SOI_ANGULAR_RADIUS)
      rockHeading = headingTowardPoint(rock, ship)
      break
    }
    case 'direct-away': {
      // Rock close to ship, heading away from ship
      rock = placeAround(ship, coneAngle, CLOSE_DISTANCE)
      rockHeading = headingTowardPoint(rock, ship) + Math.PI
      break
    }
    case 'lateral-left': {
      // Rock at the right edge of the cone, crossing it to the left
      rock = placeAround(ship, coneAngle + coneHalfWidth, LATERAL_DISTANCE)
      rockHeading = headingTowardPoint(rock, ship) + Math.PI / 2
      break
    }
    case 'lateral-right': {
      // Rock at the left edge of the cone, crossing it to the right
      rock = placeAround(ship, coneAngle - coneHalfWidth, LATERAL_DISTANCE)
      rockHeading = headingTowardPoint(rock, ship) - Math.PI / 2
      break
    }
  }

  // 4. Spawn the rock directly from the unit point
  spawnRock(state, rock, rockSize, rng, rockHeading)

  // 5. Suppress wave spawning
  player.nextWaveCheckAt = state.now + 999999
  player.lastRockEncounterAt = state.now

  // 6. Compute tick budget: 3x travel time (generous for edge placements and agent reaction)
  const travelTime = SOI_ANGULAR_RADIUS / rockSpeedForSize(rockSize) // seconds
  const tickBudget = Math.ceil((3 * travelTime) / (dtMs / 1000))

  return { engine, maxTicks: tickBudget }
}
