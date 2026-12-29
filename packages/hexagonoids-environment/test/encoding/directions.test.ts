import { getShipAxes, MAX_SPEED } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  createSighting,
  sight,
  type Sighting,
} from '../../src/encoding/sightings.js'
import {
  DT_MS,
  entriesOf,
  flyFar,
  getShip,
  look,
  press,
  putRock,
  quarterTurnRight,
  SEEDS,
  shoot,
  startFlight,
  stop,
} from '../helpers/flight.js'

const FLIGHTS = [
  { when: 'before a flight', fly: () => {} },
  { when: 'after a long flight', fly: flyFar },
]

describe.each(FLIGHTS)('the direction of a rock, $when', ({ fly }) => {
  it.each(SEEDS)('is right all around the ship (seed %s)', (seed) => {
    const engine = startFlight(seed)
    fly(engine)
    stop(engine)

    // One shot each way. The ship ends as it started, after a whole turn.
    const places = Array.from({ length: 4 }, () => {
      const place = shoot(engine)
      quarterTurnRight(engine)
      return place
    })
    const seen = places.map((place) => {
      putRock(engine, place)
      const { rockSight, rocks } = look(engine)
      engine.handle.clearRocks()
      engine.syncState()
      return { turn: rockSight.turn, rocks: entriesOf(rocks) }
    })
    const [ahead, right, behind, left] = seen
    expect(ahead?.turn).toBeCloseTo(0, 5)
    expect(right?.turn).toBeCloseTo(0.5, 5)
    expect(Math.abs(behind?.turn ?? 0)).toBeCloseTo(1, 5)
    expect(left?.turn).toBeCloseTo(-0.5, 5)

    // Each place is on the border of two of the eight directions.
    const borders = [
      [3, 4],
      [5, 6],
      [7, 0],
      [1, 2],
    ]
    for (const [i, { rocks }] of seen.entries()) {
      expect(rocks).toHaveLength(1)
      expect(borders[i]).toContain(rocks[0]?.direction)
      expect(rocks[0]?.value).toBeGreaterThan(0.1)
      expect(rocks[0]?.value).toBeLessThan(1)
    }
  })

  it.each([
    { button: 'right', side: 1, direction: 4 },
    { button: 'left', side: -1, direction: 3 },
  ])('is $button for a rock that the $button button turns toward', (row) => {
    const engine = startFlight('buttons')
    fly(engine)
    stop(engine)
    const ship = getShip(engine)
    const yaw = ship.yaw
    press(engine, { [row.button]: true }, 5)
    const place = shoot(engine)
    engine.setShipYaw(ship.id, yaw)
    putRock(engine, place)

    const { rockSight, rocks } = look(engine)
    expect(rockSight.turn * row.side).toBeGreaterThan(0.01)
    expect(rockSight.turn * row.side).toBeLessThan(0.25)
    expect(entriesOf(rocks)[0]?.direction).toBe(row.direction)
  })
})

describe.each(FLIGHTS)('speeds, $when', ({ fly }) => {
  it.each(SEEDS)('a ship under thrust moves ahead (seed %s)', (seed) => {
    const engine = startFlight(seed)
    fly(engine)
    stop(engine)
    press(engine, { thrust: true }, 30)

    // The speed it has, from the ground it covers in one tick.
    const ship = getShip(engine)
    const { x, y, z } = ship
    const { right, ahead } = look(engine)
    press(engine, {})
    const moved = Math.hypot(ship.x - x, ship.y - y, ship.z - z)
    const speed = moved / (DT_MS / 1000) / MAX_SPEED

    expect(right).toBeCloseTo(0, 5)
    expect(ahead).toBeGreaterThan(0.3)
    expect(ahead).toBeCloseTo(speed, 1)
  })

  it('a ship that turns right while it drifts moves to its left', () => {
    const engine = startFlight('drift')
    fly(engine)
    stop(engine)
    press(engine, { thrust: true }, 30)
    const { ahead } = look(engine)
    quarterTurnRight(engine)

    const after = look(engine)
    expect(after.right).toBeCloseTo(-ahead, 5)
    expect(after.ahead).toBeCloseTo(0, 5)
  })

  it.each(SEEDS)('a rock beside a moving ship (seed %s)', (seed) => {
    const engine = startFlight(seed)
    fly(engine)
    stop(engine)
    quarterTurnRight(engine)
    const place = shoot(engine)
    press(engine, { thrust: true, left: true }, 10)
    const rock = putRock(engine, place)

    // Where the rock is on the sheet under the ship, before and after a tick in which the ship does not turn.
    const watch = (): Sighting => {
      const ship = getShip(engine)
      return sight(rock, 0, ship, getShipAxes(ship), 1, createSighting())
    }
    const before = watch()
    press(engine, {})
    const after = watch()
    const seconds = DT_MS / 1000
    expect(after.speedRight).toBeCloseTo(
      (after.right - before.right) / seconds,
      2
    )
    expect(after.speedAhead).toBeCloseTo(
      (after.ahead - before.ahead) / seconds,
      2
    )
  })
})
