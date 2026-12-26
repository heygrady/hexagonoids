/**
 * Directions measured by playing the game, so that a test does not repeat the
 * formula it checks. A bullet from a still ship goes where the nose points, and
 * the buttons say which way is right.
 */
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import {
  createGame,
  type EngineInstance,
  type PlayerInputState,
  ROCK_LARGE_SIZE,
  type ShipState,
  type SpatialPoint,
  spawnRock,
  startPlayer,
  TURN_RATE,
  turnShip,
} from '@heygrady/hexagonoids-engine'

import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import { DIRECTION_COUNT, INPUTS } from '../../src/encoding/layout.js'

export const PLAYER_ID = 'player-1'
export const DT_MS = 33
/** Ticks before a new bullet is clear of the ship and the gun is ready again. */
const BULLET_TICKS = 10

/** Different places on the globe, and different random starts. */
export const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f']

const NO_BUTTONS: PlayerInputState = {
  left: false,
  right: false,
  thrust: false,
  fire: false,
}

export function press(
  engine: EngineInstance,
  buttons: Partial<PlayerInputState>,
  ticks = 1
): void {
  for (let i = 0; i < ticks; i++) {
    engine.tick({ [PLAYER_ID]: { ...NO_BUTTONS, ...buttons } }, DT_MS)
  }
}

export function getShip(engine: EngineInstance): ShipState {
  const ship = engine.state.ships.values().next().value
  if (ship == null) throw new Error('Expected a ship')
  return ship
}

/** A game with one ship, and no rocks unless a test adds them. */
export function startFlight(seed: string): EngineInstance {
  const engine = createGame({ seed })
  startPlayer(engine.state, PLAYER_ID, engine.rng)
  engine.state.rockSupply = false
  return engine
}

/** A flight of 16 seconds with turns both ways. It ends with the ship drifting. */
export function flyFar(engine: EngineInstance): void {
  for (let leg = 0; leg < 6; leg++) {
    press(engine, { thrust: true }, 60)
    press(
      engine,
      { thrust: true, [leg % 3 === 0 ? 'left' : 'right']: true },
      20
    )
  }
  press(engine, {})
}

export function stop(engine: EngineInstance): void {
  getShip(engine).angularVelocity = Vector3.Zero()
}

/** What the right button does when it is held for exactly this turn, in half turns. Below 0 it is the left one. */
export function turnBy(engine: EngineInstance, halfTurns: number): void {
  const ms = ((Math.abs(halfTurns) * Math.PI) / TURN_RATE) * 1000
  turnShip(
    getShip(engine),
    halfTurns < 0 ? -1 : 1,
    ms,
    Number.POSITIVE_INFINITY
  )
}

export function quarterTurnRight(engine: EngineInstance): void {
  turnBy(engine, 0.5)
}

/** Fires from a still ship. Returns a place that the bullet passes. */
export function shoot(engine: EngineInstance): SpatialPoint {
  press(engine, { fire: true })
  press(engine, {}, BULLET_TICKS)
  const bullet = [...engine.state.bullets.values()].at(-1)
  if (bullet == null) throw new Error('Expected a bullet')
  const point = { x: bullet.x, y: bullet.y, z: bullet.z }
  engine.mutate((state) => state.bullets.clear())
  return point
}

/** The place `angle` radians from `from`, on the way to `to`. */
export function along(from: SpatialPoint, to: SpatialPoint, angle: number) {
  const dot = from.x * to.x + from.y * to.y + from.z * to.z
  const side = Math.sqrt(1 - dot * dot)
  const at = (a: number, b: number) =>
    a * Math.cos(angle) + ((b - a * dot) / side) * Math.sin(angle)
  return { x: at(from.x, to.x), y: at(from.y, to.y), z: at(from.z, to.z) }
}

export function putRock(
  engine: EngineInstance,
  point: SpatialPoint,
  angularVelocity = Vector3.Zero()
) {
  const rock = spawnRock(engine.state, point, ROCK_LARGE_SIZE, engine.rng)
  rock.angularVelocity = angularVelocity
  engine.invalidateSpatialIndex()
  return rock
}

/** What the agent sees now, by kind. The arrays have a number for each direction. */
export function look(engine: EngineInstance) {
  const inputs = encodeGameState(engine.state, PLAYER_ID, engine)
  const at = (index: number) => inputs[index] ?? Number.NaN
  const directions = (start: number) =>
    inputs.slice(start, start + DIRECTION_COUNT)
  const aim = (start: number) => ({ turn: at(start), onTarget: at(start + 1) })
  return {
    right: at(INPUTS.speed),
    ahead: at(INPUTS.speed + 1),
    rocks: directions(INPUTS.rocks),
    ships: directions(INPUTS.ships),
    danger: directions(INPUTS.danger),
    rockSight: aim(INPUTS.rockSight),
    shipSight: aim(INPUTS.shipSight),
  }
}

/** Which directions have a number, and what it is. */
export const entriesOf = (directions: readonly number[]) =>
  directions.flatMap((value, direction) =>
    value === 0 ? [] : [{ direction, value }]
  )

/** The movement of a thing that crosses to the right in front of a still ship. `share` is its speed, where 1 is a bullet's. */
export function crossingToTheRight(
  engine: EngineInstance,
  share: number
): Vector3 {
  // A bullet fired to the right shows which way that is.
  quarterTurnRight(engine)
  const movement = movementAhead(engine, share)
  turnBy(engine, -0.5)
  return movement
}

/** The movement of a thing that flies ahead of a still ship, or at it when `share` is below 0. */
export function movementAhead(engine: EngineInstance, share: number): Vector3 {
  press(engine, { fire: true })
  const bullet = [...engine.state.bullets.values()].at(-1)
  if (bullet == null) throw new Error('Expected a bullet')
  const movement = bullet.angularVelocity.scale(share)
  engine.mutate((state) => state.bullets.clear())
  // Until the gun is ready again.
  press(engine, {}, BULLET_TICKS)
  return movement
}
