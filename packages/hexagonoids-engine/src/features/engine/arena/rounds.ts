/**
 * A game in the arena has `ARENA_ROUNDS` rounds. A round ends when the person has lost the last ship. The world does not stop:
 * the opponents fly on, and only points and lives stay as they are. `startNextRound` counts down to the next round. Then
 * everybody starts with no points and all lives, in the same world.
 */

import type { RNG } from '@neat-evolution/utils'

import {
  ARENA_ROUNDS,
  PLAYER_STARTING_LIVES,
  ROUND_COUNTDOWN,
} from '../constants.js'
import type { SpatialPoint } from '../maths/points.js'
import { spawnShip } from '../ship/shipActions.js'
import type { GameState, Round, RoundScore } from '../types.js'

/** The last ship of the person is gone. In the arena that is the end of a round, and its points are kept. */
export function endGame(game: GameState): void {
  game.endedAt = game.now
  if (game.mode !== 'arena') return
  game.rounds.push(
    [...game.players.values()].map(({ id, score }) => ({ playerId: id, score }))
  )
}

/** Who has won a round: whoever has the most points at its end. With as many points as an opponent, the person wins. */
export function winnerOf(round: Round): RoundScore | undefined {
  let winner: RoundScore | undefined
  // The person is the first.
  for (const each of round) {
    if (winner === undefined || each.score > winner.score) winner = each
  }
  return winner
}

/** A player's points of the whole game: of all finished rounds, and of the one that is on. */
export function pointsOf(game: GameState, playerId: string): number {
  let points = 0
  for (const round of game.rounds) {
    points += round.find((each) => each.playerId === playerId)?.score ?? 0
  }
  const isOn = game.endedAt === null || game.rounds.length === 0
  return points + (isOn ? (game.players.get(playerId)?.score ?? 0) : 0)
}

/** Whether the game goes on after the round that has ended. */
export function hasNextRound({ endedAt, rounds, nextRoundAt }: GameState) {
  return (
    endedAt !== null &&
    nextRoundAt === null &&
    rounds.length > 0 &&
    rounds.length < ARENA_ROUNDS
  )
}

/**
 * Count down to the next round. Everybody has no points and all lives from now on, and the person gets a ship. Until the round
 * begins, it takes no keys, nothing can hit it, and nobody gets points. After that it is safe for as long as any new ship.
 *
 * Nothing else in the world changes.
 */
export function startNextRound(
  game: GameState,
  playerId: string,
  place: SpatialPoint,
  rng: RNG
): void {
  const person = game.players.get(playerId)
  if (person === undefined || !hasNextRound(game)) return
  for (const player of game.players.values()) {
    player.score = 0
    player.lives = PLAYER_STARTING_LIVES
  }
  game.nextRoundAt = game.now + ROUND_COUNTDOWN
  person.shipId = spawnShip(game, playerId, place, rng).id
  person.alive = true
  person.regeneratedAt = game.nextRoundAt
}

/** Begin the round when the time has come. */
export function beginRound(game: GameState): void {
  if (game.nextRoundAt === null || game.now < game.nextRoundAt) return
  game.endedAt = null
  game.nextRoundAt = null
}
