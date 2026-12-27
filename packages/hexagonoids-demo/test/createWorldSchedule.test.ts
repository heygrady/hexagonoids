import type {
  AnyGenome,
  EvaluationResult,
  GenomeEntry,
} from '@neat-evolution/core'
import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import { createWorldSchedule } from '../src/createWorldSchedule.js'

/** A network of a population, and nothing of it is used here. */
const entry = (index: number): GenomeEntry => [
  index % 3,
  index,
  {} as AnyGenome,
]

/** Runs the schedule on seven networks, which score their index, and 100 more in each world but the first. */
const run = async (seed: string) => {
  const worlds: number[][] = []
  const seeds: Array<string | undefined> = []
  const context: Partial<EvaluationSchedulerContext> = {
    rng: createRNG(seed),
    evaluateGroup: async (group, worldSeed): Promise<EvaluationResult[]> => {
      const bonus = worlds.length === 0 ? 0 : 100
      worlds.push(group.map(([, organism]) => organism))
      seeds.push(worldSeed)
      return group.map(([speciesIndex, organismIndex]) => ({
        speciesIndex,
        organismIndex,
        fitness: organismIndex + bonus,
      }))
    },
  }
  const schedule = createWorldSchedule({ rounds: 2, networks: 4 })
  const scores = await Array.fromAsync(
    schedule.evaluate(
      context as EvaluationSchedulerContext,
      Array.from({ length: 7 }, (_, i) => entry(i))
    )
  )
  return { worlds, seeds, scores }
}

describe('createWorldSchedule', () => {
  it('deals every network out once in each round', async () => {
    const { worlds, seeds } = await run('deal')
    expect(worlds.map((world) => world.length)).toEqual([4, 3, 4, 3])
    for (const round of [worlds.slice(0, 2), worlds.slice(2)]) {
      expect(round.flat().sort()).toEqual([0, 1, 2, 3, 4, 5, 6])
    }
    expect(worlds.slice(0, 2)).not.toEqual(worlds.slice(2))
    expect(new Set(seeds).size).toBe(4)
  })

  it('gives each network the average of its worlds, once', async () => {
    const { worlds, scores } = await run('average')
    expect(scores).toHaveLength(7)
    for (const [species, organism, fitness] of scores) {
      expect(species).toBe(organism % 3)
      const wasInTheFirst = worlds[0]?.includes(organism) === true
      expect(fitness).toBe(organism + (wasInTheFirst ? 50 : 100))
    }
  })

  it('deals the same way for the same seed', async () => {
    expect(await run('a')).toEqual(await run('a'))
    expect((await run('b')).worlds).not.toEqual((await run('a')).worlds)
  })
})
