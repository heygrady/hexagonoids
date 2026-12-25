import { championExecutor } from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'
import { describe, expect, it, vi } from 'vite-plus/test'

import { createTraining, type TrainingOptions } from '../src/index.js'

/** Few and short games, so that a generation takes milliseconds. */
const quick = {
  seed: 'test',
  population: { populationSize: 10 },
  environment: {
    gauntletOpponents: [{ opponent: 'sleeperAI', numGames: 1, weight: 1 }],
  },
  strategy: { numSeedTournaments: 1 },
} satisfies Partial<TrainingOptions>

const names = Object.keys(algorithms) as AlgorithmName[]

// DES-HyperNEAT can grow large networks within two generations, and then takes many seconds.
describe('createTraining', { timeout: 60_000 }, () => {
  it.each(names)('trains %s to a network that plays', async (algorithm) => {
    const onGeneration = vi.fn()
    const training = createTraining({ ...quick, algorithm, onGeneration })
    expect(await training.evolve({ generations: 2 })).toBe('finished')

    const [generation, rating] = onGeneration.mock.lastCall ?? []
    expect(generation.number).toBe(2)
    expect(rating).toEqual({
      rating: expect.any(Number),
      rd: expect.any(Number),
      vol: expect.any(Number),
    })
    const network = championExecutor(algorithms[algorithm], generation.champion)
    expect(network.forward(new Array(18).fill(0))).toHaveLength(9)
  })

  it('goes on from a saved run as if it had never stopped', async () => {
    const algorithm = 'HyperNEAT'
    const whole = createTraining({ ...quick, algorithm })
    await whole.evolve({ generations: 5 })

    const first = createTraining({ ...quick, algorithm })
    await first.evolve({ generations: 2 })
    const checkpoint = JSON.parse(JSON.stringify(first.checkpoint))
    const second = createTraining({
      ...quick,
      algorithm,
      checkpoint,
      seed: 'not used',
    })
    await second.evolve({ generations: 3 })

    expect(second.ignoredCheckpoint).toBeUndefined()
    expect(second.checkpoint).toEqual(whole.checkpoint)
  })

  it('starts fresh with what an earlier version saved', async () => {
    const training = createTraining({
      ...quick,
      algorithm: 'NEAT',
      checkpoint: { organisms: [], species: [], factoryOptions: {} },
    })
    expect(training.ignoredCheckpoint?.reason).toBe('damaged')
    expect(await training.evolve({ generations: 1 })).toBe('finished')
  })
})
