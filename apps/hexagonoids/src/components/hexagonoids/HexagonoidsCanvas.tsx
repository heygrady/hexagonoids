import { type Component, Match, omit, Switch } from 'solid-js'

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
import { AppModeProvider, useAppMode } from './modes/AppModeProvider'
import { ObserveController } from './modes/ObserveController'
import { ObserveOverlay } from './modes/ObserveOverlay'
import { SpawnDebugController } from './modes/SpawnDebugController'
import { MapName } from './overseer/MapName'
import { GameSound } from './sound'
import { GameTelemetry } from './telemetry/GameTelemetry'
import { ArenaProgress } from './training/ArenaProgress'
import { useArenaPilots } from './training/useArenaPilots'
import type { AppMode } from './types'

export interface HexagonoidsCanvasProps extends Omit<
  GameCanvasProps,
  'children'
> {
  initialAppMode?: AppMode
  /** Optional preview feature name from `src/features.ts` (used by `/feature/<name>/`). */
  feature?: string
}

/** The arena and the overseer's world, from the player's keys. */
function PlayModeGameLoop() {
  useGameLoop(useInputs(), DEFAULT_PLAYER_ID, useArenaPilots())
  useLeague()
  return null
}

/** Moves the game on, one way for each mode. */
function ModeGameLoop() {
  const { appMode } = useAppMode()

  return (
    <Switch>
      <Match when={appMode() === 'play'}>
        <PlayModeGameLoop />
      </Match>
      <Match when={appMode() === 'observe'}>
        <ObserveController />
      </Match>
      <Match when={appMode() === 'spawn-debug'}>
        <SpawnDebugController />
      </Match>
    </Switch>
  )
}

export const HexagonoidsCanvas: Component<HexagonoidsCanvasProps> = (props) => {
  const attributes = omit(props, 'initialAppMode', 'feature')
  return (
    <FeatureFlagsProvider flags={resolveFeatureFlags(props.feature)}>
      <EngineProvider>
        <FrameProvider>
          <AppModeProvider initialAppMode={props.initialAppMode}>
            <InputBridgeProvider>
              <SettingsProvider>
                <GameScreenProvider>
                  <GameCanvas {...attributes}>
                    <ModeGameLoop />
                    <GameSound />
                    <ObserveOverlay />
                    <Scoreboard />
                    <ArenaProgress />
                    <MapName />
                    <GameMenu />
                    <GameTelemetry />
                  </GameCanvas>
                </GameScreenProvider>
              </SettingsProvider>
            </InputBridgeProvider>
          </AppModeProvider>
        </FrameProvider>
      </EngineProvider>
    </FeatureFlagsProvider>
  )
}
