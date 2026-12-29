import type { WorldId } from '@heygrady/hexagonoids-engine'
import {
  createEnvironment,
  type GoalName,
} from '@heygrady/hexagonoids-environment'
import type { AnyGenome } from '@neat-evolution/core'
import { IndependentEvaluationSchedule } from '@neat-evolution/evaluation-schedule'
import {
  EvolutionSession,
  type EvolutionSessionOptions,
} from '@neat-evolution/evolution-session'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

import {
  algorithmSettings,
  DEFAULT_TRAINING_METHOD,
} from './algorithmSettings.js'
import {
  type AdaptiveGamesOptions,
  createWorldSchedule,
  DEFAULT_HALL_OF_FAME,
  type HallOfFameOptions,
} from './createWorldSchedule.js'

export interface TrainingOptions extends Pick<
  EvolutionSessionOptions,
  | 'checkpoint'
  | 'config'
  | 'createWorker'
  | 'onGeneration'
  | 'seed'
  | 'threads'
  | 'workers'
> {
  method?: AlgorithmName | undefined
  populationSize?: number | undefined
  /** Target number of species to protect structural innovation (`8` by default, scaled down for tiny test populations). */
  speciesTarget?: number | undefined
  /** Generations a species may go without improving before stagnation (`40` by default). */
  dropoffAge?: number | undefined
  /** What the agents are trained for: 'miner' by default. */
  goal?: GoalName | undefined
  /**
   * How many flights each network has in a generation. A flight ends at the first crash.
   * When omitted in arena training, uses the adaptive games schedule (40 → 80 from gen 100–140).
   */
  games?: number | undefined
  /**
   * Ramp flights per network smoothly for mature populations.
   * Defaults to `true` when `games` is omitted and `alone` is `false`.
   */
  adaptiveGames?: boolean | AdaptiveGamesOptions | undefined
  /**
   * Include frozen Hall-of-Fame opponents (rolling pool of past champions, snapshotted every 25 generations
   * and capped at 8, with up to 2 sampled per world) alongside current peers in arena training worlds.
   * Defaults to `true` when `alone` is `false`.
   */
  hallOfFame?: boolean | HallOfFameOptions | undefined
  /**
   * Optional initial saved/pre-baked champion genomes to seed the sparring pool from generation 0.
   * Merged with `hallOfFame.initialOpponents` when both are provided.
   */
  sparringPilots?: readonly AnyGenome[] | undefined
  /** A flight stops after this many steps, if the ship still flies then. */
  maxTicks?: number | undefined
  /** They learn on this world. Home by default. */
  world?: WorldId | undefined
  /** Rock density for arena training in Home-equivalent large rocks. Defaults to High density (80). */
  globeRocks?: number | undefined
  /** Each network flies alone in an arena of its own, and not with the others of its generation. */
  alone?: boolean | undefined
}

/** How a generation shares the arena: 4 independent worlds cut luck and opponent-pairing noise. */
const WORLDS = { rounds: 4, networks: 20 }

/** Default flights per network before adaptive ramping begins. */
const DEFAULT_GAMES = 40

function checkpointGeneration(checkpoint: unknown): number {
  if (
    typeof checkpoint === 'object' &&
    checkpoint !== null &&
    'generation' in checkpoint &&
    typeof (checkpoint as { generation: unknown }).generation === 'number'
  ) {
    return (checkpoint as { generation: number }).generation
  }
  return 0
}

/** Default population size: 160 genomes across 8 species gives 20 genomes (~4 parents) per species. */
const DEFAULT_POPULATION_SIZE = 160

/** Classic NEAT target species count so structural innovations stay protected over thousands of generations. */
const DEFAULT_SPECIES_TARGET = 8

/** Generous stagnation grace so new topologies have time to tune their weights. */
const DEFAULT_DROPOFF_AGE = 40

/**
 * Balanced structural mutation rates for long-horizon evolution (10k–100k+ generations):
 * tuned to prevent over-pruning (e.g. `removeLinkProbability: 0.08` starved CPPN from 118 → 44 links)
 * while keeping topology bloat bounded and exploration alive.
 */
const DEFAULT_NEAT_CONFIG = {
  addLinkProbability: 0.1,
  removeLinkProbability: 0.03,
  addNodeProbability: 0.03,
  removeNodeProbability: 0.01,
} as const

/** Creates a session that evolves agents for the asteroid game. */
export function createTraining({
  method = DEFAULT_TRAINING_METHOD,
  populationSize = DEFAULT_POPULATION_SIZE,
  speciesTarget,
  dropoffAge = DEFAULT_DROPOFF_AGE,
  config,
  goal,
  games,
  adaptiveGames,
  hallOfFame,
  sparringPilots,
  maxTicks,
  world,
  globeRocks,
  alone = false,
  ...sessionOptions
}: TrainingOptions = {}): EvolutionSession {
  const resolvedSpeciesTarget =
    speciesTarget ??
    Math.min(
      DEFAULT_SPECIES_TARGET,
      Math.max(1, Math.floor(populationSize / 4))
    )
  const resolvedConfig: EvolutionSessionOptions['config'] = {
    ...config,
    neat: {
      ...DEFAULT_NEAT_CONFIG,
      ...config?.neat,
    },
  }
  const resolvedGames = games ?? DEFAULT_GAMES
  const flightsPerWorld = alone
    ? resolvedGames
    : Math.max(1, Math.round(resolvedGames / WORLDS.rounds))
  const resolvedAdaptive: AdaptiveGamesOptions | undefined = alone
    ? undefined
    : adaptiveGames === true
      ? { minGames: resolvedGames }
      : adaptiveGames === false
        ? undefined
        : adaptiveGames !== undefined
          ? adaptiveGames
          : games === undefined
            ? { minGames: DEFAULT_GAMES }
            : undefined

  const hasSparringPilots =
    sparringPilots !== undefined && sparringPilots.length > 0
  const resolvedHallOfFame: HallOfFameOptions | undefined = alone
    ? undefined
    : hallOfFame === false
      ? hasSparringPilots
        ? {
            snapshotGenerations: [],
            poolSize: sparringPilots.length,
            maxOpponents: Math.min(
              DEFAULT_HALL_OF_FAME.maxOpponents,
              sparringPilots.length
            ),
            initialOpponents: sparringPilots,
          }
        : undefined
      : (() => {
          const base: HallOfFameOptions =
            hallOfFame === true || hallOfFame === undefined
              ? { ...DEFAULT_HALL_OF_FAME }
              : { ...hallOfFame }
          if (!hasSparringPilots) return base
          return {
            ...base,
            initialOpponents: [
              ...(base.initialOpponents ?? []),
              ...sparringPilots,
            ],
          }
        })()

  return new EvolutionSession({
    ...sessionOptions,
    ...algorithmSettings(method),
    config: resolvedConfig,
    environment: createEnvironment({
      ...(goal != null && { goal }),
      games: flightsPerWorld,
      ...(maxTicks != null && { maxTicks }),
      ...(world != null && { world }),
      ...(globeRocks != null && { globeRocks }),
    }),
    // Alone, all networks of a generation play the same games. The next generation plays others.
    schedule: alone
      ? new IndependentEvaluationSchedule({ seedMode: 'shared' })
      : createWorldSchedule({
          ...WORLDS,
          flightsPerWorld,
          ...(resolvedAdaptive !== undefined && {
            adaptiveGames: resolvedAdaptive,
          }),
          ...(resolvedHallOfFame !== undefined && {
            hallOfFame: resolvedHallOfFame,
          }),
          initialGeneration: checkpointGeneration(sessionOptions.checkpoint),
        }),
    population: {
      populationSize,
      speciesTarget: resolvedSpeciesTarget,
      dropoffAge,
    },
  })
}
