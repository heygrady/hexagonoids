import {
  createRulePilot,
  HOME,
  MAX_SPEED,
  RADIUS,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import type { CloseCall } from '../../src/evaluation/dodging.js'
import { createFlightRecorder } from '../../src/evaluation/flightRecorder.js'
import {
  type CreatePilot,
  flyTogether,
} from '../../src/evaluation/flyTogether.js'
import { push } from '../../src/evaluation/push.js'
import { HexagonoidsEnvironment } from '../../src/HexagonoidsEnvironment.js'
import {
  setAcceleratedRunner,
  tryAutoLoadNodeRunner,
} from '../../src/native/registry.js'
import { WasmSimulation } from '../../src/native/wasmSimulation.js'

const DT = 33
const ME = 'player-1'
const keys = { left: false, right: false, thrust: false, fire: false }
const nothing: CreatePilot = () => ({ fly: () => keys })
const ruleBased: CreatePilot = ({ rng }) => createRulePilot(rng)

const WORLDS = [
  { name: 'Ultima', world: worldOf('ultima') },
  { name: 'Home', world: HOME },
  { name: 'Magnus', world: worldOf('magnus') },
]

describe.each(WORLDS)('a flight on $name', ({ world }) => {
  /** A ship that has just been pushed. */
  const start = (on = world) => {
    const sim = WasmSimulation.create({
      seed: 'push',
      world: on,
      personId: ME,
    })
    sim.startArena(0)
    sim.handle.clearRocks()
    sim.handle.setRockSupply(false)
    sim.syncState()
    const { state } = sim
    const player = state.players.get(ME)
    const ship = state.ships.get(player?.shipId ?? '')
    if (player === undefined || ship === undefined) throw new Error('No ship')
    push(ship, on, 1, createRNG('push'))
    sim.setShipVelocity(
      ship.id,
      ship.angularVelocity.x,
      ship.angularVelocity.y,
      ship.angularVelocity.z
    )
    return { sim, ship, recorder: createFlightRecorder(state, player, DT) }
  }

  it('starts with the same speed over the ground', () => {
    const a = start()
    const b = start(HOME)
    const speed = a.ship.angularVelocity.length() * world.radius
    const onEarth = b.ship.angularVelocity.length() * RADIUS
    a.sim.dispose()
    b.sim.dispose()
    expect(onEarth).toBeGreaterThan(0)
    expect(speed).toBeCloseTo(onEarth, 9)
  })

  it('counts speeds and ways over the ground', () => {
    const { sim, ship, recorder } = start()
    try {
      const share = ship.angularVelocity.length() / (MAX_SPEED * world.stretch)
      recorder.beforeStep(keys)
      recorder.hit(50)
      sim.tick({ [ME]: keys }, DT)
      recorder.afterStep()
      const [hit] = recorder.metrics.hits
      expect(hit?.speed).toBeCloseTo(share, 9)
      const way = ship.angularVelocity.length() * world.radius * (DT / 1000)
      expect(recorder.metrics.distanceTraveled).toBeCloseTo(way, 9)
    } finally {
      sim.dispose()
    }
  })

  it('has close calls with the rocks that are as near as on Home', () => {
    const calls: CloseCall[] = []
    flyTogether(Array(6).fill(nothing), 4, 'calls', {
      world,
      onCloseCall: (call) => calls.push(call),
    })
    expect(calls.length).toBeGreaterThan(3)
    for (const { playerId, snapshot } of calls) {
      const sim = WasmSimulation.fromSnapshot(snapshot)
      try {
        const { players, rocks, ships } = sim.state
        expect(sim.state.world).toBe(world)
        const ship = ships.get(players.get(playerId)?.shipId ?? '')
        if (ship === undefined) throw new Error('No ship')
        for (const { x, y, z } of rocks.values()) {
          const angle = Math.acos(x * ship.x + y * ship.y + z * ship.z)
          expect(angle).toBeLessThan((Math.PI / 6) * world.stretch + 1e-9)
        }
      } finally {
        sim.dispose()
      }
    }
  })

  it('has as many opponents as its arena', () => {
    let most = 0
    const count: CreatePilot = () => ({
      fly: ({ ships }) => {
        most = Math.max(most, ships.size - 1)
        return keys
      },
    })
    flyTogether(Array(20).fill(count), 2, 'seats', { world, globeRocks: 32 })
    expect(most).toBe(Math.min(14, Math.round((14 * world.radius) / 5)))
  })

  it('is worth as much for a pilot who can fly', () => {
    const flights = flyTogether([ruleBased, ruleBased], 12, 'worth', { world })
    const speeds = flights
      .flat()
      .flatMap(({ hits }) => hits.map((h) => h.speed))
    const mean = speeds.reduce((sum, x) => sum + x, 0) / speeds.length
    expect(mean).toBeGreaterThan(0.1)
    expect(mean).toBeLessThan(0.8)
  })
})

it('an environment has its world, also in a worker', () => {
  setAcceleratedRunner(null)
  try {
    const outputs = [1, 1, 0, 1]
    const network = {
      forward: () => outputs,
      forwardBatch: (batch: unknown[]) => batch.map(() => outputs),
    }
    const score = (world?: 'ultima' | 'home') => {
      const environment = new HexagonoidsEnvironment({ games: 2, world })
      const again = new HexagonoidsEnvironment(environment.toFactoryOptions())
      const context = { rng: createRNG('world') }
      return again.evaluateGroup([network, network], context)
    }
    expect(score('home')).toEqual(score())
    expect(score('ultima')).not.toEqual(score())
  } finally {
    tryAutoLoadNodeRunner('auto')
  }
})
