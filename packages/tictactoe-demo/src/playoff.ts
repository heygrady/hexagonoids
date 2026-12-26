import { type Mover, playMatch } from '@heygrady/tictactoe-environment'
import { pickChampion } from '@heygrady/tournament-strategy'
import { createRNG } from '@neat-evolution/utils'

/** How many games are played, each from both seats. */
const GAMES = 1000

/**
 * Lets players play the same new matches. The opponent takes any free square, so sooner or later it
 * finds every hole.
 * @param {readonly Mover[]} players - The players
 * @param {string} seed - Decides the matches
 * @returns {number} The champion
 */
export function playoff(players: readonly Mover[], seed: string): number {
  const rng = createRNG(seed)
  const results = Array.from({ length: GAMES }, (_, game) =>
    rng.deriveInt(game).toSeed()
  ).flatMap((match) =>
    [0, 1].map((seat) => playMatch(players, { seed: match, seat }))
  )
  return pickChampion(results)
}
