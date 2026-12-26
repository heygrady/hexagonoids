import { restartGame, supplyRocks } from '@heygrady/hexagonoids-engine'
import {
  type ReactiveEngine,
  useGameState,
} from '@heygrady/hexagonoids-engine/solid'
import { onCleanup } from 'solid-js'

import { DEFAULT_PLAYER_ID } from '../constants'
import { onTick, useFrame } from '../engine/FrameProvider'
import type { InputBridge } from '../engine/inputBridge'
import { useInputs } from '../engine/InputBridgeProvider'
import { useGameLoop } from '../engine/useGameLoop'
import type { GameFrame } from '../frame/frame'
import { spawnMarkers } from '../frame/spawnMarkers'

/** Start a game, bring in the first wave, and mark where everything appeared. */
function startSpawnDebug(
  engine: ReactiveEngine,
  inputs: InputBridge,
  frame: GameFrame
) {
  inputs.reset()
  engine.mutate((state) => {
    restartGame(state, DEFAULT_PLAYER_ID, engine.rng)
  })
  frame.startGame()
  engine.mutate((state) => {
    supplyRocks(state, engine.rng)
  })
  frame.mark(spawnMarkers(engine.state))

  const { ships, rocks } = engine.state
  console.log(
    '[SPAWN-DEBUG] ships',
    [...ships.values()].map(({ x, y, z }) => ({ x, y, z }))
  )
  console.log(
    '[SPAWN-DEBUG] rocks of the first wave',
    [...rocks.values()].map(({ id, x, y, z, angularVelocity }) => ({
      id,
      x,
      y,
      z,
      speed: angularVelocity.length(),
    }))
  )
}

export function SpawnDebugController() {
  const engine = useGameState()
  const inputs = useInputs()
  const frame = useFrame()

  // Start with the first picture. Solid does not allow a component to change the game while it is made.
  let hasStarted = false
  onTick(() => {
    if (hasStarted) return
    hasStarted = true
    startSpawnDebug(engine, inputs, frame)
  })
  useGameLoop(inputs, DEFAULT_PLAYER_ID)
  onCleanup(() => frame.mark([]))

  return null
}
