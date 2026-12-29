import { MAX_DELTA } from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  engine: undefined as unknown,
  /** The world that the camera goes to. */
  chosen: { id: 'home' },
  move: (_milliseconds: number) => {},
}))

vi.mock('../../src/components/hexagonoids/engine/FrameProvider', () => ({
  onTick: (move: (milliseconds: number) => void) => {
    mocks.move = move
  },
  useFrame: () => ({ map: mocks }),
}))
vi.mock('../../src/components/hexagonoids/engine/EngineProvider', () => ({
  useEngine: () => mocks.engine,
}))

import { useGameLoop } from '../../src/components/hexagonoids/engine/useGameLoop'

it.each([
  ['the time that has passed', 16.67, 16.67],
  ['no more than the longest step after a stop', 200, MAX_DELTA],
])('moves the game on by %s', (_, passed, expected) => {
  const sim = WasmSimulation.create({ seed: 'loop', personId: 'player-1' })
  const tick = vi.fn()
  mocks.engine = { state: sim.state, rng: sim.rng, tick }
  const inputs = { left: true, right: false, thrust: false, fire: false }
  useGameLoop(inputs, 'player-1')

  mocks.move(passed)
  expect(tick).toHaveBeenCalledExactlyOnceWith({ 'player-1': inputs }, expected)
  sim.dispose()
})

it('stands still while the camera is at another world of the map', () => {
  const sim = WasmSimulation.create({ seed: 'loop', personId: 'player-1' })
  const tick = vi.fn()
  mocks.engine = { state: sim.state, rng: sim.rng, tick }
  const inputs = { left: false, right: false, thrust: false, fire: false }
  useGameLoop(inputs, 'player-1')
  mocks.chosen = { id: 'rust' }
  mocks.move(16)
  expect(tick).not.toHaveBeenCalled()
  mocks.chosen = { id: 'home' }
  mocks.move(16)
  expect(tick).toHaveBeenCalledOnce()
  sim.dispose()
})

it('gives each new ship of the arena the network that is picked for it', () => {
  const sim = WasmSimulation.create({ seed: 'loop', personId: 'player-1' })
  mocks.engine = sim
  const forward = vi.fn(() => [0, 0, 0, 0])
  const pickNetwork = vi.fn((_playerId: string) => ({
    forward,
    forwardBatch: () => [],
  }))
  const inputs = { left: false, right: false, thrust: false, fire: false }
  useGameLoop(inputs, 'player-1', pickNetwork)
  sim.startArena(3)

  const opponents = [...sim.state.players.values()].filter(
    ({ id }) => id !== 'player-1'
  )
  // They fly in within five seconds, and one step later they have a pilot.
  for (let time = 0; time < 5100; time += MAX_DELTA) mocks.move(MAX_DELTA)
  expect(opponents.every(({ alive }) => alive)).toBe(true)
  const picked = new Set(pickNetwork.mock.calls.map(([id]) => id))
  expect([...picked].sort()).toEqual(opponents.map(({ id }) => id))
  expect(forward).toHaveBeenCalled()
  sim.dispose()
})
