import { ARENA_ROUNDS } from '../constants.js'
import type { GameState, Round, RoundScore } from '../types.js'

/** Who has won a round: whoever has the most points at its end. With as many points as an opponent, the person wins. */
export function winnerOf(round: Round): RoundScore | undefined {
  let winner: RoundScore | undefined
  // The person is the first.
  for (const each of round) {
    if (winner === undefined || each.score > winner.score) winner = each
  }
  return winner
}

/**
 * A person's points of the whole game: of all finished rounds, and of the one that is on. Not for opponents: they keep their points
 * from round to round, so some would count twice.
 */
export function pointsOf(game: GameState, playerId: string): number {
  let points = 0
  for (const round of game.rounds) {
    points += round.find((each) => each.playerId === playerId)?.score ?? 0
  }
  if (game.endedAt !== null) return points
  return points + (game.players.get(playerId)?.score ?? 0)
}

/** Whether the game goes on after the round that has ended. */
export function hasNextRound({ endedAt, rounds, nextRoundAt }: GameState) {
  return (
    endedAt !== null && nextRoundAt === null && rounds.length < ARENA_ROUNDS
  )
}
