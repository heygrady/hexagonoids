import {
  ARENA_GUN_RANGE,
  BULLET_RADIUS,
  BULLET_TRAVEL_DISTANCE,
  canBeHit,
  closenessOn,
  type GameState,
  getShipAxes,
  MAX_SPEED,
  perWorld,
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROCK_MEDIUM_RADIUS,
  ROCK_SMALL_RADIUS,
  ROCK_SMALL_SIZE,
} from '@heygrady/hexagonoids-engine'

import { INPUT_COUNT, INPUTS } from './layout.js'
import {
  aimAt,
  createSighting,
  dangerOf,
  directionOf,
  distanceTo,
  SHIP_ANGLE,
  type Sighting,
  sight,
} from './sightings.js'

/**
 * How far an agent sees rocks: about 29 degrees, a little less than where they come in. It is the reach of a bullet
 * times the shape of a wide screen.
 */
const SIGHT_ANGLE = BULLET_TRAVEL_DISTANCE * (16 / 9)

/** At this distance the closeness of a rock is 0: as far as a bullet flies, seen on the sheet. */
const ROCK_RANGE = Math.sin(BULLET_TRAVEL_DISTANCE)
/** Ships are few, and a hunter has to know which way to go. So it is a quarter of the way round Home for them. */
const SHIP_RANGE = 1

/** How tightly an enemy ship's nose must point at us to count as threat aim (15 degrees). */
const THREAT_AIM_WIDTH = Math.PI / 12

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1)

/** What is further away than this is not seen: the cosines. The sheet shows only this side of a globe. */
const sightOn = perWorld((world) => ({
  rocks: closenessOn(world, SIGHT_ANGLE),
  ships: world.stretch < 1 ? closenessOn(world, Math.PI / 2) : 0,
  threatRange: closenessOn(world, ARENA_GUN_RANGE),
}))

/** The size of a bullet in radians of Home. */
const BULLET_ANGLE = BULLET_RADIUS / RADIUS

/** Small, medium and large, in radians of Home. */
const ROCK_ANGLES = [
  ROCK_SMALL_RADIUS / RADIUS,
  ROCK_MEDIUM_RADIUS / RADIUS,
  ROCK_LARGE_RADIUS / RADIUS,
] as const

/** Keeps the greatest value for each direction. */
function note(
  inputs: number[],
  start: number,
  thing: Sighting,
  value: number
): void {
  if (value <= 0) return
  const index = start + directionOf(thing)
  if (value > (inputs[index] ?? 0)) inputs[index] = value
}

/**
 * Adds one kind of thing to what the agent sees, one thing at a time: how close it is, whether it is a danger,
 * and where to aim.
 */
function createWatch(
  inputs: number[],
  closenessStart: number,
  sightStart: number,
  range: number,
  aimsOff: number
): (thing: Sighting) => { distance: number; turn: number; onTarget: number } {
  let nearest = Number.POSITIVE_INFINITY
  return (thing) => {
    const distance = distanceTo(thing)
    const gap = Math.max(0, distance - SHIP_ANGLE - thing.radius)
    note(inputs, closenessStart, thing, 1 - gap / range)
    note(inputs, INPUTS.danger, thing, dangerOf(thing))

    const { turn, onTarget } = aimAt(thing, aimsOff)
    if (distance < nearest) {
      nearest = distance
      inputs[sightStart] = turn
    }
    inputs[sightStart + 1] = Math.max(inputs[sightStart + 1] ?? 0, onTarget)
    return { distance, turn, onTarget }
  }
}

/**
 * What an agent sees: `INPUT_COUNT` numbers, in the order of `INPUTS`. They are all 0 when it has no ship. Distances and
 * speeds are lengths, as everywhere in the game. So an agent of one world can fly on another.
 * `reuse` is an array from an earlier call. `aimsOff` is how far off its aim at ships is, in radians.
 */
export function encodeGameState(
  state: GameState,
  playerId: string,
  reuse?: number[],
  aimsOff = 0
): number[] {
  const inputs = reuse ?? new Array<number>(INPUT_COUNT)
  inputs.length = INPUT_COUNT
  inputs.fill(0)
  const player = state.players.get(playerId)
  const shipId = player?.shipId
  const ship = shipId == null ? undefined : state.ships.get(shipId)
  if (player === undefined || ship === undefined || !ship.alive) return inputs

  inputs[INPUTS.burst] = player.burst

  const axes = getShipAxes(ship)
  const seen = createSighting()
  const { stretch } = state.world
  const scale = 1 / stretch
  const sightEnd = sightOn(state.world)
  const topSpeed = MAX_SPEED * stretch

  // The way a ship moves is the axis that it turns around, crossed with its place.
  const { x, y, z, angularVelocity: turning } = ship
  const vx = turning.y * z - turning.z * y
  const vy = turning.z * x - turning.x * z
  const vz = turning.x * y - turning.y * x
  inputs[INPUTS.speed] =
    (vx * axes.rightX + vy * axes.rightY + vz * axes.rightZ) / topSpeed
  inputs[INPUTS.speed + 1] =
    (vx * axes.forwardX + vy * axes.forwardY + vz * axes.forwardZ) / topSpeed

  const watchRock = createWatch(
    inputs,
    INPUTS.rocks,
    INPUTS.rockSight,
    ROCK_RANGE,
    0
  )
  let nearestSmallRock = Number.POSITIVE_INFINITY
  for (const rock of state.rocks.values()) {
    if (x * rock.x + y * rock.y + z * rock.z < sightEnd.rocks) continue
    const { distance, turn, onTarget } = watchRock(
      sight(rock, ROCK_ANGLES[rock.size], ship, axes, scale, seen)
    )
    if (rock.size === ROCK_SMALL_SIZE) {
      if (distance < nearestSmallRock) {
        nearestSmallRock = distance
        inputs[INPUTS.smallRockSight] = turn
      }
      inputs[INPUTS.smallRockSight + 1] = Math.max(
        inputs[INPUTS.smallRockSight + 1] ?? 0,
        onTarget
      )
    }
  }

  const watchShip = createWatch(
    inputs,
    INPUTS.ships,
    INPUTS.shipSight,
    SHIP_RANGE,
    aimsOff
  )
  for (const other of state.ships.values()) {
    // One that has just come back blinks, and nothing can hit it.
    if (other.id === shipId || !canBeHit(state, other)) continue
    const dot = x * other.x + y * other.y + z * other.z
    if (dot <= sightEnd.ships) continue
    watchShip(sight(other, SHIP_ANGLE, ship, axes, scale, seen))
    if (dot >= sightEnd.threatRange) {
      const enemyAxes = getShipAxes(other)
      const dx = x - other.x
      const dy = y - other.y
      const dz = z - other.z
      const enemyAhead =
        dx * enemyAxes.forwardX +
        dy * enemyAxes.forwardY +
        dz * enemyAxes.forwardZ
      const enemyRight =
        dx * enemyAxes.rightX + dy * enemyAxes.rightY + dz * enemyAxes.rightZ
      const enemyMissAngle = Math.abs(Math.atan2(enemyRight, enemyAhead))
      const threat = clamp01(1 - enemyMissAngle / THREAT_AIM_WIDTH)
      if (threat > (inputs[INPUTS.threatAim] ?? 0)) {
        inputs[INPUTS.threatAim] = threat
      }
    }
  }

  for (const bullet of state.bullets.values()) {
    if (bullet.playerId === playerId) continue
    if (x * bullet.x + y * bullet.y + z * bullet.z < sightEnd.rocks) continue
    note(
      inputs,
      INPUTS.danger,
      sight(bullet, BULLET_ANGLE, ship, axes, scale, seen),
      dangerOf(seen)
    )
  }
  return inputs
}
