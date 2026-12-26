import { Activation } from '@neat-evolution/core'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'

export const SUPPORTED_ALGORITHMS = Object.keys(algorithms) as AlgorithmName[]

/** Method used by training and Observe mode when none is chosen. */
export const DEFAULT_TRAINING_METHOD: AlgorithmName = 'NEAT'

/** Each button is pressed above 0.5, and several can be down at once. So each output is from 0 to 1. */
const buttons = Activation.Sigmoid

/** What a session has to know about a method. Everything else is the library's default. */
export const algorithmSettings = (method: AlgorithmName) => ({
  algorithm: algorithms[method],
  genomeOptions:
    method === 'CPPN'
      ? { standaloneOutputActivation: buttons }
      : { outputActivation: buttons },
})
