import {
  EARTH,
  MAX_SPEED,
  pointAround,
  RADIUS,
  type SpatialPoint,
  spawnShip,
  Vector3,
  type World,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import {
  entriesOf,
  flyFar,
  getShip,
  look,
  putRock,
  SEEDS,
  startFlight,
} from '../helpers/flight.js'

const WORLDS = [
  { name: 'Pluto', world: worldOf('pluto') },
  { name: 'the Moon', world: worldOf('moon') },
  { name: 'Jupiter', world: worldOf('jupiter') },
]

/**
 * What a ship sees of a rock and another ship. Both are the same number of steps away on every world, and the rock comes at the
 * ship as fast.
 */
function scene(seed: string, world: World, bearing: number) {
  const engine = startFlight(seed, world)
  const ship = getShip(engine)
  const at = (length: number, turn: number) =>
    pointAround(ship, turn, length / world.radius)
  ship.angularVelocity = Vector3.Zero()
  const vector = ({ x, y, z }: SpatialPoint) => new Vector3(x, y, z)
  const place = at(0.8, bearing)
  const towardsShip = Vector3.Cross(vector(place), vector(ship)).normalize()
  const speed = 0.8 * MAX_SPEED * world.stretch
  putRock(engine, place, towardsShip.scale(speed))
  spawnShip(engine.state, 'opponent-1', at(1.1, bearing + 2), engine.rng)
  return look(engine)
}

it.each(WORLDS)('looks on $name as on Earth', ({ world }) => {
  for (const [i, seed] of SEEDS.entries()) {
    const here = scene(seed, world, i)
    const there = scene(seed, EARTH, i)
    expect(here.rockSight.turn).toBeCloseTo(there.rockSight.turn, 1)
    expect(here.shipSight.turn).toBeCloseTo(there.shipSight.turn, 1)
    for (const kind of ['rocks', 'ships', 'danger'] as const) {
      for (const [direction, value] of here[kind].entries()) {
        // A small globe bends away sooner, and the sheet under the ship is flat.
        const expected = there[kind][direction] ?? 0
        expect(Math.abs(value - expected)).toBeLessThan(0.05)
      }
    }
  }
})

it.each(WORLDS)('gives the same speeds on $name', ({ world }) => {
  const engine = startFlight('speeds', world)
  flyFar(engine)
  const { right, ahead } = look(engine)
  expect(Math.hypot(right, ahead)).toBeCloseTo(
    (getShip(engine).angularVelocity.length() * world.radius) /
      (MAX_SPEED * RADIUS),
    5
  )
  expect(Math.hypot(right, ahead)).toBeLessThanOrEqual(1.0001)
})

it.each(WORLDS)('shows no ship on $name that is too far', ({ world }) => {
  const engine = startFlight('far', world)
  const ship = getShip(engine)
  const quarterOfEarth = (Math.PI / 2) * RADIUS
  for (const length of [quarterOfEarth * 1.05, Math.PI * world.radius]) {
    const point = pointAround(ship, 1, Math.min(3, length / world.radius))
    const other = spawnShip(engine.state, 'opponent-1', point, engine.rng)
    expect(entriesOf(look(engine).ships)).toEqual([])
    engine.state.ships.delete(other.id)
  }
})
