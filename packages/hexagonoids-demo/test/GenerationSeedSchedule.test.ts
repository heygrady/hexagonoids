import type { EvaluationResult, GenomeEntry } from '@neat-evolution/core'
import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'
import { createRNG } from '@neat-evolution/utils'
import { describe, expect, it } from 'vite-plus/test'

import { GenerationSeedSchedule } from '../src/GenerationSeedSchedule.js'

const entries = Array.from(
  { length: 5 },
  (_, index) => [0, index, {}] as unknown as GenomeEntry
)

/** Scores a genome with its index, plus the number at the end of its seed. */
function createContext(seeds: Set<unknown>): EvaluationSchedulerContext {
  return {
    parallelism: 2,
    rng: createRNG('test'),
    evaluateIndependentBatch: async (
      page: GenomeEntry[],
      pageSeeds: string[]
    ) =>
      page.map(([speciesIndex, organismIndex], index): EvaluationResult => {
        const seed = pageSeeds[index]
        seeds.add(seed)
        return {
          speciesIndex,
          organismIndex,
          fitness: organismIndex + Number(seed?.at(-1)),
        }
      }),
  } as unknown as EvaluationSchedulerContext
}

async function run(schedule: GenerationSeedSchedule) {
  const seeds = new Set<unknown>()
  const scores = await Array.fromAsync(
    schedule.evaluate(createContext(seeds), entries)
  )
  return { seeds: [...seeds], scores }
}

describe('GenerationSeedSchedule', () => {
  it('gives every genome the same games and averages them', async () => {
    const { seeds, scores } = await run(new GenerationSeedSchedule(2, 'base'))
    expect(seeds).toEqual(['base:g1:s0', 'base:g1:s1'])
    expect(scores).toEqual(entries.map((_, i) => [0, i, i + 0.5]))
  })

  it('plays other games in the next generation, also after a restart', async () => {
    const schedule = new GenerationSeedSchedule(1, 'base')
    await run(schedule)
    expect((await run(schedule)).seeds).toEqual(['base:g2:s0'])

    const restarted = new GenerationSeedSchedule(1, 'base')
    restarted.restore(schedule.save())
    expect((await run(restarted)).seeds).toEqual(['base:g3:s0'])
  })
})
