/**
 * Directions measured by playing the game, so that a test does not repeat the
 * formula it checks. A bullet from a still ship goes where the nose points, and
 * the buttons say which way is right.
 */
import {
  HOME,
  type PlayerInputState,
  ROCK_LARGE_SIZE,
  type ShipState,
  type SpatialPoint,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import { DIRECTION_COUNT, INPUTS } from '../../src/encoding/layout.js'
import { WasmSimulation } from '../../src/native/wasmSimulation.js'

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
  engine: WasmSimulation,
  buttons: Partial<PlayerInputState>,
  ticks = 1
): void {
  for (let i = 0; i < ticks; i++) {
    engine.tick({ [PLAYER_ID]: { ...NO_BUTTONS, ...buttons } }, DT_MS)
  }
}

export function getShip(engine: WasmSimulation): ShipState {
  const ship = engine.state.ships.values().next().value
  if (ship == null) throw new Error('Expected a ship')
  return ship
}

/** A game with one ship, and no rocks unless a test adds them. */
export function startFlight(seed: string, world = HOME): WasmSimulation {
  const sim = WasmSimulation.create({ seed, world, personId: PLAYER_ID })
  sim.handle.setRockSupply(false)
  sim.startPlayer(PLAYER_ID)
  return sim
}

/** A flight of 16 seconds with turns both ways. It ends with the ship drifting. */
export function flyFar(engine: WasmSimulation): void {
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

export function stop(engine: WasmSimulation): void {
  const ship = getShip(engine)
  engine.setShipVelocity(ship.id, 0, 0, 0)
}

/** What the right button does when it is held for exactly this turn, in half turns. Below 0 it is the left one. */
export function turnBy(engine: WasmSimulation, halfTurns: number): void {
  const ship = getShip(engine)
  engine.setShipYaw(ship.id, ship.yaw + halfTurns * Math.PI)
}

export function quarterTurnRight(engine: WasmSimulation): void {
  turnBy(engine, 0.5)
}

/** Fires from a still ship. Returns a place that the bullet passes. */
export function shoot(engine: WasmSimulation): SpatialPoint {
  press(engine, { fire: true })
  press(engine, {}, BULLET_TICKS)
  const bullet = [...engine.state.bullets.values()].at(-1)
  if (bullet == null) throw new Error('Expected a bullet')
  const point = { x: bullet.x, y: bullet.y, z: bullet.z }
  engine.clearBullets()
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
  engine: WasmSimulation,
  point: SpatialPoint,
  angularVelocity = Vector3.Zero()
) {
  const id = engine.spawnRockAt(point, ROCK_LARGE_SIZE, angularVelocity)
  const rock = engine.state.rocks.get(id)
  if (rock === undefined) throw new Error('Expected spawned rock')
  return rock
}

/** What the agent sees now, by kind. The arrays have a number for each direction. */
export function look(engine: WasmSimulation) {
  const inputs = encodeGameState(engine.state, PLAYER_ID)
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
  engine: WasmSimulation,
  share: number
): Vector3 {
  // A bullet fired to the right shows which way that is.
  quarterTurnRight(engine)
  const movement = movementAhead(engine, share)
  turnBy(engine, -0.5)
  return movement
}

/** The movement of a thing that flies ahead of a still ship, or at it when `share` is below 0. */
export function movementAhead(engine: WasmSimulation, share: number): Vector3 {
  press(engine, { fire: true })
  const bullet = [...engine.state.bullets.values()].at(-1)
  if (bullet == null) throw new Error('Expected a bullet')
  const movement = bullet.angularVelocity.scale(share)
  engine.clearBullets()
  // Until the gun is ready again.
  press(engine, {}, BULLET_TICKS)
  return movement
}
