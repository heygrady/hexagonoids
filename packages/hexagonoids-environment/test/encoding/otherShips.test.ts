import {
  createGame,
  type EngineInstance,
  pointAround,
  type ShipState,
  type SpatialPoint,
  spawnShip,
  startOverseer,
  type Vector3,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import { INPUTS } from '../../src/encoding/layout.js'
import {
  along,
  crossingToTheRight,
  entriesOf,
  flyFar,
  getShip,
  look,
  movementAhead,
  PLAYER_ID,
  press,
  putRock,
  quarterTurnRight,
  SEEDS,
  shoot,
  startFlight,
  stop,
} from '../helpers/flight.js'

const OTHER_ID = 'opponent-1'

function putShip(
  engine: EngineInstance,
  point: SpatialPoint,
  movement?: Vector3
): ShipState {
  const ship = spawnShip(engine.state, OTHER_ID, point, engine.rng)
  if (movement !== undefined) ship.angularVelocity = movement
  return ship
}

describe('other ships', () => {
  it('are not there in a game alone, whatever the rocks do', () => {
    const engine = startFlight('alone')
    putRock(engine, shoot(engine))
    const { ships, shipSight } = look(engine)
    expect(entriesOf(ships)).toEqual([])
    expect(shipSight).toEqual({ turn: 0, onTarget: 0 })
  })

  it.each(SEEDS)('are where the ship turns to (seed %s)', (seed) => {
    const engine = startFlight(seed)
    flyFar(engine)
    stop(engine)
    const places = Array.from({ length: 4 }, () => {
      const place = shoot(engine)
      quarterTurnRight(engine)
      return place
    })
    const [ahead, right, behind, left] = places.map((place) => {
      const other = putShip(engine, place)
      const { turn } = look(engine).shipSight
      engine.mutate((state) => state.ships.delete(other.id))
      return turn
    })
    expect(ahead).toBeCloseTo(0, 5)
    expect(right).toBeCloseTo(0.5, 5)
    expect(Math.abs(behind ?? 0)).toBeCloseTo(1, 5)
    expect(left).toBeCloseTo(-0.5, 5)
  })

  it('are seen on the whole near half of the globe, nearer is more', () => {
    const engine = startFlight('far')
    const ship = getShip(engine)
    const ahead = shoot(engine)
    const closeness = [0.2, 0.6, 1, 1.5, 1.7].map((angle) => {
      const other = putShip(engine, along(ship, ahead, angle))
      const [seen] = entriesOf(look(engine).ships)
      engine.mutate((state) => state.ships.delete(other.id))
      return seen?.value ?? 0
    })
    expect(closeness[0]).toBeGreaterThan(0.8)
    expect(closeness[3]).toBeGreaterThan(0)
    expect(closeness[3]).toBeLessThan(0.1)
    expect(closeness[4]).toBe(0)
    expect(closeness).toEqual([...closeness].sort((a, b) => b - a))
  })

  it('show the nearest one of each direction', () => {
    const engine = startFlight('two')
    const ship = getShip(engine)
    const ahead = shoot(engine)
    // Straight ahead is the border of two directions. A small turn takes it to one side.
    press(engine, { left: true }, 3)
    putShip(engine, along(ship, ahead, 0.3))
    const near = entriesOf(look(engine).ships)
    expect(near).toHaveLength(1)
    putShip(engine, along(ship, ahead, 0.9))
    expect(entriesOf(look(engine).ships)).toEqual(near)
  })

  it('are led like rocks, and are a danger when they come', () => {
    const engine = startFlight('moving')
    const place = along(getShip(engine), shoot(engine), 0.25)
    const crossing = crossingToTheRight(engine, 0.2)
    const coming = movementAhead(engine, -0.2)

    const other = putShip(engine, place, crossing)
    expect(look(engine).shipSight.turn).toBeGreaterThan(0.02)
    expect(entriesOf(look(engine).danger)).toEqual([])
    other.angularVelocity = coming
    expect(look(engine).shipSight.turn).toBeCloseTo(0, 5)
    expect(entriesOf(look(engine).danger)).toHaveLength(1)
  })

  it('are left out while they blink, because nothing can hit them', () => {
    const engine = startFlight('safe')
    putShip(engine, shoot(engine))
    const { state } = engine
    const [me] = state.players.values()
    if (me == null) throw new Error('Expected a player')
    state.players.set(OTHER_ID, {
      ...me,
      id: OTHER_ID,
      regeneratedAt: state.now,
    })
    expect(entriesOf(look(engine).ships)).toEqual([])
    state.now += 2000
    expect(entriesOf(look(engine).ships)).toHaveLength(1)
  })

  it('do not include the overseer, wherever that ship is', () => {
    const engine = createGame({ seed: 'overseer' })
    const { state, rng } = engine
    startOverseer(state, PLAYER_ID, 3, rng)
    for (let ms = 0; ms < 9000; ms += 33) {
      engine.tick({}, 33, { verifyCollision: () => false })
    }
    const pilot = state.ships.get(state.players.get(OTHER_ID)?.shipId ?? '')
    const overseer = getShip(engine)
    if (pilot === undefined) throw new Error('No pilot')
    const seen = Array.from({ length: 8 }, (_, i) => {
      Object.assign(overseer, pointAround(pilot, i, 0.1))
      return encodeGameState(state, OTHER_ID)
    })
    for (const inputs of seen) expect(inputs).toEqual(seen[0])

    // Anybody else in that place is seen.
    state.mode = 'arena'
    expect(encodeGameState(state, OTHER_ID)).not.toEqual(seen[0])
  })

  it('reports threatAim when a visible enemy ship aims its nose at us within gun range', () => {
    const engine = startFlight('threat-aim')
    flyFar(engine)
    stop(engine)
    const me = getShip(engine)
    const place = along(me, shoot(engine), 0.12)
    const enemy = putShip(engine, place)
    // Turn enemy toward us (same orientation frame as me, opposite heading).
    enemy.orientation = me.orientation
    enemy.yaw = me.yaw + Math.PI
    const aimed = encodeGameState(engine.state, PLAYER_ID)
    expect(aimed[INPUTS.threatAim]).toBeGreaterThan(0.9)

    // Turn enemy 90 degrees away: threatAim drops to 0.
    enemy.yaw = me.yaw + Math.PI / 2
    const away = encodeGameState(engine.state, PLAYER_ID)
    expect(away[INPUTS.threatAim]).toBe(0)
  })
})
