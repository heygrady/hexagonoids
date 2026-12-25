import type {
  AnyGenome,
  EvaluationResult,
  GenomeEntry,
} from '@neat-evolution/core'
import type {
  EvaluationSchedulerContext,
  IndependentEvaluationSeeds,
} from '@neat-evolution/evaluation-schedule'
import { createRNG } from '@neat-evolution/utils'
import { vi } from 'vite-plus/test'

type Entry = GenomeEntry<AnyGenome<any>>

export interface TestScores {
  /** The score of a genome that plays alone. */
  alone?: (entry: Entry, seed: string | undefined) => number
  /** The scores of the genomes in one match, in the same order. */
  match: (entries: Entry[], seed: string | undefined) => number[]
}

/** What a strategy gets from an evaluator, with scores that the test decides. */
export const createTestContext = (
  { alone = () => 0, match }: TestScores,
  seed = 'test'
) => {
  const toResult = (
    [speciesIndex, organismIndex]: Entry,
    fitness: number
  ): EvaluationResult => ({ speciesIndex, organismIndex, fitness })

  const evaluateIndependent = vi.fn(async (entry: Entry, seed?: string) =>
    toResult(entry, alone(entry, seed))
  )
  const evaluateIndependentBatch = vi.fn(
    async (entries: Entry[], seeds?: IndependentEvaluationSeeds) =>
      entries.map((entry, index) =>
        toResult(
          entry,
          alone(entry, typeof seeds === 'string' ? seeds : seeds?.[index])
        )
      )
  )
  const evaluateGroup = vi.fn(async (entries: Entry[], seed?: string) =>
    match(entries, seed).map((fitness, index) => {
      const entry = entries[index]
      if (entry == null) throw new Error('A score without a genome')
      return toResult(entry, fitness)
    })
  )
  return {
    parallelism: 2,
    evaluateIndependent,
    evaluateIndependentBatch,
    evaluateGroup,
    rng: createRNG(seed),
  } satisfies EvaluationSchedulerContext<AnyGenome<any>>
}

/** The scores of a match that the genome with the higher organism index wins. */
export const higherIndexWins = (entries: Entry[]): number[] => {
  const best = Math.max(...entries.map(([, organismIndex]) => organismIndex))
  return entries.map(([, organismIndex]) =>
    organismIndex === best ? 3 : -0.25
  )
}

/** The scores of a match that the first genome wins. */
export const firstWins = (entries: Entry[]): number[] =>
  entries.map((_, index) => (index === 0 ? 3 : -0.25))
