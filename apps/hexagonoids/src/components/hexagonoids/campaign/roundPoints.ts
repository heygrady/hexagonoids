import type { GameState, Round } from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../constants'

/** The points of a round in a campaign: the player against a whole world. */
export interface RoundPoints {
  readonly mine: number
  /** Of all pilots together. */
  readonly theirs: number
  /** The best pilot has so many. */
  readonly best: number
  readonly isWon: boolean
}

/**
 * Who wins a round of a campaign: the player, with more points than all pilots of the world together. The arena on Home goes by the best
 * pilot. But a person makes several times more points than that one, on every world. Together they are a match, and the more there are,
 * the harder it is.
 */
export function pointsOfRound(round: Round): RoundPoints {
  let [mine, theirs, best] = [0, 0, 0]
  for (const { playerId, score } of round) {
    if (playerId === DEFAULT_PLAYER_ID) mine = score
    else {
      theirs += score
      best = Math.max(best, score)
    }
  }
  return { mine, theirs, best, isWon: mine > theirs }
}

/** The same for the round that is on. */
export const pointsNow = ({ players }: Pick<GameState, 'players'>) =>
  pointsOfRound(
    [...players.values()].map(({ id, score }) => ({ playerId: id, score }))
  )
