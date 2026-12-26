import { ARENA_ENTRY_PERIOD, ARENA_RETURN_PERIOD } from '../constants.js'
import { defaultPlayerState } from '../defaults.js'
import type { GameState } from '../types.js'

/** Add players with endless lives. Their ships come in one after another, the last after `ARENA_ENTRY_PERIOD`. */
export function addOpponents(game: GameState, count: number): void {
  for (let i = 0; i < count; i++) {
    const id = `opponent-${i + 1}`
    const wait = ((i + 1) / count) * ARENA_ENTRY_PERIOD
    game.players.set(id, {
      ...defaultPlayerState,
      id,
      alive: false,
      lives: Number.POSITIVE_INFINITY,
      startedAt: game.now,
      // As if it had crashed before the game, so that it comes in the way it comes back.
      diedAt: game.now + wait - ARENA_RETURN_PERIOD,
    })
  }
}
