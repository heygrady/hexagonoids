import {
  type GameState,
  isOpponent,
  WORLDS,
} from '@heygrady/hexagonoids-engine'

import { lookOf } from '../ship/lookOf'
import type { ShipLook } from '../ship/shipShapes'
import { roundStage } from './roundFlow'

/** Maximum number of pilots shown on the Watch mode leaderboard. */
export const MAX_WATCH_BOARD = 10

/** One line on the scoreboard: a player, or a round of a player who is alone. */
export interface ScoreLine {
  id: string
  /** What stands before the points: the ship of the player, or a few words. */
  mark: { ship: ShipLook } | { words: string }
  /** The world of an envoy. Pilots who are at home have none. */
  from?: string
  score: number
  /** Its ship was lost, and the next one has not come in yet. */
  isAway: boolean
  /** The player's own line in a result, or the round that has just ended. */
  isMain: boolean
  /** How many lines are above it. */
  place: number
}

/**
 * The rounds of a player who is alone, as far as they are over. They stand where the opponents stand in other games. While the
 * ship breaks up nothing changes: the new round comes in with the result.
 */
function roundLines(state: GameState): ScoreLine[] {
  const stage = roundStage(state)
  const isNewKnown = stage !== 'crash' && stage !== 'globe'
  const shown = isNewKnown ? state.rounds : state.rounds.slice(0, -1)
  return shown.map((round, i) => ({
    id: `round-${i + 1}`,
    mark: { words: `Round ${i + 1}` },
    score: round[0]?.score ?? 0,
    isAway: false,
    isMain: stage === 'board' && i === shown.length - 1,
    place: i,
  }))
}

/**
 * The opponents, always in the same order. The player's own points are in the corner already.
 *
 * With `ranked` the player is there too, and whoever has the most points is at the top. The lines are still in the order of the
 * game, the player last. Only `place` changes, so that the page can move them.
 *
 * Without opponents, these are the rounds so far.
 */
export function scoreLines(state: GameState, ranked = false): ScoreLine[] {
  const players = [...state.players.values()]
  if (state.mode === 'overseer') {
    const opponents = players
      .filter(isOpponent)
      .toSorted((a, b) => b.score - a.score)
      .slice(0, MAX_WATCH_BOARD)
    const haveEnvoys = opponents.some(({ from }) => from !== state.world.id)
    return opponents.map((player, i) => ({
      id: player.id,
      mark: { ship: lookOf(player) },
      ...(haveEnvoys && { from: WORLDS[player.from].name }),
      score: player.score,
      isAway: !player.alive,
      isMain: i === 0,
      place: i,
    }))
  }
  if (!players.some(isOpponent)) return roundLines(state)
  const shown = [
    ...players.filter(isOpponent),
    ...(ranked ? players.filter((player) => !isOpponent(player)) : []),
  ]
  // On equal points the player is above the others.
  const order = ranked
    ? shown.toReversed().toSorted((a, b) => b.score - a.score)
    : shown
  // An envoy of the world that the arena is on is still one of them.
  const haveEnvoys = players.some(({ from }) => from !== state.world.id)
  return shown.map((player) => ({
    id: player.id,
    mark: { ship: lookOf(player) },
    ...(haveEnvoys && isOpponent(player) && { from: WORLDS[player.from].name }),
    score: player.score,
    // The player has no ship then, and that is no news.
    isAway: isOpponent(player) && !player.alive,
    isMain: !isOpponent(player),
    place: order.indexOf(player),
  }))
}

export function areSameLines(
  some: readonly ScoreLine[],
  others: readonly ScoreLine[]
): boolean {
  return (
    some.length === others.length &&
    some.every((line, i) => {
      const other = others[i]
      return (
        line.id === other?.id &&
        line.isMain === other.isMain &&
        line.score === other.score &&
        line.isAway === other.isAway &&
        line.place === other.place
      )
    })
  )
}
