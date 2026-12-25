import {
  Activation,
  defaultNEATConfigOptions,
  type NEATConfigOptions,
} from '@neat-evolution/core'
import { defaultTopologyConfigOptions } from '@neat-evolution/des-hyperneat'
import type { EvolutionSessionOptions } from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'

export const SUPPORTED_ALGORITHMS = Object.keys(algorithms) as AlgorithmName[]

/** Method used by training and Observe mode when none is chosen. */
export const DEFAULT_TRAINING_METHOD: AlgorithmName = 'HyperNEAT'

/** How the network of plain NEAT, or the CPPN of the other methods, changes. */
const mutation: NEATConfigOptions = {
  ...defaultNEATConfigOptions,
  addNodeProbability: 0.06, // default: 0.03
  addLinkProbability: 0.2, // default: 0.2
  removeNodeProbability: 0.006, // default: 0.006
  removeLinkProbability: 0.08, // default: 0.08
  initialLinkWeightSize: 0.5, // default: 0.5
  mutateLinkWeightProbability: 0.9, // default: 0.9
  mutateLinkWeightSize: 0.5, // default: 0.5
  mutateOnlyOneLink: true, // default: true
}

/**
 * Plain NEAT evolves the ship's network directly, so its link weights must be
 * large enough to push a sigmoid output past the 0.75 button threshold. With
 * the smaller shared sizes above, genomes almost never fire and fitness stays
 * near zero. The other methods evolve a CPPN and keep the shared sizes.
 */
export const plainNEATMutation: NEATConfigOptions = {
  ...mutation,
  addLinkProbability: 0.5,
  initialLinkWeightSize: 4,
  mutateLinkWeightSize: 1.5,
}

/** How the nodes of a CPPN change. */
const cppn = {
  mutateHiddenBiasProbability: 0.8, // default: 0.8, and 0 for DES-HyperNEAT
  mutateHiddenBiasSize: 0.03, // default: 0.03
  mutateOutputBiasProbability: 0.8, // default: 0.8, and 0 for DES-HyperNEAT
  mutateOutputBiasSize: 0.03, // default: 0.03
  mutateHiddenActivationProbability: 0.1, // default: 0.1
  mutateOutputActivationProbability: 0.1, // default: 0.1
}

/** The activations of the ship's network. */
const network = {
  hiddenActivation: Activation.GELU,
  outputActivation: Activation.Sigmoid,
}

const substrate = {
  ...cppn,
  ...network,
  inputConfig: 'line',
  outputConfig: 'line',
}

const settings: Record<
  AlgorithmName,
  Pick<EvolutionSessionOptions, 'config' | 'genomeOptions'>
> = {
  NEAT: { config: { neat: plainNEATMutation }, genomeOptions: network },
  CPPN: {
    config: { neat: mutation },
    genomeOptions: { ...cppn, outputActivations: [Activation.Sigmoid] },
  },
  HyperNEAT: {
    config: { neat: mutation },
    genomeOptions: { ...substrate, hiddenLayerSizes: [4, 4] },
  },
  'ES-HyperNEAT': { config: { neat: mutation }, genomeOptions: substrate },
  'DES-HyperNEAT': {
    config: Object.assign(
      { neat: defaultTopologyConfigOptions },
      { cppn: mutation }
    ),
    genomeOptions: substrate,
  },
}

/** What a session has to know about a method. Everything else is the library's default. */
export const algorithmSettings = (method: AlgorithmName) => ({
  algorithm: algorithms[method],
  ...settings[method],
})
