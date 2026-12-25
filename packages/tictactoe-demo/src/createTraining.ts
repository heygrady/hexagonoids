import {
  createEnvironment,
  type TicTacToeEnvironmentConfig,
} from '@heygrady/tictactoe-environment'
import {
  GlickoStrategy,
  type GlickoStrategyOptions,
} from '@heygrady/tournament-strategy'
import {
  Activation,
  type AnyGenome,
  defaultNEATConfigOptions,
} from '@neat-evolution/core'
import { defaultTopologyConfigOptions } from '@neat-evolution/des-hyperneat'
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
  allActivations,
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
  /** The activation of hidden neurons. `CPPN` ignores it, and chooses from `allActivations`. */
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
  hiddenActivation = Activation.GELU,
  environment,
  strategy,
  onGeneration,
  ...sessionOptions
}: TrainingOptions): EvolutionSession {
  let championRating: Rating | undefined
  const mutation = { ...defaultNEATConfigOptions, mutateOnlyOneLink: false }
  const config =
    algorithm === 'DES-HyperNEAT'
      ? { neat: defaultTopologyConfigOptions, cppn: mutation }
      : { neat: mutation }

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
    config,
    genomeOptions:
      algorithm === 'NEAT'
        ? { hiddenActivation, outputActivation: Activation.Softmax }
        : {
            hiddenActivation,
            hiddenActivations: allActivations,
            outputActivations: [Activation.Softmax],
            // The library's defaults, except that DES-HyperNEAT has 0 there.
            mutateHiddenBiasProbability: 0.8,
            mutateOutputBiasProbability: 0.8,
          },
    onGeneration: async (generation) => {
      if (championRating == null) {
        throw new Error('The champion has no rating')
      }
      await onGeneration?.(generation, championRating)
    },
  })
}
