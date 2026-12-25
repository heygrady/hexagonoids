import {
  type Board,
  neatAI,
  type Player,
  type PlayerFn,
} from '@heygrady/tictactoe-game'
import type { StaticExecutor } from '@neat-evolution/executor'

export function createPlayerFromExecutor(executor: StaticExecutor): PlayerFn {
  return (board: Board, player: Player, options?) =>
    neatAI(board, player, { ...options, executor })
}
