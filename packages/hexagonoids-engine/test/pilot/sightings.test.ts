import { expect, it } from 'vite-plus/test'
import { lookAround } from '../../src/features/pilot/sightings.js'
import {
  defaultGameState,
  defaultRockState,
  defaultShipState,
  type GameState,
  HOME,
  pointAround,
  ROCK_LARGE_SIZE,
  type RockState,
  type ShipState,
  unitPointToQuaternion,
  Vector3,
} from '../../src/index.js'

it('leaves out rocks that cannot come here in time', () => {
  const shipPos = { x: 0, y: 1, z: 0 }
  const ship: ShipState = {
    ...defaultShipState,
    id: 's1',
    playerId: 'p',
    orientation: unitPointToQuaternion(shipPos.x, shipPos.y, shipPos.z),
    x: shipPos.x,
    y: shipPos.y,
    z: shipPos.z,
    angularVelocity: Vector3.Zero(),
  }
  let nextId = 0
  const rockAt = (distance: number): RockState => {
    const pt = pointAround(ship, 1, distance)
    return {
      ...defaultRockState,
      id: `r${nextId++}`,
      orientation: unitPointToQuaternion(pt.x, pt.y, pt.z),
      x: pt.x,
      y: pt.y,
      z: pt.z,
      angularVelocity: Vector3.Zero(),
      size: ROCK_LARGE_SIZE,
    }
  }
  const farthest = (64 / 180) * Math.PI
  const near = rockAt(farthest - 0.01)
  const mid = rockAt(farthest + 0.01)
  const far = rockAt(Math.PI)
  const state: GameState = {
    ...defaultGameState,
    world: HOME,
    ships: new Map([[ship.id, ship]]),
    rocks: new Map([
      [near.id, near],
      [mid.id, mid],
      [far.id, far],
    ]),
    bullets: new Map(),
    players: new Map(),
    rounds: [],
  }
  expect(lookAround(state, ship).map(({ id }) => id)).toEqual([near.id])
})
