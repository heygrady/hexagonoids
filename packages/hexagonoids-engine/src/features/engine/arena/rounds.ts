/**
 * A game in the arena has `ARENA_ROUNDS` rounds. A round ends when the person has lost the last ship. The world does not stop:
 * the opponents fly on, and only points and lives stay as they are. `startNextRound` counts down to the next round. Then
 * the person starts with no points and all lives, in the same world. An opponent keeps both, until it loses its fourth ship.
 *
 * A person who is alone starts each round with as few rocks as the first: see `rockAmount`.
 */

import type { RNG } from '@neat-evolution/utils'

import {
  ARENA_ROUNDS,
  PLAYER_STARTING_LIVES,
  ROUND_COUNTDOWN,
} from '../constants.js'
import type { SpatialPoint } from '../maths/points.js'
import { spawnShip } from '../ship/shipActions.js'
import type { GameState, PlayerState, Round, RoundScore } from '../types.js'

/** The last ship of the person is gone. That is the end of a round, and its points are kept. */
export function endRound(game: GameState): void {
  game.endedAt = game.now
  game.rounds.push(
    [...game.players.values()].map(({ id, score, roundPoints }) => ({
      playerId: id,
      score,
      made: roundPoints,
    }))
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

/**
 * Count down to the next round. The person has no points and all lives from now on, and gets a ship. Until the round
 * begins, it takes no keys, nothing can hit it, and nobody gets points. After that it is safe for as long as any new ship.
 *
 * Nothing else in the world changes, but for a person who is alone: what came on top of the first rocks goes away again, off
 * screen.
 */
export function startNextRound(
  game: GameState,
  playerId: string,
  place: SpatialPoint,
  rng: RNG
): void {
  const person = game.players.get(playerId)
  if (person === undefined || !hasNextRound(game)) return
  for (const player of game.players.values()) player.roundPoints = 0
  person.score = 0
  person.lives = PLAYER_STARTING_LIVES
  person.shipId = spawnShip(game, playerId, place, rng).id
  person.alive = true
  countIn(game, person)
}

function countIn(game: GameState, person: PlayerState): void {
  game.nextRoundAt = game.now + ROUND_COUNTDOWN
  person.regeneratedAt = game.nextRoundAt
}

/**
 * Play another game in the same world, once all rounds are over. It begins like any next round, but now everybody has no points and
 * all lives. Rocks and ships stay where they are.
 */
export function startNextGame(
  game: GameState,
  playerId: string,
  place: SpatialPoint,
  rng: RNG
): void {
  if (game.endedAt === null || game.nextRoundAt !== null) return
  game.rounds = []
  for (const player of game.players.values()) {
    player.score = 0
    player.lives = PLAYER_STARTING_LIVES
  }
  startNextRound(game, playerId, place, rng)
}

/** Let the first round begin with the countdown, too. Call this right after `startArena`. */
export function startWithCountdown(game: GameState, playerId: string): void {
  const person = game.players.get(playerId)
  if (person === undefined) return
  game.endedAt = game.now
  countIn(game, person)
}

/** Begin the round when the time has come. */
export function beginRound(game: GameState): void {
  if (game.nextRoundAt === null || game.now < game.nextRoundAt) return
  game.roundStartedAt = game.nextRoundAt
  game.endedAt = null
  game.nextRoundAt = null
}
