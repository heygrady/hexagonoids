import {
  type AnyGenome,
  type EvaluationResult,
  type GenomeEntry,
  toFitnessData,
} from '@neat-evolution/core'
import type { EvaluationSchedule } from '@neat-evolution/evaluation-schedule'

export interface AdaptiveGamesOptions {
  /** Flights per network before the ramp begins. Defaults to 40. */
  minGames?: number | undefined
  /** Flights per network once the ramp completes. Defaults to 80. */
  maxGames?: number | undefined
  /** First generation where games begin to ramp up. Defaults to 100. */
  rampStart?: number | undefined
  /** Generation where games reach `maxGames`. Defaults to 140. */
  rampEnd?: number | undefined
}

export const DEFAULT_ADAPTIVE_GAMES: {
  readonly minGames: number
  readonly maxGames: number
  readonly rampStart: number
  readonly rampEnd: number
} = {
  minGames: 40,
  maxGames: 80,
  rampStart: 100,
  rampEnd: 140,
}

/** Smoothly ramps total flights per network from `minGames` to `maxGames` across generations. */
export function gamesForGeneration(
  generation: number,
  options: AdaptiveGamesOptions = {}
): number {
  const minGames = options.minGames ?? DEFAULT_ADAPTIVE_GAMES.minGames
  const maxGames = options.maxGames ?? DEFAULT_ADAPTIVE_GAMES.maxGames
  const rampStart = options.rampStart ?? DEFAULT_ADAPTIVE_GAMES.rampStart
  const rampEnd = options.rampEnd ?? DEFAULT_ADAPTIVE_GAMES.rampEnd
  if (generation < rampStart || maxGames <= minGames) return minGames
  if (rampEnd <= rampStart || generation >= rampEnd) return maxGames
  const t = (generation - rampStart) / (rampEnd - rampStart)
  return Math.round(minGames + t * (maxGames - minGames))
}

/** Converts a target total flight count for a generation into an integer number of arena rounds. */
export function roundsForGeneration(
  generation: number,
  flightsPerWorld: number,
  baseRounds: number,
  options: AdaptiveGamesOptions = {}
): number {
  const safeFlights = Math.max(1, flightsPerWorld)
  const targetGames = gamesForGeneration(generation, options)
  return Math.max(baseRounds, Math.round(targetGames / safeFlights))
}

export interface WorldScheduleOptions {
  /** How often each network flies in a world. Each time it has other company. */
  rounds: number
  /** How many networks share a world. There can be more than seats, and the rest waits. */
  networks: number
  /** Optional multi-world batch evaluator (e.g. Node N-API Rayon `scoreTogetherBatch`). */
  evaluateBatch?: (
    worlds: Array<Array<GenomeEntry<AnyGenome>>>,
    seeds: string[]
  ) => number[][] | Promise<number[][]>
  /** Flights per network in each world, used to convert adaptive games targets to rounds. */
  flightsPerWorld?: number | undefined
  /** Optional adaptive games schedule that increases rounds for mature populations. */
  adaptiveGames?: AdaptiveGamesOptions | undefined
  /** Generation number to start from (used when resuming from a checkpoint). */
  initialGeneration?: number | undefined
}

interface SavedWorldScheduleState {
  generation: number
}

/**
 * A generation flies together: the networks are dealt out to worlds, as opponents of each other. A network's score is the
 * average of its worlds.
 */
export function createWorldSchedule({
  rounds: baseRounds,
  networks,
  evaluateBatch,
  flightsPerWorld = 10,
  adaptiveGames,
  initialGeneration = 0,
}: WorldScheduleOptions): EvaluationSchedule {
  let generation = initialGeneration

  return {
    save: (): SavedWorldScheduleState => ({ generation }),
    restore: (saved) => {
      if (
        typeof saved === 'object' &&
        saved !== null &&
        'generation' in saved &&
        typeof (saved as { generation: unknown }).generation === 'number'
      ) {
        generation = (saved as SavedWorldScheduleState).generation
      }
    },
    async *evaluate({ rng, evaluateGroup }, genomes) {
      generation++
      const rounds =
        adaptiveGames !== undefined
          ? roundsForGeneration(
              generation,
              flightsPerWorld,
              baseRounds,
              adaptiveGames
            )
          : baseRounds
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

      const seeds = worlds.map((_, i) => rng.derive(`world:${i}`).toSeed())
      const results: EvaluationResult[][] =
        evaluateBatch !== undefined
          ? (await evaluateBatch(worlds, seeds)).map((scores, wi) =>
              (worlds[wi] ?? []).map(([speciesIndex, organismIndex], pi) => ({
                speciesIndex,
                organismIndex,
                fitness: scores[pi] ?? 0,
              }))
            )
          : await Promise.all(
              worlds.map((world, i) => evaluateGroup(world, seeds[i]))
            )
      const sums = new Map<string, EvaluationResult>()
      for (const result of results.flat()) {
        const key = `${result.speciesIndex}:${result.organismIndex}`
        const fitness = sums.get(key)?.fitness ?? 0
        sums.set(key, { ...result, fitness: fitness + result.fitness / rounds })
      }
      for (const sum of sums.values()) yield toFitnessData(sum)
    },
  }
}
