import type { AnyGenome, GenomeEntry } from '@neat-evolution/core'
import type { EvaluationSchedulerContext } from '@neat-evolution/evaluation-schedule'

import { toId } from '../entities/toId.js'

/**
 * Evaluates all genomes individually in parallel.
 * @template G - The genome type
 * @param {EvaluationSchedulerContext<G>} context - The evaluation context.
 * @param {Array<GenomeEntry<G>>} entries - The genome entries to evaluate.
 * @param {string} [seed] - Optional seed for the evaluation.
 * @returns {Promise<Array<[number, number]>>} A promise that resolves to an array of [entryId, fitness] tuples.
 */
export async function evaluateIndividually<G extends AnyGenome>(
  context: EvaluationSchedulerContext<G>,
  entries: Array<GenomeEntry<G>>,
  seed?: string | undefined
): Promise<Array<[number, number]>> {
  const results = await context.evaluateIndependentBatch(entries, seed)

  const playerScores: Array<[number, number]> = []
  for (const result of results) {
    const entryId = toId(result)
    playerScores.push([entryId, result.fitness])
  }

  return playerScores
}
