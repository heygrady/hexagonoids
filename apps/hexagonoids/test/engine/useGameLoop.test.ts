import { createGame, MAX_DELTA } from '@heygrady/hexagonoids-engine'
import { expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  engine: undefined as unknown,
  move: (_milliseconds: number) => {},
}))

vi.mock('../../src/components/hexagonoids/engine/FrameProvider', () => ({
  onTick: (move: (milliseconds: number) => void) => {
    mocks.move = move
  },
}))
vi.mock('../../src/components/hexagonoids/engine/EngineProvider', () => ({
  useEngine: () => mocks.engine,
}))

import { useGameLoop } from '../../src/components/hexagonoids/engine/useGameLoop'

it.each([
  ['the time that has passed', 16.67, 16.67],
  ['no more than the longest step after a stop', 200, MAX_DELTA],
])('moves the game on by %s', (_, passed, expected) => {
  const tick = vi.fn()
  mocks.engine = { ...createGame({ seed: 'loop' }), tick }
  const inputs = { left: true, right: false, thrust: false, fire: false }
  useGameLoop(inputs, 'player-1')

  mocks.move(passed)
  expect(tick).toHaveBeenCalledExactlyOnceWith({ 'player-1': inputs }, expected)
})
