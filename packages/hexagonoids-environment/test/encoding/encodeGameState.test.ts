import { unitPointToQuaternion } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { encodeGameState } from '../../src/encoding/encodeGameState.js'
import { INPUT_COUNT, INPUTS } from '../../src/encoding/layout.js'
import {
  flyFar,
  getShip,
  PLAYER_ID,
  press,
  putRock,
  startFlight,
} from '../helpers/flight.js'

const nothing = new Array<number>(INPUT_COUNT).fill(0)

describe('encodeGameState', () => {
  it('is all 0 except full burst for a still ship with nothing around', () => {
    const engine = startFlight('calm')
    const inputs = encodeGameState(engine.state, PLAYER_ID)
    expect(inputs).toHaveLength(INPUT_COUNT)
    const expected = [...nothing]
    expected[INPUTS.burst] = 1
    expect(inputs.map(Math.abs)).toEqual(expected)
  })

  it('is all 0 without a ship', () => {
    const engine = startFlight('dead')
    flyFar(engine)
    engine.state.ships.clear()
    expect(encodeGameState(engine.state, PLAYER_ID)).toEqual(nothing)
  })

  it('uses an old array again, and nothing of it stays', () => {
    const engine = startFlight('again')
    flyFar(engine)
    const old = [1, 2, 3]
    const inputs = encodeGameState(engine.state, PLAYER_ID, old)
    expect(inputs).toBe(old)
    expect(inputs).toEqual(encodeGameState(engine.state, PLAYER_ID))
  })

  it.each([
    { place: 'the north pole', x: 0.001, y: 1, z: 0 },
    { place: 'the south pole', x: 0, y: -1, z: -0.001 },
    { place: 'the 180 degree line', x: -1, y: 0, z: -0.001 },
  ])('gives numbers from -1 to 1 at $place', ({ x, y, z }) => {
    const engine = startFlight('edge')
    const q = unitPointToQuaternion(x, y, z)
    engine.handle.clearEntities()
    engine.handle.ensurePlayer(0, false)
    engine.handle.spawnShipAt(0, x, y, z, q.x, q.y, q.z, q.w, 0, 0, 0)
    engine.syncState()
    for (const side of [-0.1, 0.1]) {
      const length = Math.hypot(x + side, y, z + side)
      putRock(engine, {
        x: (x + side) / length,
        y: y / length,
        z: (z + side) / length,
      })
    }
    press(engine, { thrust: true }, 5)

    const inputs = encodeGameState(engine.state, PLAYER_ID)
    expect(inputs.filter((value) => value !== 0).length).toBeGreaterThan(5)
    for (const value of inputs) expect(Math.abs(value)).toBeLessThanOrEqual(1)
  })
})
