import { INPUT_COUNT } from '@heygrady/hexagonoids-environment'
import {
  championExecutor,
  type Generation,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { describe, expect, it, vi } from 'vite-plus/test'

import {
  DEFAULT_TRAINING_METHOD,
  plainNEATMutation,
  SUPPORTED_ALGORITHMS,
} from '../src/algorithmSettings.js'
import { createTraining } from '../src/createTraining.js'
import { defaultProfile } from '../src/features/profiles/index.js'

/** Short games, so that a generation takes milliseconds. */
const quick = {
  populationSize: 8,
  maxTicks: 60,
  curriculumEnabled: false,
  evaluationSeedsPerOrganism: 2,
}

describe('createTraining', () => {
  it('trains HyperNEAT by default', () => {
    expect(DEFAULT_TRAINING_METHOD).toBe('HyperNEAT')
    expect(defaultProfile.config?.method).toBe(DEFAULT_TRAINING_METHOD)
  })

  it('lets one new plain NEAT link press a button', () => {
    const { initialLinkWeightSize } = plainNEATMutation
    const strongestOutput = 1 / (1 + Math.exp(-initialLinkWeightSize))
    expect(strongestOutput).toBeGreaterThan(0.75)
  })

  it.each(SUPPORTED_ALGORITHMS)(
    'trains %s to a network that can steer the ship',
    async (method) => {
      const onGeneration = vi.fn<(generation: Generation) => void>()
      const training = createTraining({
        profile: { ...quick, method },
        seed: 'test',
        onGeneration,
      })
      await training.evolve({ generations: 2 })

      const champion = onGeneration.mock.lastCall?.[0].champion
      if (champion == null) throw new Error('No generation finished')
      expect(champion.generation).toBe(2)
      const network = championExecutor(algorithms[method], champion)
      expect(network.forward(new Array(INPUT_COUNT).fill(0.5))).toHaveLength(4)
    }
  )

  it('goes on from a saved run as if it had never stopped', async () => {
    const options = {
      profile: { ...quick, method: 'NEAT' },
      seed: 'a',
    } as const
    const whole = createTraining(options)
    await whole.evolve({ generations: 4 })

    const first = createTraining(options)
    await first.evolve({ generations: 2 })
    const checkpoint = JSON.parse(JSON.stringify(first.checkpoint))
    const second = createTraining({ ...options, checkpoint })
    await second.evolve({ generations: 2 })

    expect(second.checkpoint).toEqual(whole.checkpoint)
  })
})
