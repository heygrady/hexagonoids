import {
  createReactiveEngine,
  type ReactiveEngine,
} from '@heygrady/hexagonoids-engine/solid'
import { createRoot } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

let onFrame = () => {}
let frameMs = 0
let game: ReactiveEngine
const onGenerationBest = vi.fn()

vi.mock('../../src/components/solid-babylon/hooks/useScene', () => ({
  useScene: () => ({
    getEngine: () => ({ getDeltaTime: () => frameMs }),
    getTransformNodeByName: () => null,
    onBeforeRenderObservable: {
      add: (frame: () => void) => {
        onFrame = frame
      },
      remove: () => {},
    },
  }),
}))

vi.mock('@heygrady/hexagonoids-engine/solid', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@heygrady/hexagonoids-engine/solid')
  >()),
  useGameState: () => game,
}))

vi.mock('../../src/components/hexagonoids/modes/AppModeProvider', () => ({
  useAppMode: () => new Proxy({}, { get: () => () => {} }),
}))

// Training needs web workers. The test hands over an agent that never presses a button.
vi.mock(
  '../../src/components/hexagonoids/modes/training/createObserveTrainingAdapter',
  () => ({
    createObserveTrainingAdapter: () => ({
      start: async () => {},
      stop: async () => {},
      onStatus: () => () => {},
      onGenerationBest: (callback: (event: unknown) => void) => {
        onGenerationBest.mockImplementation(callback)
        return () => {}
      },
    }),
    organismToExecutor: () => ({ forward: () => [0, 0, 0, 0] }),
  })
)

import { ObserveController } from '../../src/components/hexagonoids/modes/ObserveController'

let dispose = () => {}

afterEach(() => {
  dispose()
  vi.restoreAllMocks()
})

describe('ObserveController', () => {
  it('lets the newest agent fly when the game of the last one is over', () => {
    frameMs = 1000 / 30
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const flying = () =>
      log.mock.calls
        .map(([line]) => /switch generation=(\d+)/.exec(String(line))?.[1])
        .findLast((generation) => generation != null)
    createRoot((disposeRoot) => {
      dispose = disposeRoot
      game = createReactiveEngine({ mode: 'single' }, {})
      ObserveController()
    })
    onFrame()
    expect(flying()).toBeUndefined()

    onGenerationBest({ generation: 1, fitness: 1, organism: {} })
    expect(flying()).toBe('1')
    onGenerationBest({ generation: 2, fitness: 1, organism: {} })
    onGenerationBest({ generation: 3, fitness: 1, organism: {} })
    onFrame()
    expect(flying()).toBe('1')

    for (let i = 0; i < 100_000 && flying() === '1'; i++) onFrame()
    expect(flying()).toBe('3')
  })
})
