import type { EngineInstance } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { captureSnapshot } from '../../src/scenarios/captureSnapshot.js'
import {
  decodeScenarioBankDocument,
  encodeScenarioBankDocument,
} from '../../src/scenarios/codec.js'
import { restoreSnapshot } from '../../src/scenarios/restoreSnapshot.js'
import type { ScenarioSnapshot } from '../../src/scenarios/types.js'
import {
  flyFar,
  getShip,
  PLAYER_ID,
  press,
  SEEDS,
  shoot,
  startFlight,
  stop,
} from '../helpers/flight.js'

function throughTheFile(snapshot: ScenarioSnapshot): ScenarioSnapshot {
  const file = JSON.stringify(encodeScenarioBankDocument([snapshot]))
  const [read] = decodeScenarioBankDocument(JSON.parse(file))
  if (read == null) throw new Error('Expected a scenario')
  return read
}

/** How far apart the same shot lands in two games, in degrees. */
function shotsApart(a: EngineInstance, b: EngineInstance): number {
  stop(a)
  stop(b)
  const [p, q] = [shoot(a), shoot(b)]
  const away = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)
  const ship = getShip(a)
  const reach = Math.hypot(p.x - ship.x, p.y - ship.y, p.z - ship.z)
  return (Math.atan2(away, reach) * 180) / Math.PI
}

describe.each([
  { how: 'saved and restored', save: (s: ScenarioSnapshot) => s, within: 1e-4 },
  { how: 'written to the bank and read', save: throughTheFile, within: 0.1 },
])('a ship that has flown, $how', ({ save, within }) => {
  it.each(SEEDS)('points the same way (seed %s)', (seed) => {
    const engine = startFlight(seed)
    flyFar(engine)
    const restored = restoreSnapshot(
      save(captureSnapshot(engine.state, PLAYER_ID))
    )
    expect(shotsApart(engine, restored)).toBeLessThan(within)
  })

  it('flies on the same way', () => {
    const engine = startFlight('onward')
    flyFar(engine)
    const restored = restoreSnapshot(
      save(captureSnapshot(engine.state, PLAYER_ID))
    )
    for (const game of [engine, restored]) {
      press(game, { thrust: true, right: true }, 10)
      press(game, { thrust: true }, 30)
    }
    const [a, b] = [getShip(engine), getShip(restored)]
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(2e-3)
  })
})
