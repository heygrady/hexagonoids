import {
  createEnvironment,
  type ScenarioSnapshot,
} from '@heygrady/hexagonoids-environment'
import {
  EvolutionSession,
  type EvolutionSessionOptions,
} from '@neat-evolution/evolution-session'

import {
  algorithmSettings,
  DEFAULT_TRAINING_METHOD,
} from './algorithmSettings.js'
import { buildEnvironmentOptions } from './buildEnvironmentOptions.js'
import { GenerationSeedSchedule } from './GenerationSeedSchedule.js'
import type { TrainOptions } from './train.js'

export const DEFAULT_BASE_SEED = 'hexagonoids-phase03'

export interface TrainingOptions extends Pick<
  EvolutionSessionOptions,
  'checkpoint' | 'createWorker' | 'onGeneration' | 'seed' | 'threads'
> {
  /** The method, the population, the games and how they are scored. */
  profile?: Partial<TrainOptions>
  /** Saved moments to train on. Without them, agents only play whole games. */
  scenarioBank?: ScenarioSnapshot[] | undefined
}

/** Creates a session that evolves agents for the asteroid game. */
export function createTraining({
  profile = {},
  scenarioBank,
  ...sessionOptions
}: TrainingOptions): EvolutionSession {
  return new EvolutionSession({
    ...sessionOptions,
    ...algorithmSettings(profile.method ?? DEFAULT_TRAINING_METHOD),
    environment: createEnvironment(
      buildEnvironmentOptions(profile, scenarioBank)
    ),
    schedule: new GenerationSeedSchedule(
      profile.evaluationSeedsPerOrganism ?? 1,
      profile.baseSeed ?? DEFAULT_BASE_SEED
    ),
    population: { populationSize: profile.populationSize ?? 100 },
  })
}
