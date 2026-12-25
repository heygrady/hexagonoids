import {
  createEnvironment,
  type TicTacToeEnvironmentConfig,
} from '@heygrady/tictactoe-environment'
import {
  GlickoStrategy,
  type GlickoStrategyOptions,
} from '@heygrady/tournament-strategy'
import { Activation, type AnyGenome } from '@neat-evolution/core'
import {
  EvolutionSession,
  type EvolutionSessionOptions,
  type Generation,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'

import {
  defaultEnvironmentConfig,
  defaultStrategyOptions,
} from './configDefaults.js'

/** How strong a network is, from its matches against the others and against earlier champions. */
export interface Rating {
  rating: number
  /** The uncertainty of the rating. */
  rd: number
  vol: number
}

export interface TrainingOptions extends Pick<
  EvolutionSessionOptions,
  'checkpoint' | 'createWorker' | 'population' | 'seed' | 'threads'
> {
  algorithm: AlgorithmName
  /** The activation of hidden neurons. `CPPN` ignores it, and chooses its own. */
  hiddenActivation?: Activation
  /** Merged over `defaultEnvironmentConfig`. */
  environment?: Partial<TicTacToeEnvironmentConfig>
  /** Merged over `defaultStrategyOptions`. */
  strategy?: Partial<GlickoStrategyOptions<AnyGenome>>
  /** Called after each generation with the rating of its champion. The next one waits for it. */
  onGeneration?: (
    generation: Generation,
    championRating: Rating
  ) => void | Promise<void>
}

/**
 * Creates a session that evolves tic-tac-toe players. They play each other, and built-in players.
 */
export function createTraining({
  algorithm,
  hiddenActivation,
  environment,
  strategy,
  onGeneration,
  ...sessionOptions
}: TrainingOptions): EvolutionSession {
  let championRating: Rating | undefined
  // Nine numbers that add up to 1: how much the player likes each square.
  const move = Activation.Softmax

  return new EvolutionSession({
    ...sessionOptions,
    algorithm: algorithms[algorithm],
    environment: createEnvironment({
      ...defaultEnvironmentConfig,
      ...environment,
    }),
    schedule: new GlickoStrategy({
      ...defaultStrategyOptions,
      ...strategy,
      onBestExecutorUpdate: (best) => {
        championRating = { rating: best.rating, rd: best.rd, vol: best.vol }
        strategy?.onBestExecutorUpdate?.(best)
      },
    }),
    genomeOptions: {
      ...(hiddenActivation != null && { hiddenActivation }),
      ...(algorithm === 'CPPN'
        ? { standaloneOutputActivation: move }
        : { outputActivation: move }),
    },
    onGeneration: async (generation) => {
      if (championRating == null) {
        throw new Error('The champion has no rating')
      }
      await onGeneration?.(generation, championRating)
    },
  })
}
