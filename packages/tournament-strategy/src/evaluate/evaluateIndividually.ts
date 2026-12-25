import type { AnyGenome, GenomeEntry } from '@neat-evolution/core'
import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'
import {
  chooseWorkerPageSize,
  createWorkerPages,
} from '@neat-evolution/worker-runtime'

import { toId } from '../entities/toId.js'

/**
 * Evaluates each genome on its own. All of them get the same seed, so they face the same games.
 * Genomes travel to the workers in pages, because one message for each would cost more than the
 * games.
 * @template G - The genome type
 * @param {EvaluationSchedulerContext<G>} context - The evaluation context.
 * @param {Array<GenomeEntry<G>>} entries - The genome entries to evaluate.
 * @param {string} seed - The seed for every evaluation.
 * @returns {Promise<Array<[number, number]>>} A promise that resolves to an array of [entryId, fitness] tuples.
 */
export async function evaluateIndividually<G extends AnyGenome>(
  context: EvaluationSchedulerContext<G>,
  entries: Array<GenomeEntry<G>>,
  seed: string
): Promise<Array<[number, number]>> {
  const pageSize = chooseWorkerPageSize(entries.length, context.parallelism)
  const pages = await Promise.all(
    createWorkerPages(entries, pageSize).map((page) =>
      context.evaluateIndependentBatch(
        page,
        page.map(() => seed)
      )
    )
  )

  return pages
    .flat()
    .map(({ speciesIndex, organismIndex, fitness }) => [
      toId([speciesIndex, organismIndex, fitness]),
      fitness,
    ])
}
