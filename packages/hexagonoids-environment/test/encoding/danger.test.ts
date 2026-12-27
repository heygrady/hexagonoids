import {
  type EngineInstance,
  type SpatialPoint,
  type Vector3,
} from '@heygrady/hexagonoids-engine'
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
  PLAYER_ID,
  press,
  putRock,
  SEEDS,
  shoot,
  startFlight,
  stop,
} from '../helpers/flight.js'

const ENEMY_ID = 'player-2'

function putBullet(
  engine: EngineInstance,
  point: SpatialPoint,
  angularVelocity: Vector3,
  playerId: string
) {
  engine.mutate((state) => {
    const id = `test-bullet-${state.bullets.size}`
    state.bullets.set(id, {
      id,
      orientation: getShip(engine).orientation,
      x: point.x,
      y: point.y,
      z: point.z,
      angularVelocity,
      firedAt: state.now,
      playerId,
      isFromAfar: false,
    })
  })
}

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

  it('includes an incoming enemy bullet in the right sector, rising toward 1 as impact nears', () => {
    const engine = startFlight('enemy-bullet')
    flyFar(engine)
    stop(engine)
    const ahead = shoot(engine)
    const toward = movementAhead(engine, -1)
    const ship = getShip(engine)

    putBullet(engine, along(ship, ahead, 0.25), toward, ENEMY_ID)
    const [farDanger, ...farMore] = entriesOf(look(engine).danger)
    expect(farMore).toEqual([])
    expect(farDanger?.direction === 3 || farDanger?.direction === 4).toBe(true)
    expect(farDanger?.value).toBeGreaterThan(0)

    engine.mutate((state) => state.bullets.clear())
    putBullet(engine, along(ship, ahead, 0.04), toward, ENEMY_ID)
    const [nearDanger, ...nearMore] = entriesOf(look(engine).danger)
    expect(nearMore).toEqual([])
    expect(nearDanger?.direction === 3 || nearDanger?.direction === 4).toBe(
      true
    )
    expect(nearDanger?.value).toBeGreaterThan(farDanger?.value ?? 0)
    expect(nearDanger?.value).toBeGreaterThan(0.9)
  })

  it('ignores the ship’s own bullets', () => {
    const engine = startFlight('own-bullet')
    flyFar(engine)
    stop(engine)
    const ahead = shoot(engine)
    const toward = movementAhead(engine, -1)
    putBullet(engine, along(getShip(engine), ahead, 0.1), toward, PLAYER_ID)
    expect(entriesOf(look(engine).danger)).toEqual([])
  })

  it('is 0 for an enemy bullet flying away', () => {
    const engine = startFlight('bullet-away')
    flyFar(engine)
    stop(engine)
    const ahead = shoot(engine)
    const away = movementAhead(engine, 1)
    putBullet(engine, along(getShip(engine), ahead, 0.1), away, ENEMY_ID)
    expect(entriesOf(look(engine).danger)).toEqual([])
  })
})
