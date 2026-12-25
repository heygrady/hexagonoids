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
  const player = engine.state.players.get(PLAYER_ID)
  if (player == null) throw new Error('Expected a player')
  player.nextWaveCheckAt = Number.POSITIVE_INFINITY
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

/** What the right button does when it is held, for exactly a quarter turn. */
export function quarterTurnRight(engine: EngineInstance): void {
  const quarterTurnMs = (Math.PI / 2 / TURN_RATE) * 1000
  turnShip(getShip(engine), 1, quarterTurnMs, Number.POSITIVE_INFINITY)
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
