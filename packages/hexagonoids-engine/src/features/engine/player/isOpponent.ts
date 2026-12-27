import type { PlayerState } from '../types.js'

/** Opponents in the arena always come back, and a person does not. */
export function isOpponent(player: Pick<PlayerState, 'opponent'>): boolean {
  return player.opponent
}
