import type { Component } from 'solid-js'

import { CAMERA_RADIUS } from '../constants'
import { useEngine, useEngineEvent } from '../engine/EngineProvider'
import { onPicture, onTick, useFrame } from '../engine/FrameProvider'
import { createSeenTest } from '../frame/view'
import { useSettings } from '../menu/SettingsProvider'
import { useAppMode } from '../modes/AppModeProvider'
import { goalOf } from '../training/arenaPilots'
import { generationsByGoal } from '../training/useArenaPilots'
import { watchGame } from './watchGame'

const Watcher: Component = () => {
  const { state } = useEngine()
  const { view } = useFrame()
  const { settings } = useSettings()
  const { appMode } = useAppMode()

  const { hooks: listeners, look } = watchGame({
    state,
    createSeenTest: () => createSeenTest(view),
    zoom: () => view.distance / CAMERA_RADIUS,
    pilotOf: (playerId) => {
      const goal = goalOf(playerId)
      if (goal === undefined) return {}
      const generation = generationsByGoal()[goal]
      return { goal, ...(generation !== undefined && { generation }) }
    },
    describeGame: () => {
      const game = appMode() === 'play' ? state.mode : appMode()
      if (appMode() !== 'play') return { game }
      const { opponents, rocks, population, ships, overseerRocks } = settings()
      if (game === 'arena' && opponents === 0) return { game, opponents, rocks }
      const generations = generationsByGoal()
      return game === 'arena'
        ? { game, opponents, rocks, population, generations }
        : { game, opponents: Number(ships), rocks: overseerRocks, generations }
    },
  })
  useEngineEvent('onCollision', listeners.onCollision)
  useEngineEvent('onScoreChanged', listeners.onScoreChanged)
  useEngineEvent('onPlayerDied', listeners.onPlayerDied)

  let elapsed = 0
  onTick((milliseconds) => {
    elapsed = milliseconds
  })
  onPicture(() => look(elapsed))
  return null
}

/**
 * Records what happens in the game, for whoever wants to know later how it went. It shows nothing. Outside of JSX, where
 * Solid would wrap the condition, it makes a normal build leave out the watcher.
 */
export const GameTelemetry: Component = import.meta.env.TELEMETRY
  ? Watcher
  : () => null
