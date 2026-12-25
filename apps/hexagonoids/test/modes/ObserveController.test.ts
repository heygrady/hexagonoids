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

vi.mock('../../src/components/hexagonoids/engine/useInputBridge', () => ({
  useInputs: () => ({ reset: () => {} }),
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
  window.history.replaceState({}, '', '/')
})

/** Plays one curriculum exercise, and gives back how much game time it took. */
const playExercise = (framesPerSecond: number) => {
  frameMs = 1000 / framesPerSecond
  window.history.replaceState({}, '', '/?playback=curriculum&curriculum=0')
  vi.spyOn(console, 'log').mockImplementation(() => {})
  createRoot((disposeRoot) => {
    dispose = disposeRoot
    game = createReactiveEngine({ mode: 'single' }, {})
    ObserveController()
  })
  onGenerationBest({ generation: 1, fitness: 1, organism: {} })
  const startedAt = game.state.now
  for (let i = 0; i < 100_000 && game.state.endedAt == null; i++) onFrame()
  return (game.state.endedAt ?? Number.NaN) - startedAt
}

describe('ObserveController', () => {
  it('gives an exercise the same time at every frame rate', () => {
    const atTrainingSpeed = playExercise(1000 / 33)
    expect(atTrainingSpeed).toBeGreaterThan(1000)
    for (const framesPerSecond of [30, 60, 144]) {
      const time = playExercise(framesPerSecond)
      expect(Math.abs(time - atTrainingSpeed)).toBeLessThanOrEqual(
        1000 / framesPerSecond
      )
    }
  })
})
