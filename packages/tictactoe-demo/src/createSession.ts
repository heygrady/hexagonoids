import {
  createEnvironment,
  createMover,
  type Mover,
  playMatch,
} from '@heygrady/tictactoe-environment'
import { ReplayTournament } from '@heygrady/tournament-strategy'
import { Activation, type AnyGenome } from '@neat-evolution/core'
import {
  EvolutionSession,
  type EvolutionSessionOptions,
} from '@neat-evolution/evolution-session'
import {
  type AlgorithmName,
  algorithms,
} from '@neat-evolution/evolution-session/algorithms'
import { createExecutor } from '@neat-evolution/executor'

export interface SessionOptions extends Pick<
  EvolutionSessionOptions,
  'checkpoint' | 'onGeneration'
> {
  algorithm: AlgorithmName
  /** The activation of hidden neurons. `CPPN` ignores it, and chooses its own. */
  hiddenActivation?: Activation | undefined
  seed: string
}

/** How many matches each network plays in a generation. */
const MATCHES = 1600

/** 3×3 board coordinates in normalized [-1, 1] space for Tic-Tac-Toe spatial substrates. */
const BOARD_GRID: Array<[x: number, y: number]> = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [0, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
]

/**
 * Spatial substrate for indirect encodings:
 * - HyperNEAT: two 3×3 input planes (own marks, opponent marks) offset horizontally + 3×3 output board.
 * - DES-HyperNEAT: two separate 3×3 input planes `[own, opp]` and one 3×3 output plane (cuts losses vs perfect ~10×).
 * - ES-HyperNEAT keeps `'line'` because single-plane offset performed worse in benchmarks.
 */
function substrateOptions(name: AlgorithmName) {
  if (name === 'HyperNEAT') {
    return {
      inputConfig: [
        ...BOARD_GRID.map(([x, y]): [number, number] => [
          x * 0.75 - 0.15,
          y * 0.75,
        ]),
        ...BOARD_GRID.map(([x, y]): [number, number] => [
          x * 0.75 + 0.15,
          y * 0.75,
        ]),
      ],
      outputConfig: BOARD_GRID,
    }
  }
  if (name === 'DES-HyperNEAT') {
    return {
      inputConfig: [BOARD_GRID, BOARD_GRID],
      outputConfig: [BOARD_GRID],
    }
  }
  return {}
}

/**
 * Creates a session that evolves one population of tic-tac-toe players in this thread. The settings
 * are the defaults of neat-js, apart from the activations.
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
  // Nine numbers that add up to 1: how much the player likes each square.
  const move = Activation.Softmax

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
    algorithm,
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
    genomeOptions: {
      ...(hiddenActivation !== undefined && { hiddenActivation }),
      // A CPPN plays itself. In the HyperNEAT methods it gives out the weights of the player.
      ...(name === 'CPPN'
        ? { standaloneOutputActivation: move }
        : { outputActivation: move }),
      ...substrateOptions(name),
    },
  })
}
