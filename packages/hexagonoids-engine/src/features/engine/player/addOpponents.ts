import { ARENA_ENTRY_PERIOD, ARENA_RETURN_PERIOD } from '../constants.js'
import { defaultPlayerState } from '../defaults.js'
import type { GameState } from '../types.js'
import { isOpponent } from './isOpponent.js'

/** Add opponents until there are so many. Their ships come in one after another, the last after `ARENA_ENTRY_PERIOD`. */
export function addOpponents(game: GameState, count: number): void {
  for (let i = 0; i < count; i++) {
    const id = `opponent-${i + 1}`
    if (game.players.has(id)) continue
    const wait = ((i + 1) / count) * ARENA_ENTRY_PERIOD
    game.players.set(id, {
      ...defaultPlayerState,
      id,
      opponent: true,
      from: game.world.id,
      alive: false,
      lives: Math.max(0, game.opponentLives - 1),
      startedAt: game.now,
      // As if it had crashed before the game, so that it comes in the way it comes back.
      diedAt: game.now + wait - ARENA_RETURN_PERIOD,
    })
  }
}

/** Change how many opponents there are in a game that goes on. The last ones leave, or new ones come in. */
export function setOpponents(game: GameState, count: number): void {
  const opponents = [...game.players.values()].filter(isOpponent)
  for (const { id, shipId } of opponents.slice(count)) {
    if (shipId !== null) game.ships.delete(shipId)
    game.players.delete(id)
  }
  addOpponents(game, count)
}
