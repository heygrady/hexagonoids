import type { GameState, PlayerInputState } from '../engine/types.js'

/**
 * Flies one ship. It looks at the game, and says which keys are down. Call it once in every tick.
 *
 * A pilot may be a few fixed rules, like `createRulePilot`, or a trained network.
 */
export interface Pilot {
  fly: (state: GameState, playerId: string) => PlayerInputState
}
