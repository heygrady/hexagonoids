import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

/** What `yarn start` trains, and `yarn play` plays against. */
export const algorithm: AlgorithmName = 'NEAT'

/** The best network of the last training, in the folder of this package. */
export const championFile = new URL(
  `../../best-${algorithm}.json`,
  import.meta.url
)
