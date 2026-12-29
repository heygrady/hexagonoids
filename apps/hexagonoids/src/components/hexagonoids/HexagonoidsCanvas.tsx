import { type Hands, PILOT_HANDS } from '@heygrady/hexagonoids-environment'
import { type Component, createEffect, omit } from 'solid-js'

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
import { GameScreenProvider, useGameScreen } from './menu/GameScreenProvider'
import {
  DIFFICULTY_DECISION_MS,
  DIFFICULTY_SHOT_PAUSE_MS,
} from './menu/settings'
import { SettingsProvider, useSettings } from './menu/SettingsProvider'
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
  const { screen } = useGameScreen()
  const { settings } = useSettings()
  let activeHands: Hands | undefined
  createEffect(
    () => {
      const s = screen()
      const difficulty = settings().difficulty
      return s.phase !== 'title' &&
        (s.game === 'arena' || s.game === 'campaign')
        ? difficulty
        : undefined
    },
    (difficulty) => {
      activeHands =
        difficulty === undefined
          ? undefined
          : {
              ...PILOT_HANDS,
              decisionPeriod: DIFFICULTY_DECISION_MS[difficulty],
              shotPause: DIFFICULTY_SHOT_PAUSE_MS[difficulty],
            }
    }
  )
  useGameLoop(
    useInputs(),
    DEFAULT_PLAYER_ID,
    useArenaPilots(),
    () => activeHands
  )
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
