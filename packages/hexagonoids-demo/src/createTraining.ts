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
  /** Each network flies alone in games of Play, and not with the others of its generation in the arena. */
  alone?: boolean | undefined
}

/** How a generation shares the arena. */
const WORLDS = { rounds: 2, networks: 20 }

/** Creates a session that evolves agents for the asteroid game. */
export function createTraining({
  method = DEFAULT_TRAINING_METHOD,
  populationSize = 100,
  goal,
  games = 8,
  maxTicks,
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
    }),
    // Alone, all networks of a generation play the same games. The next generation plays others.
    schedule: alone
      ? new IndependentEvaluationSchedule({ seedMode: 'shared' })
      : createWorldSchedule(WORLDS),
    population: { populationSize },
  })
}
