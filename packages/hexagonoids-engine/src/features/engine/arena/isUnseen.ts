import { isOpponent } from '../player/isOpponent.js'
import type { GameState, PlayerState } from '../types.js'

/** The overseer is there for nobody: no pilot sees that ship, and nothing hits it. */
export function isUnseen(
  game: Pick<GameState, 'mode'>,
  player: Pick<PlayerState, 'opponent'>
): boolean {
  return game.mode === 'overseer' && !isOpponent(player)
}
