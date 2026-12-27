import type { RNG } from '@neat-evolution/utils'

import { startArena } from '../arena/arenaGame.js'
import { resetIdCounter } from '../generateId.js'
import type { GameState } from '../types.js'

/**
 * Start a game with a player alone in the arena, and with the clock and the ids at zero. So the same random numbers give the
 * same game again.
 */
export function reseedGame(state: GameState, playerId: string, rng: RNG): void {
  state.now = 0
  resetIdCounter()
  startArena(state, playerId, 0, rng)
}
