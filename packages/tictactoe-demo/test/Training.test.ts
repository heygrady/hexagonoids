import {
  isPhenotypeLinkAction,
  type PhenotypeAction,
} from '@neat-evolution/core'
import { championExecutor } from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'
import { createInlineWorker } from '@neat-evolution/worker-runtime'
import { describe, expect, it, vi } from 'vite-plus/test'

import { createSession } from '../src/createSession.js'
import { Training } from '../src/index.js'
import { trainPopulation } from '../src/trainPopulation.js'

const names = Object.keys(algorithms) as AlgorithmName[]
const quick = { algorithm: 'NEAT', populations: 2, seed: 'test' } as const

describe('Training', { timeout: 60_000 }, () => {
  it.each(names)('trains %s to a network that plays', async (algorithm) => {
    const onGeneration = vi.fn()
    const training = new Training({
      ...quick,
      algorithm,
      populations: 1,
      onGeneration,
    })
    await training.evolve(2)

    expect(onGeneration.mock.calls).toEqual([[1], [2]])
    expect(training.generation).toBe(2)
    const { champion } = training
    if (champion === undefined) throw new Error('No champion')
    const network = championExecutor(algorithms[algorithm], champion)
    expect(network.forward(new Array(18).fill(0))).toHaveLength(9)
  })

  it('starts with every input linked to every output', async () => {
    const training = new Training({ ...quick, populations: 1 })
    await training.evolve(1)
    expect(training.champion?.genome.factoryOptions).toHaveProperty(
      'links.length',
      18 * 9
    )
  })

  it.each(['HyperNEAT', 'ES-HyperNEAT', 'DES-HyperNEAT'] as const)(
    'lets %s give a link a weight above and below 0',
    async (algorithm) => {
      const weights: number[] = []
      const session = createSession({
        algorithm,
        seed: 'signs',
        onGeneration: () => {
          for (const { genome } of session.population?.organismValues() ?? []) {
            const { actions } = algorithms[algorithm].createPhenotype(genome)
            const links = (actions as PhenotypeAction[]).filter(
              isPhenotypeLinkAction
            )
            weights.push(...links.map(([, , , weight]) => weight))
          }
        },
      })
      await session.evolve({ generations: 1 })
      expect(weights.some((weight) => weight > 0)).toBe(true)
      expect(weights.some((weight) => weight < 0)).toBe(true)
    }
  )

  it('gives every population its own luck, also with a random seed', async () => {
    const training = new Training({ algorithm: 'NEAT', populations: 2 })
    await training.evolve(1)
    const [first, second] = training.saved?.populations ?? []
    expect(first?.champion.genome).toBeDefined()
    expect(first?.champion.genome).not.toEqual(second?.champion.genome)
  })

  it('goes on from a saved training as if it had never stopped', async () => {
    const whole = new Training(quick)
    await whole.evolve(1)
    await whole.evolve(1)

    const first = new Training(quick)
    await first.evolve(1)
    const saved = structuredClone(first.saved)
    const second = new Training({ ...quick, seed: 'not used', saved })
    expect(second.ignored).toBeUndefined()
    expect(second.champion).toEqual(first.champion)
    await second.evolve(1)

    expect(second.saved).toEqual(whole.saved)
    expect(second.generation).toBe(2)
  })

  it('keeps the last champion when it is stopped', async () => {
    const training = new Training({
      ...quick,
      onGeneration: (generation) => {
        if (generation === 11) void training.stop()
      },
    })
    await training.evolve(50)

    expect(training.generation).toBe(10)
    expect(training.saved?.populations).toHaveLength(2)
    expect(training.champion).toBeDefined()
  })

  it('stops in the middle of a generation that never ends', async () => {
    const training = new Training({
      ...quick,
      createWorker: () =>
        createInlineWorker((handler) => {
          handler.register(trainPopulation, () => new Promise(() => {}))
          handler.ready()
        }),
    })
    const evolving = training.evolve(1)
    await training.stop()
    await evolving

    expect(training.saved).toBeUndefined()
  })

  it('starts fresh with something else from storage, and says why', async () => {
    const other = new Training({ ...quick, populations: 1 })
    await other.evolve(1)

    const reasonFor = (saved: unknown, algorithm: AlgorithmName = 'NEAT') => {
      const training = new Training({ ...quick, algorithm, saved })
      expect(training.champion).toBeUndefined()
      return training.ignored
    }
    expect(reasonFor(other.saved, 'HyperNEAT')).toContain('neat')
    expect(reasonFor('damaged')).toBe('It is not a training of this version.')
    expect(reasonFor(null)).toBeDefined()
    expect(reasonFor({ checkpoint: {}, ratings: {} })).toBeDefined()
    expect(reasonFor({ ...other.saved, populations: [{}] })).toBeDefined()
    expect(reasonFor({ ...other.saved, populations: [] })).toBeDefined()
    expect(reasonFor({ ...other.saved, champion: {} })).toBeDefined()

    // Older releases of neat-js saved networks without a version.
    const older = structuredClone(other.saved)
    Reflect.deleteProperty(older?.champion.genome ?? {}, 'version')
    expect(older).toBeDefined()
    expect(reasonFor(older)).toBeDefined()
  })
})
