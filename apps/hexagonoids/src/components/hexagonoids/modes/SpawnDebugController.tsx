import {
  type EngineInstance,
  restartGame,
  supplyRocks,
} from '@heygrady/hexagonoids-engine'
import { onCleanup } from 'solid-js'

import { DEFAULT_PLAYER_ID } from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { useFrame } from '../engine/FrameProvider'
import type { InputBridge } from '../engine/inputBridge'
import { useInputs } from '../engine/InputBridgeProvider'
import { useGameLoop } from '../engine/useGameLoop'
import type { GameFrame } from '../frame/frame'
import { spawnMarkers } from '../frame/spawnMarkers'

/** Start a game, bring in the first wave, and mark where everything appeared. */
function startSpawnDebug(
  engine: EngineInstance,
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
  const inputs = useInputs()
  const frame = useFrame()

  startSpawnDebug(useEngine(), inputs, frame)
  useGameLoop(inputs, DEFAULT_PLAYER_ID)
  onCleanup(() => frame.mark([]))

  return null
}
