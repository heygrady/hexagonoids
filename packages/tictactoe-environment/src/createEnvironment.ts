import type { Environment } from '@neat-evolution/environment'

import { createMover } from './matches/createMover.js'
import { playMatch } from './matches/playMatch.js'

/** How many games `evaluate` plays from each seat. */
const GAMES = 200

/**
 * Tic-tac-toe as a task for a network. It sees 9 squares with its own pieces and 9 with those of the
 * opponent, and gives a number for each square. The highest free one is its move.
 * @returns {Environment<undefined>} The task. On its own, it scores a network against an opponent
 * that takes any free square. A tournament is a better score.
 */
export function createEnvironment(): Environment<undefined> {
  return {
    description: { inputs: 18, outputs: 9 },
    isAsync: false,
    toFactoryOptions: () => undefined,
    evaluate: (executor, context) => {
      const player = [createMover(executor)]
      let total = 0
      for (let game = 0; game < GAMES; game++) {
        const seed = context?.rng.deriveInt(game).toSeed() ?? `${game}`
        for (const seat of [0, 1]) {
          total += playMatch(player, { seed, seat })[0] ?? 0
        }
      }
      return total / GAMES / 2
    },
  }
}
