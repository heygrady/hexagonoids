import type { PlayerInputState } from '@heygrady/hexagonoids-engine'
import {
  createOpponentPilots,
  createRulePilot,
  MAX_DELTA,
} from '@heygrady/hexagonoids-engine'
import { createHeroPilot, type Hands } from '@heygrady/hexagonoids-environment'
import type { StaticExecutor } from '@neat-evolution/executor'

import { useEngine } from './EngineProvider'
import { onTick, useFrame } from './FrameProvider'

/**
 * Moves the game on before each picture, with the keys that the player holds.
 *
 * Pilots press the keys of the opponents in the arena. Other games have none. Each new ship asks `pickNetwork` for
 * a network to fly it. When there is none, it follows fixed rules.
 */
export function useGameLoop(
  inputs: PlayerInputState,
  playerId: string,
  pickNetwork: (playerId: string) => StaticExecutor | undefined = () =>
    undefined,
  pilotHands?: () => Hands | undefined
): void {
  const engine = useEngine()
  const flyOpponents = createOpponentPilots((id) =>
    createHeroPilot(
      () => pickNetwork(id),
      createRulePilot(engine.rng),
      engine,
      pilotHands
    )
  )

  const { map } = useFrame()
  onTick((milliseconds) => {
    // On the map only the world that one looks at goes on.
    if (map.chosen.id !== engine.state.world.id) return
    const keys = { ...flyOpponents(engine.state), [playerId]: inputs }
    engine.tick(keys, Math.min(milliseconds, MAX_DELTA))
  })
}
