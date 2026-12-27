/**
 * What the player sees after each round of the arena, and when. All of it goes by the time of the game, so in a pause it stands
 * still. Nobody has to press a key to go on.
 *
 * 1. `crash`: the ship breaks up, and nothing else happens on the screen.
 * 2. `board`: the scoreboard opens up into the result, and the camera flies to the best pilot.
 * 3. `countdown`: the board folds up, the player has a ship again, and 3, 2, 1. After the last round, the result of the game
 *    opens instead.
 */

import { ARENA_ROUNDS, type GameState } from '@heygrady/hexagonoids-engine'

import { KEY_LOCK_DURATION } from '../constants'

/** How long the ship breaks up, and how long a pilot whom the player has watched does. */
export const CRASH_MS = 1500

/** How long the result of a round is on the screen. */
export const BOARD_MS = 8000

/** `on` is a round, or a game without any. */
export type RoundStage = 'on' | 'crash' | 'board' | 'countdown'

type Clock = Pick<GameState, 'endedAt' | 'now' | 'nextRoundAt' | 'rounds'>

const sinceEnd = ({ endedAt, now }: Clock) =>
  endedAt === null ? Number.NEGATIVE_INFINITY : now - endedAt

export function roundStage(state: Clock): RoundStage {
  if (state.endedAt === null || state.rounds.length === 0) return 'on'
  if (state.nextRoundAt !== null) return 'countdown'
  return sinceEnd(state) < CRASH_MS ? 'crash' : 'board'
}

/** Whether the game is over, and not only a round of it. */
export const isGameOver = ({
  endedAt,
  mode,
  rounds,
}: Pick<GameState, 'endedAt' | 'mode' | 'rounds'>): boolean =>
  endedAt !== null && (mode !== 'arena' || rounds.length === ARENA_ROUNDS)

/** Whether the board has been up for long enough. The player can go on sooner. */
export const isBoardDone = (state: Clock): boolean =>
  roundStage(state) === 'board' && sinceEnd(state) >= CRASH_MS + BOARD_MS

/** Whether a key or a tap may end the board now. Before that they are dropped. */
export const canSkipBoard = (state: Clock): boolean =>
  roundStage(state) === 'board' && sinceEnd(state) >= KEY_LOCK_DURATION

/** The number on the screen: 3, 2, 1. Null when nobody counts. */
export const countdownOf = ({ nextRoundAt, now }: Clock): number | null =>
  nextRoundAt === null ? null : Math.ceil((nextRoundAt - now) / 1000)
