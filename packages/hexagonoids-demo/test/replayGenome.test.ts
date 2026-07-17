import type { StaticExecutor } from '@neat-evolution/executor'
import { describe, expect, it } from 'vitest'

import { createReplayController } from '../src/features/training/replayGenome.js'

describe('createReplayController', () => {
  it('exposes only policy outputs when a saved actor-critic value head exists', () => {
    const executor: StaticExecutor = {
      forward: () => [0, 1, 0, 1, 0.1, 0.2, 0.3, 100],
      forwardBatch: (inputs) =>
        inputs.map(() => [0, 1, 0, 1, 0.1, 0.2, 0.3, 100]),
    }
    const controller = createReplayController(executor, {
      actionLayout: 'grouped-categorical',
      actionOutputCount: 7,
      actionFactorSizes: [2, 2, 3],
      valueOutputIndex: 7,
    })

    expect(Array.from(controller.act(new Float64Array()))).toEqual([
      0, 1, 0, 1, 0.1, 0.2, 0.3,
    ])
  })
})
