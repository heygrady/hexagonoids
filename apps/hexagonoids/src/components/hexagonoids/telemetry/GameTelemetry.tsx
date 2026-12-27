import type { Component } from 'solid-js'

import { pilotsOn } from '../campaign/campaign'
import { useEngine, useEngineEvent } from '../engine/EngineProvider'
import { onPicture, onTick, useFrame } from '../engine/FrameProvider'
import { createSeenTest } from '../frame/view'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { useAppMode } from '../modes/AppModeProvider'
import { normalDistance } from '../render/camera'
import { populationOf } from '../training/populations'
import { generationsByCrew } from '../training/useArenaPilots'
import { describeId } from './recordLesson'
import { watchGame } from './watchGame'

const Watcher: Component = () => {
  const { state } = useEngine()
  const { view } = useFrame()
  const { settings } = useSettings()
  const { appMode } = useAppMode()
  const { screen } = useGameScreen()

  const { hooks: listeners, look } = watchGame({
    state,
    createSeenTest: () => createSeenTest(view),
    zoom: () => view.distance / normalDistance(view.world),
    pilotOf: (playerId) => {
      const player = state.players.get(playerId)
      const id = player && populationOf(player)
      if (id === undefined) return {}
      const generation = generationsByCrew()[id]
      return {
        ...describeId(id),
        ...(generation !== undefined && { generation }),
      }
    },
    describeGame: () => {
      const game = appMode() === 'play' ? state.mode : appMode()
      const world = state.world.id
      if (appMode() !== 'play') return { game, world }
      const { opponents, rocks, ships, overseerRocks } = settings()
      const isCampaign = screen().game === 'campaign'
      if (game === 'arena' && opponents === 0 && !isCampaign) {
        return { game, world, opponents, rocks }
      }
      const generations = generationsByCrew()
      if (isCampaign) {
        return {
          game: 'campaign',
          world,
          opponents: pilotsOn(state.world),
          rocks: settings().campaignRocks,
          generations,
        }
      }
      return game === 'arena'
        ? { game, world, opponents, rocks, generations }
        : {
            game,
            world,
            opponents: Number(ships),
            rocks: overseerRocks,
            generations,
          }
    },
    hasMusic: () => settings().music,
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
