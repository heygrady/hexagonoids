import {
  type AnyGenome,
  type EvaluationResult,
  type GenomeEntry,
  toFitnessData,
} from '@neat-evolution/core'
import type { EvaluationSchedule } from '@neat-evolution/evaluation-schedule'

export interface WorldScheduleOptions {
  /** How often each network flies in a world. Each time it has other company. */
  rounds: number
  /** How many networks share a world. There can be more than seats, and the rest waits. */
  networks: number
}

/**
 * A generation flies together: the networks are dealt out to worlds, as opponents of each other. A network's score is the
 * average of its worlds.
 */
export function createWorldSchedule({
  rounds,
  networks,
}: WorldScheduleOptions): EvaluationSchedule {
  return {
    async *evaluate({ rng, evaluateGroup }, genomes) {
      const entries = [...genomes]
      const deal = rng.derive('deal')
      const worlds: Array<Array<GenomeEntry<AnyGenome>>> = []
      for (let round = 0; round < rounds; round++) {
        const line = entries
          .map((entry) => ({ entry, place: deal.gen() }))
          .sort((a, b) => a.place - b.place)
          .map(({ entry }) => entry)
        for (let i = 0; i < line.length; i += networks) {
          worlds.push(line.slice(i, i + networks))
        }
      }

      const sums = new Map<string, EvaluationResult>()
      const results = await Promise.all(
        worlds.map((world, i) =>
          evaluateGroup(world, rng.derive(`world:${i}`).toSeed())
        )
      )
      for (const result of results.flat()) {
        const key = `${result.speciesIndex}:${result.organismIndex}`
        const fitness = sums.get(key)?.fitness ?? 0
        sums.set(key, { ...result, fitness: fitness + result.fitness / rounds })
      }
      for (const sum of sums.values()) yield toFitnessData(sum)
    },
  }
}
