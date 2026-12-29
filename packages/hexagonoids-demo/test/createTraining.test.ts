import {
  getPackedPhenotype,
  GOAL_NAMES,
  INPUT_COUNT,
} from '@heygrady/hexagonoids-environment'
import {
  championExecutor,
  type Generation,
} from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { describe, expect, it, vi } from 'vite-plus/test'

import { SUPPORTED_ALGORITHMS } from '../src/algorithmSettings.js'
import { createTraining } from '../src/createTraining.js'

/** Short flights, so that a generation takes milliseconds. */
const quick = { populationSize: 8, games: 2, maxTicks: 60 }

describe('createTraining', () => {
  it.each(SUPPORTED_ALGORITHMS)(
    'trains %s to a network that can steer the ship',
    async (method) => {
      const onGeneration = vi.fn<(generation: Generation) => void>()
      const training = createTraining({
        ...quick,
        method,
        seed: 'test',
        onGeneration,
      })
      await training.evolve({ generations: 2 })

      const champion = onGeneration.mock.lastCall?.[0].champion
      if (champion == null) throw new Error('No generation finished')
      expect(champion.generation).toBe(2)
      const network = championExecutor(algorithms[method], champion)
      expect(getPackedPhenotype(network)?.version).toBe(1)
      expect(network.forward(new Array(INPUT_COUNT).fill(0.5))).toHaveLength(4)
    }
  )

  it.each(GOAL_NAMES)('trains a %s', async (goal) => {
    const training = createTraining({ ...quick, maxTicks: 400, goal })
    await training.evolve({ generations: 1 })
    expect(training.checkpoint?.champion.fitness).toBeGreaterThan(0)
  })

  it('scores more in a world with others than alone', async () => {
    // Alone there is no ship to shoot down.
    const fitness = async (alone: boolean) => {
      const training = createTraining({
        populationSize: 20,
        goal: 'hunter',
        games: 8,
        seed: 'company',
        maxTicks: 1800,
        alone,
      })
      // 5 generations let arena hunters adapt past the 90s FULL_TIME ramp and close-call replay gate.
      await training.evolve({ generations: 5 })
      return training.checkpoint?.champion.fitness ?? 0
    }
    expect(await fitness(false)).toBeGreaterThan(await fitness(true))
  })

  it('goes on from a saved run as if it had never stopped', async () => {
    const options = { ...quick, method: 'NEAT', seed: 'a' } as const
    const whole = createTraining(options)
    await whole.evolve({ generations: 4 })

    const first = createTraining(options)
    await first.evolve({ generations: 2 })
    const checkpoint = JSON.parse(JSON.stringify(first.checkpoint))
    const second = createTraining({ ...options, checkpoint })
    await second.evolve({ generations: 2 })

    expect(second.checkpoint).toEqual(whole.checkpoint)
  })

  it('defaults to 160 genomes with multi-species protection and balanced structural mutation', async () => {
    const training = createTraining({
      games: 4,
      maxTicks: 60,
      seed: 'forever-neat-defaults',
    })
    await training.evolve({ generations: 1 })
    const pop = training.checkpoint?.population as
      | {
          populationOptions?: {
            populationSize?: number
            speciesTarget?: number
            dropoffAge?: number
          }
          config?: {
            neat?: {
              addLinkProbability?: number
              removeLinkProbability?: number
              addNodeProbability?: number
              removeNodeProbability?: number
            }
          }
        }
      | undefined
    expect(pop?.populationOptions?.populationSize).toBe(160)
    expect(pop?.populationOptions?.speciesTarget).toBe(8)
    expect(pop?.populationOptions?.dropoffAge).toBe(40)
    expect(pop?.config?.neat?.addLinkProbability).toBe(0.1)
    expect(pop?.config?.neat?.removeLinkProbability).toBe(0.03)
    expect(pop?.config?.neat?.addNodeProbability).toBe(0.03)
    expect(pop?.config?.neat?.removeNodeProbability).toBe(0.01)
  })

  it('accepts initial sparringPilots and stays deterministic from the seed', async () => {
    const seedRun = createTraining({
      ...quick,
      method: 'NEAT',
      seed: 'hof-seed',
    })
    await seedRun.evolve({ generations: 1 })
    const saved = seedRun.checkpoint?.champion.genome
    if (saved == null) throw new Error('No champion genome')
    const neat = algorithms.NEAT
    const pilotGenome = neat.createGenome(
      neat.createConfig(saved.config as never),
      neat.createState(),
      saved.genomeOptions as never,
      saved.initConfig,
      saved.factoryOptions as never
    )

    const runWithSparring = async () => {
      const training = createTraining({
        ...quick,
        method: 'NEAT',
        seed: 'sparring-run',
        sparringPilots: [pilotGenome],
      })
      await training.evolve({ generations: 2 })
      return training.checkpoint
    }

    const a = await runWithSparring()
    const b = await runWithSparring()
    expect(a).toEqual(b)
    expect(a?.champion.generation).toBe(2)
  })
})
