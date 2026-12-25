import { type AnyGenome, CoreGenome } from '@neat-evolution/core'
import type { EvolutionAlgorithm } from '@neat-evolution/evolution-session'
import type { RNG } from '@neat-evolution/utils'

/** The first weights are between -1 and 1. */
const WEIGHT = 1

/**
 * Makes an algorithm start with every input linked to every output. A sparse start, with 100 random
 * changes, never learns to play well, whatever the score is.
 *
 * Delete this file when the released neat-js has `initialLinkProbability`. It does the same.
 * @param {EvolutionAlgorithm} algorithm - The algorithm
 * @param {RNG} rng - Decides the weights
 * @returns {EvolutionAlgorithm} The same algorithm with another start
 */
export function withFullStart(
  algorithm: EvolutionAlgorithm,
  rng: RNG
): EvolutionAlgorithm {
  return {
    ...algorithm,
    createPopulation: (...parts) => {
      const population = algorithm.createPopulation(...parts)
      const isNew = parts[5] === undefined
      if (isNew) {
        for (const { genome } of population.organismValues()) {
          linkAll(genome, rng)
        }
      }
      return population
    },
  }
}

function linkAll(genome: AnyGenome, rng: RNG): void {
  if (!(genome instanceof CoreGenome)) {
    throw new Error('This algorithm has no inputs to link')
  }
  for (const from of genome.inputs.keys()) {
    for (const to of genome.outputs.keys()) {
      const innovation = genome.state.neat().getConnectInnovation(from, to)
      const weight = (rng.gen() * 2 - 1) * WEIGHT
      genome.insertLink(
        genome.createLink(
          { from, to, weight, innovation },
          genome.config.link(),
          genome.state.link()
        ),
        true
      )
    }
  }
}
