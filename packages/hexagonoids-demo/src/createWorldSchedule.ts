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

export interface HallOfFameOptions {
  /** Generations whose top candidate is automatically snapshotted as a frozen opponent. Defaults to `[20, 60]`. */
  snapshotGenerations?: readonly number[] | undefined
  /** Maximum number of frozen Hall-of-Fame opponents kept in each world. Defaults to `2`. */
  maxOpponents?: number | undefined
  /** Initial frozen opponent genomes to include from the start. */
  initialOpponents?: readonly AnyGenome[] | undefined
}

export const DEFAULT_HALL_OF_FAME: {
  readonly snapshotGenerations: readonly number[]
  readonly maxOpponents: number
} = {
  snapshotGenerations: [20, 60],
  maxOpponents: 2,
}

/** Sentinel `speciesIndex` used when appending frozen Hall-of-Fame opponents to a world. */
const HOF_SPECIES_INDEX = -1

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
  /** Optional Hall-of-Fame opponents snapshotted across generations and appended to every world. */
  hallOfFame?: HallOfFameOptions | readonly AnyGenome[] | undefined
  /** Generation number to start from (used when resuming from a checkpoint). */
  initialGeneration?: number | undefined
}

interface SavedWorldScheduleState {
  generation: number
  hallOfFame?: unknown[]
}

function resolveHallOfFame(
  option: WorldScheduleOptions['hallOfFame']
): {
  snapshotGenerations: Set<number>
  maxOpponents: number
  opponents: AnyGenome[]
} | null {
  if (option === undefined) return null
  if (Array.isArray(option)) {
    const initial = option as readonly AnyGenome[]
    return {
      snapshotGenerations: new Set<number>(),
      maxOpponents: Math.max(DEFAULT_HALL_OF_FAME.maxOpponents, initial.length),
      opponents: [...initial],
    }
  }
  const opts = option as HallOfFameOptions
  const snapshotGenerations = new Set(
    opts.snapshotGenerations ?? DEFAULT_HALL_OF_FAME.snapshotGenerations
  )
  const maxOpponents = Math.max(
    0,
    opts.maxOpponents ?? DEFAULT_HALL_OF_FAME.maxOpponents
  )
  const initial = opts.initialOpponents ?? []
  return {
    snapshotGenerations,
    maxOpponents,
    opponents: initial.slice(-maxOpponents),
  }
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
  hallOfFame: hallOfFameOption,
  initialGeneration = 0,
}: WorldScheduleOptions): EvaluationSchedule {
  let generation = initialGeneration
  const hof = resolveHallOfFame(hallOfFameOption)

  return {
    save: (saveGenome): SavedWorldScheduleState => ({
      generation,
      ...(hof !== null &&
        hof.opponents.length > 0 && {
          hallOfFame: hof.opponents.map((genome) => saveGenome(genome)),
        }),
    }),
    restore: (saved, loadGenome) => {
      if (typeof saved === 'object' && saved !== null) {
        if (
          'generation' in saved &&
          typeof (saved as { generation: unknown }).generation === 'number'
        ) {
          generation = (saved as SavedWorldScheduleState).generation
        }
        if (
          hof !== null &&
          'hallOfFame' in saved &&
          Array.isArray((saved as SavedWorldScheduleState).hallOfFame)
        ) {
          const loaded = (
            (saved as SavedWorldScheduleState).hallOfFame ?? []
          ).map((entry) => loadGenome(entry))
          hof.opponents = loaded.slice(-hof.maxOpponents)
        }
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
      const hofEntries: Array<GenomeEntry<AnyGenome>> =
        hof !== null && hof.opponents.length > 0
          ? hof.opponents.map((genome, idx) => [HOF_SPECIES_INDEX, idx, genome])
          : []
      for (let round = 0; round < rounds; round++) {
        const line = entries
          .map((entry) => ({ entry, place: deal.gen() }))
          .sort((a, b) => a.place - b.place)
          .map(({ entry }) => entry)
        for (let i = 0; i < line.length; i += networks) {
          const world = line.slice(i, i + networks)
          worlds.push(
            hofEntries.length > 0 ? [...world, ...hofEntries] : world
          )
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
        if (result.speciesIndex < 0) continue
        const key = `${result.speciesIndex}:${result.organismIndex}`
        const fitness = sums.get(key)?.fitness ?? 0
        sums.set(key, { ...result, fitness: fitness + result.fitness / rounds })
      }
      if (
        hof !== null &&
        hof.maxOpponents > 0 &&
        hof.snapshotGenerations.has(generation) &&
        sums.size > 0
      ) {
        let best: EvaluationResult | undefined
        for (const candidate of sums.values()) {
          if (
            best === undefined ||
            candidate.fitness > best.fitness ||
            (candidate.fitness === best.fitness &&
              (candidate.speciesIndex < best.speciesIndex ||
                (candidate.speciesIndex === best.speciesIndex &&
                  candidate.organismIndex < best.organismIndex)))
          ) {
            best = candidate
          }
        }
        if (best !== undefined) {
          const winner = entries.find(
            ([speciesIndex, organismIndex]) =>
              speciesIndex === best.speciesIndex &&
              organismIndex === best.organismIndex
          )
          if (winner !== undefined) {
            const snapshot = winner[2]
            hof.opponents.push(snapshot)
            if (hof.opponents.length > hof.maxOpponents) {
              hof.opponents = hof.opponents.slice(-hof.maxOpponents)
            }
          }
        }
      }
      for (const sum of sums.values()) yield toFitnessData(sum)
    },
  }
}
