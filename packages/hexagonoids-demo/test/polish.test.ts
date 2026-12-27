import {
  getPackedPhenotype,
  INPUT_COUNT,
} from '@heygrady/hexagonoids-environment'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { describe, expect, it } from 'vite-plus/test'

import { createTraining } from '../src/createTraining.js'
import {
  extractLinkWeights,
  type OptimizerName,
  polishChampion,
} from '../src/polish.js'

describe('polishChampion', () => {
  it('polishes a CPPN champion with SNES deterministically and resumes from state', async () => {
    const training = createTraining({
      method: 'CPPN',
      goal: 'hunter',
      populationSize: 8,
      games: 2,
      maxTicks: 60,
      seed: 'polish-base',
    })
    await training.evolve({ generations: 1 })
    const base = training.checkpoint?.champion
    if (base == null) throw new Error('Expected base champion')

    const baseWeights = extractLinkWeights(base)
    expect(baseWeights.length).toBeGreaterThan(0)

    const options = {
      optimizer: 'SNES' as const,
      goal: 'hunter' as const,
      populationSize: 4,
      worldSize: 4,
      games: 2,
      rounds: 1,
      maxTicks: 40,
      steps: 2,
      seed: 'snes-det',
    }

    const first = polishChampion(base, options)
    const second = polishChampion(base, options)

    expect(first.steps).toBe(2)
    expect(first.champion.generation).toBe(base.generation + 2)
    expect(extractLinkWeights(first.champion)).toEqual(
      extractLinkWeights(second.champion)
    )
    expect(first.state).toEqual(second.state)

    // Resumed state advances cleanly and produces a valid packedPhenotype v1 executor
    const resumed = polishChampion(first.champion, {
      ...options,
      state: first.state,
      steps: 1,
    })
    expect(resumed.state.step).toBe(3)

    const executor = championExecutor(algorithms.CPPN, resumed.champion)
    expect(getPackedPhenotype(executor)?.version).toBe(1)
    expect(executor.forward(new Array(INPUT_COUNT).fill(0.5))).toHaveLength(4)
  })

  it.each<[OptimizerName, string]>([
    ['SNES', 'snes'],
    ['AntitheticES', 'antithetic-es'],
    ['PGPE', 'pgpe'],
    ['CMAES', 'cmaes'],
  ])('supports %s optimizer', async (optimizer, expectedType) => {
    const training = createTraining({
      method: 'CPPN',
      goal: 'miner',
      populationSize: 8,
      games: 2,
      maxTicks: 60,
      seed: `opt-${optimizer}`,
    })
    await training.evolve({ generations: 1 })
    const base = training.checkpoint?.champion
    if (base == null) throw new Error('Expected base champion')

    const result = polishChampion(base, {
      optimizer,
      goal: 'miner',
      populationSize: 4,
      worldSize: 4,
      games: 2,
      rounds: 1,
      maxTicks: 40,
      steps: 1,
      seed: `run-${optimizer}`,
    })

    expect(result.steps).toBe(1)
    expect(result.state.type).toBe(expectedType)
  })
})
