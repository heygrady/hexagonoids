/**
 * What the player sees between two rounds of the arena, and when. All of it goes by the time of the game, so in a pause it stands
 * still. Nobody has to press a key to go on.
 *
 * 1. `crash`: the ship breaks up, and nothing else happens on the screen.
 * 2. `board`: the scoreboard opens up into the result, and the camera flies to the best pilot. After the last round it stays.
 * 3. `countdown`: the board folds up, the player has a ship again, and 3, 2, 1.
 */

import {
  ARENA_ROUNDS,
  type GameState,
  hasNextRound,
} from '@heygrady/hexagonoids-engine'

/** How long the ship breaks up, and how long a pilot whom the player has watched does. */
export const CRASH_MS = 1500

/** How long the result of a round is on the screen. */
export const BOARD_MS = 8000

/** Nobody goes on by accident in this time, because one dies with keys held down. */
const NO_SKIP_MS = 1000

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

/** Whether the last round is over, and its ship has broken up. */
export const isGameOver = (state: Clock): boolean =>
  state.rounds.length === ARENA_ROUNDS && roundStage(state) === 'board'

/** Whether to count down to the next round now. The player can do it sooner. */
export const isTimeForNextRound = (state: GameState): boolean =>
  hasNextRound(state) && sinceEnd(state) >= CRASH_MS + BOARD_MS

export const canSkipToNextRound = (state: GameState): boolean =>
  hasNextRound(state) && sinceEnd(state) >= NO_SKIP_MS

/** The number on the screen: 3, 2, 1. Null when nobody counts. */
export const countdownOf = ({ nextRoundAt, now }: Clock): number | null =>
  nextRoundAt === null ? null : Math.ceil((nextRoundAt - now) / 1000)
