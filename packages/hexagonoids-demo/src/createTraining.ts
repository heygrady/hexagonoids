import type { WorldId } from '@heygrady/hexagonoids-engine'
import {
  createEnvironment,
  type GoalName,
} from '@heygrady/hexagonoids-environment'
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
import { createWorldSchedule } from './createWorldSchedule.js'

export interface TrainingOptions extends Pick<
  EvolutionSessionOptions,
  | 'checkpoint'
  | 'createWorker'
  | 'onGeneration'
  | 'seed'
  | 'threads'
  | 'workers'
> {
  method?: AlgorithmName | undefined
  populationSize?: number | undefined
  /** What the agents are trained for: 'miner' by default. */
  goal?: GoalName | undefined
  /** How many flights each network has in a generation. A flight ends at the first crash. */
  games?: number | undefined
  /** A flight stops after this many steps, if the ship still flies then. */
  maxTicks?: number | undefined
  /** They learn on this world. Home by default. */
  world?: WorldId | undefined
  /** Each network flies alone in an arena of its own, and not with the others of its generation. */
  alone?: boolean | undefined
}

/** How a generation shares the arena: 4 independent worlds cut luck and opponent-pairing noise. */
const WORLDS = { rounds: 4, networks: 20 }

/** Miners live ~50 s on average even though survival counts in full from 30 s; capping at 40 s speeds them up ~25–40%. */
const MINER_MAX_TICKS = 1_200

/** Creates a session that evolves agents for the asteroid game. */
export function createTraining({
  method = DEFAULT_TRAINING_METHOD,
  populationSize = 100,
  goal,
  games = 40,
  maxTicks = goal === 'miner' ? MINER_MAX_TICKS : undefined,
  world,
  alone = false,
  ...sessionOptions
}: TrainingOptions = {}): EvolutionSession {
  return new EvolutionSession({
    ...sessionOptions,
    ...algorithmSettings(method),
    environment: createEnvironment({
      ...(goal != null && { goal }),
      games: alone ? games : Math.max(1, Math.round(games / WORLDS.rounds)),
      ...(maxTicks != null && { maxTicks }),
      ...(world != null && { world }),
    }),
    // Alone, all networks of a generation play the same games. The next generation plays others.
    schedule: alone
      ? new IndependentEvaluationSchedule({ seedMode: 'shared' })
      : createWorldSchedule(WORLDS),
    population: { populationSize },
  })
}
