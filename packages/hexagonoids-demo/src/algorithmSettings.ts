import { Activation } from '@neat-evolution/core'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'

export const SUPPORTED_ALGORITHMS = Object.keys(algorithms) as AlgorithmName[]

/** Method used by training and Observe mode when none is chosen. */
export const DEFAULT_TRAINING_METHOD: AlgorithmName = 'HyperNEAT'

/** Each button is pressed above 0.75, and several can be down at once. So each output is from 0 to 1. */
const buttons = Activation.Sigmoid

/**
 * Plain NEAT evolves the ship's network directly, so its link weights must be large enough to push an
 * output past 0.75. With the default sizes, the first networks almost never press a button.
 */
export const plainNEATMutation = {
  initialLinkWeightSize: 4,
  mutateLinkWeightSize: 1.5,
}

/** What a session has to know about a method. Everything else is the library's default. */
export const algorithmSettings = (method: AlgorithmName) => ({
  algorithm: algorithms[method],
  ...(method === 'NEAT' && { config: { neat: plainNEATMutation } }),
  genomeOptions:
    method === 'CPPN'
      ? { standaloneOutputActivation: buttons }
      : { outputActivation: buttons },
})
