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
  /** How many games each network flies, until its first crash. */
  games?: number | undefined
  /** A flight stops after this many steps, if the ship still flies then. */
  maxTicks?: number | undefined
}

/** Creates a session that evolves agents for the asteroid game. */
export function createTraining({
  method = DEFAULT_TRAINING_METHOD,
  populationSize = 100,
  goal,
  games,
  maxTicks,
  ...sessionOptions
}: TrainingOptions = {}): EvolutionSession {
  return new EvolutionSession({
    ...sessionOptions,
    ...algorithmSettings(method),
    environment: createEnvironment({
      ...(goal != null && { goal }),
      ...(games != null && { games }),
      ...(maxTicks != null && { maxTicks }),
    }),
    // All networks of a generation play the same games, and the next generation plays others.
    schedule: new IndependentEvaluationSchedule({ seedMode: 'shared' }),
    population: { populationSize },
  })
}
