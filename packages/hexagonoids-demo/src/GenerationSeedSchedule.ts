import {
  type FitnessData,
  type GenomeEntries,
  toFitnessData,
} from '@neat-evolution/core'
import type {
  EvaluationSchedule,
  EvaluationSchedulerContext,
} from '@neat-evolution/evaluation-schedule'
import {
  chooseWorkerPageSize,
  createWorkerPages,
} from '@neat-evolution/worker-runtime'

import { mean } from './evaluation/metrics.js'
import { generationSeedPack } from './evaluation/seedSchedule.js'

/**
 * All genomes of a generation play the same games, and each generation plays other games. The
 * fitness is the mean over the games.
 */
export class GenerationSeedSchedule implements EvaluationSchedule {
  private generation = 0
  private readonly seedsPerGenome: number
  private readonly baseSeed: string

  constructor(seedsPerGenome: number, baseSeed: string) {
    this.seedsPerGenome = seedsPerGenome
    this.baseSeed = baseSeed
  }

  async *evaluate(
    context: EvaluationSchedulerContext,
    genomeEntries: GenomeEntries
  ): AsyncIterable<FitnessData> {
    this.generation += 1
    const seeds = generationSeedPack(
      this.generation,
      this.seedsPerGenome,
      this.baseSeed
    )
    const entries = Array.from(genomeEntries)
    const pages = createWorkerPages(
      entries,
      chooseWorkerPageSize(entries.length, context.parallelism)
    )

    const scored = pages.map(async (page) => {
      const games = await Promise.all(
        seeds.map((seed) =>
          // One seed for each genome. A single seed would be split into other ones by place in the page.
          context.evaluateIndependentBatch(
            page,
            page.map(() => seed)
          )
        )
      )
      return page.map((_, index): FitnessData => {
        const results = games.map((game) => {
          const result = game[index]
          if (result == null) throw new Error('A genome was not scored')
          return toFitnessData(result)
        })
        const [first] = results
        if (first == null) throw new Error('A genome played no game')
        return [first[0], first[1], mean(results.map((result) => result[2]))]
      })
    })
    for (const page of await Promise.all(scored)) yield* page
  }

  save(): number {
    return this.generation
  }

  restore(saved: unknown): void {
    this.generation = saved as number
  }
}
