import { describe, expect, it } from 'vite-plus/test'

import {
  along,
  crossingToTheRight,
  DT_MS,
  entriesOf,
  flyFar,
  getShip,
  look,
  movementAhead,
  press,
  putRock,
  SEEDS,
  shoot,
  startFlight,
  stop,
} from '../helpers/flight.js'

/** A game with a rock ahead that flies at the ship. */
function sendRock(seed: string, share = 0.2) {
  const engine = startFlight(seed)
  flyFar(engine)
  stop(engine)
  const place = shoot(engine)
  putRock(engine, place, movementAhead(engine, -share))
  return engine
}

describe('danger', () => {
  it('is 0 for a rock that stands still', () => {
    const engine = startFlight('calm')
    putRock(engine, shoot(engine))
    expect(entriesOf(look(engine).danger)).toEqual([])
  })

  it.each(SEEDS)('says how soon a rock hits (seed %s)', (seed) => {
    const engine = sendRock(seed)
    const ship = getShip(engine)
    const seen: number[] = []
    while (engine.state.ships.has(ship.id) && seen.length < 200) {
      seen.push(Math.max(...look(engine).danger))
      press(engine, {})
    }
    expect(seen.length).toBeGreaterThan(10)
    expect(seen.length).toBeLessThan(200)
    expect(seen.at(-1)).toBeGreaterThan(0.9)

    // It says so a little early, because it leaves some room around the ship.
    const seconds = (seen.length * DT_MS) / 1000
    const said = 3 * (1 - (seen[0] ?? 0))
    expect(said).toBeLessThan(seconds)
    expect(said).toBeGreaterThan(seconds - 0.7)
  })

  it('is 0 for a rock that flies away', () => {
    expect(entriesOf(look(sendRock('away', -0.2)).danger)).toEqual([])
  })

  it('is 0 for a rock that passes far ahead', () => {
    const engine = startFlight('passing')
    const place = along(getShip(engine), shoot(engine), 0.4)
    putRock(engine, place, crossingToTheRight(engine, 0.2))
    expect(entriesOf(look(engine).danger)).toEqual([])
  })

  it('comes from the direction that the rock is in', () => {
    const engine = sendRock('where')
    // The rock was ahead. After the turn it is to the right.
    press(engine, { left: true }, 6)
    const [danger, ...more] = entriesOf(look(engine).danger)
    expect(more).toEqual([])
    expect(danger?.direction).toBeGreaterThanOrEqual(4)
  })
})
