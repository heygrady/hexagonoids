import {
  createEnvironment,
  createMover,
  type Mover,
  playMatch,
} from '@heygrady/tictactoe-environment'
import { ReplayTournament } from '@heygrady/tournament-strategy'
import {
  Activation,
  type AnyGenome,
  defaultNEATConfigOptions,
} from '@neat-evolution/core'
import { defaultTopologyConfigOptions } from '@neat-evolution/des-hyperneat'
import {
  EvolutionSession,
  type EvolutionSessionOptions,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'
import { createExecutor } from '@neat-evolution/executor'
import { createRNG } from '@neat-evolution/utils'

import { withFullStart } from './fullStart.js'

export interface SessionOptions extends Pick<
  EvolutionSessionOptions,
  'checkpoint' | 'onGeneration'
> {
  algorithm: AlgorithmName
  /** The activation of hidden neurons. `CPPN` ignores it, and chooses from all of them. */
  hiddenActivation: Activation
  seed: string
}

/** How many matches each network plays in a generation. */
const MATCHES = 1600

/**
 * One species of 100 networks. The rare ones are kept by the tournament, which gives them more
 * credit, and more species only slow this down.
 */
const population = {
  populationSize: 100,
  speciesTarget: 1,
  speciationThreshold: 10,
}

/**
 * Creates a session that evolves one population of tic-tac-toe players in this thread.
 * @param {SessionOptions} options - What to evolve
 * @returns {EvolutionSession} The session. Use the champion of the last generation. `best` compares
 * the fitness of different generations, which means nothing here.
 */
export function createSession({
  algorithm: name,
  hiddenActivation,
  ...options
}: SessionOptions): EvolutionSession {
  const algorithm = algorithms[name]
  const mutation = { ...defaultNEATConfigOptions, mutateOnlyOneLink: false }
  // DES-HyperNEAT has a network for each layer and link, and no inputs of its own to link.
  const isLayered = name === 'DES-HyperNEAT'
  const config = isLayered
    ? { neat: defaultTopologyConfigOptions, cppn: mutation }
    : { neat: mutation }

  const movers = new WeakMap<AnyGenome, Mover>()
  const moverOf = (genome: AnyGenome): Mover => {
    let mover = movers.get(genome)
    if (mover === undefined) {
      mover = createMover(createExecutor(algorithm.createPhenotype(genome)))
      movers.set(genome, mover)
    }
    return mover
  }

  return new EvolutionSession({
    ...options,
    algorithm: isLayered
      ? algorithm
      : withFullStart(algorithm, createRNG(options.seed).derive('links')),
    initialMutations: isLayered ? 100 : 0,
    environment: createEnvironment(),
    schedule: new ReplayTournament({
      seats: 2,
      matches: MATCHES,
      play: (genomes, matches) => {
        const players = genomes.map(moverOf)
        return matches.map(({ seed, seat, opponents: [opponent] }) =>
          playMatch(players, {
            seed,
            seat,
            opponent: opponent && moverOf(opponent),
          })
        )
      },
    }),
    config,
    genomeOptions: {
      hiddenActivation,
      outputActivation: Activation.Softmax,
      // A CPPN plays itself. In the HyperNEAT methods it gives out the weights of the player, and
      // softmax would make all of them positive.
      ...(name === 'CPPN' && { outputActivations: [Activation.Softmax] }),
    },
    population,
  })
}
