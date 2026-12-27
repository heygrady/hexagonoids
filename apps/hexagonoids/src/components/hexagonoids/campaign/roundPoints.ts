import type { GameState, Round } from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../constants'

/** The points of a round in a campaign: the player against the world's best pilot. */
export interface RoundPoints {
  readonly mine: number
  /** The best pilot on the board (same individual scoring as the Arena). */
  readonly theirs: number
  /** The best pilot has so many on the board. */
  readonly best: number
  /** What all pilots together made in this round (kept for telemetry). */
  readonly together: number
  readonly isWon: boolean
}

/**
 * Who wins a round of a campaign: the player, with at least as many points as the world's best individual pilot
 * (matching Arena rules in `winnerOf`, where ties go to the player).
 */
export function pointsOfRound(round: Round): RoundPoints {
  let [mine, best, together] = [0, 0, 0]
  for (const { playerId, score, made } of round) {
    if (playerId === DEFAULT_PLAYER_ID) mine = score
    else {
      together += made
      best = Math.max(best, score)
    }
  }
  return { mine, theirs: best, best, together, isWon: mine >= best }
}

/** The same for the round that is on. */
export const pointsNow = ({ players }: Pick<GameState, 'players'>) =>
  pointsOfRound(
    [...players.values()].map(({ id, score, roundPoints }) => ({
      playerId: id,
      score,
      made: roundPoints,
    }))
  )
