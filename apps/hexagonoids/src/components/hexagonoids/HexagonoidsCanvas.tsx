import { type Component, omit } from 'solid-js'

import { resolveFeatureFlags } from '../../features'
import { Scoreboard } from './arena/Scoreboard'
import { GameCanvas, type GameCanvasProps } from './canvas/GameCanvas'
import { DEFAULT_PLAYER_ID } from './constants'
import { EngineProvider } from './engine/EngineProvider'
import { FrameProvider } from './engine/FrameProvider'
import { InputBridgeProvider, useInputs } from './engine/InputBridgeProvider'
import { useGameLoop } from './engine/useGameLoop'
import { FeatureFlagsProvider } from './FeatureFlagsProvider'
import { useLeague } from './league/useLeague'
import { GameMenu } from './menu/GameMenu'
import { GameScreenProvider } from './menu/GameScreenProvider'
import { SettingsProvider } from './menu/SettingsProvider'
import { MapName } from './overseer/MapName'
import { GameSound } from './sound'
import { GameTelemetry } from './telemetry/GameTelemetry'
import { ArenaProgress } from './training/ArenaProgress'
import { useArenaPilots } from './training/useArenaPilots'

export interface HexagonoidsCanvasProps extends Omit<
  GameCanvasProps,
  'children'
> {
  /** Optional preview feature name from `src/features.ts` (used by `/feature/<name>/`). */
  feature?: string
}

/** The arena and the overseer's world, from the player's keys. */
function PlayModeGameLoop() {
  useGameLoop(useInputs(), DEFAULT_PLAYER_ID, useArenaPilots())
  useLeague()
  return null
}

export const HexagonoidsCanvas: Component<HexagonoidsCanvasProps> = (props) => {
  const attributes = omit(props, 'feature')
  return (
    <FeatureFlagsProvider flags={resolveFeatureFlags(props.feature)}>
      <EngineProvider>
        <FrameProvider>
          <InputBridgeProvider>
            <SettingsProvider>
              <GameScreenProvider>
                <GameCanvas {...attributes}>
                  <PlayModeGameLoop />
                  <GameSound />
                  <Scoreboard />
                  <ArenaProgress />
                  <MapName />
                  <GameMenu />
                  <GameTelemetry />
                </GameCanvas>
              </GameScreenProvider>
            </SettingsProvider>
          </InputBridgeProvider>
        </FrameProvider>
      </EngineProvider>
    </FeatureFlagsProvider>
  )
}
