/**
 * What the player sees after each round, and when. All of it goes by the time of the game, so in a pause it stands still.
 * Nobody has to press a key to go on.
 *
 * 1. `crash`: the ship breaks up, and nothing else happens on the screen.
 * 2. `board`: the scoreboard opens up into the result, and the camera flies to the best pilot.
 * 3. `countdown`: the board folds up, the player has a ship again, and 3, 2, 1. After the last round, the result of the game
 *    opens instead.
 *
 * Without opponents there is no pilot to watch, so the camera pulls back, until the whole globe is in the picture. After the
 * last round the board would say the same as the result. So there is only this `globe` for a moment, and then the result.
 */

import { ARENA_ROUNDS, type GameState } from '@heygrady/hexagonoids-engine'

import { KEY_LOCK_DURATION } from '../constants'

/** How long the ship breaks up, and how long a pilot whom the player has watched does. */
export const CRASH_MS = 1500

/** How long the result of a round is on the screen. */
export const BOARD_MS = 8000

/** `on` is a round. */
export type RoundStage = 'on' | 'crash' | 'board' | 'globe' | 'countdown'

type Clock = Pick<GameState, 'endedAt' | 'now' | 'nextRoundAt' | 'rounds'>

const sinceEnd = ({ endedAt, now }: Clock) =>
  endedAt === null ? Number.NEGATIVE_INFINITY : now - endedAt

export function roundStage(state: Clock): RoundStage {
  const { endedAt, nextRoundAt, rounds } = state
  const last = rounds.at(-1)
  // The first round of a campaign's game has one, too.
  if (nextRoundAt !== null) return 'countdown'
  if (endedAt === null || last === undefined) return 'on'
  if (sinceEnd(state) < CRASH_MS) return 'crash'
  const isAlone = last.length === 1
  return isAlone && rounds.length === ARENA_ROUNDS ? 'globe' : 'board'
}

/** Whether the game is over, and not only a round of it. */
export const isGameOver = ({
  endedAt,
  rounds,
}: Pick<GameState, 'endedAt' | 'rounds'>): boolean =>
  endedAt !== null && rounds.length === ARENA_ROUNDS

/** Whether the player has looked at the end of a round for long enough. The board can be left sooner. */
export function isRoundLeft(state: Clock): boolean {
  const stage = roundStage(state)
  if (stage === 'globe') return sinceEnd(state) >= KEY_LOCK_DURATION
  return stage === 'board' && sinceEnd(state) >= CRASH_MS + BOARD_MS
}

/** Whether a key or a tap may end the board now. Before that they are dropped. */
export const canSkipBoard = (state: Clock): boolean =>
  roundStage(state) === 'board' && sinceEnd(state) >= KEY_LOCK_DURATION

/** The number on the screen: 3, 2, 1. Null when nobody counts. */
export const countdownOf = ({ nextRoundAt, now }: Clock): number | null =>
  nextRoundAt === null ? null : Math.ceil((nextRoundAt - now) / 1000)
