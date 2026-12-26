import type { PlayerInputState } from '@heygrady/hexagonoids-engine'
import {
  createOpponentPilots,
  createRulePilot,
  MAX_DELTA,
} from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'

import { onTick } from './FrameProvider'

/**
 * Moves the game on before each picture, with the keys that the player holds.
 *
 * Pilots press the keys of the opponents in the arena. Other games have none.
 */
export function useGameLoop(inputs: PlayerInputState, playerId: string): void {
  const engine = useGameState()
  const flyOpponents = createOpponentPilots(() => createRulePilot(engine.rng))

  onTick((milliseconds) => {
    const keys = { ...flyOpponents(engine.state), [playerId]: inputs }
    engine.tick(keys, Math.min(milliseconds, MAX_DELTA))
  })
}
