import type { PlayerState } from '../types.js'

/** An opponent in the arena always comes back. Everybody else has a number of lives. */
export function isOpponent(player: Pick<PlayerState, 'lives'>): boolean {
  return player.lives === Number.POSITIVE_INFINITY
}
