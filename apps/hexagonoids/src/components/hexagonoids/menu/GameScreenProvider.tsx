import { restartGame, startArena } from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  createContext,
  createSignal,
  useContext,
} from 'solid-js'

import { onBeforeRender } from '../../solid-babylon/hooks/onBeforeRender'
import { useScene } from '../../solid-babylon/hooks/useScene'
import { BULLET_LIFETIME, DEFAULT_PLAYER_ID } from '../constants'
import { useInputs } from '../engine/InputBridgeProvider'
import { useAppMode } from '../modes/AppModeProvider'
import { moveCameraToShip } from '../ship/moveCameraToShip'
import type { AppMode } from '../types'
import { createHighScores, type HighScores } from './highScores'
import {
  type GameType,
  nextScreen,
  type ScreenEvent,
  type ScreenState,
  screenAt,
} from './screenState'
import { useSettings } from './SettingsProvider'

/** The pieces of a ship fly for as long as a bullet, at most. */
const LAST_CRASH_MS = BULLET_LIFETIME + 100

export interface GameScreenContextValue {
  screen: Accessor<ScreenState>
  paused: Accessor<boolean>
  /** Move to another screen, and start or clear the game to match. */
  send: (event: ScreenEvent) => void
  /** End a paused game. Its score counts. */
  endGame: () => void
  openTool: (mode: Exclude<AppMode, 'play'>) => void
  highScores: HighScores
}

const GameScreenContext = createContext<GameScreenContextValue | null>(null)

export const useGameScreen = (): GameScreenContextValue => {
  const context = useContext(GameScreenContext)
  if (context == null) {
    throw new Error('useGameScreen: must be inside GameScreenProvider')
  }
  return context
}

/** Owns what is on screen. Nothing else starts, pauses or ends a game. */
export function GameScreenProvider(props: { children: JSX.Element }) {
  const engine = useGameState()
  const scene = useScene()
  const inputs = useInputs()
  const { appMode, setAppMode, onAppModeChange } = useAppMode()
  const { settings } = useSettings()
  const highScores = createHighScores()
  // A change of mode starts again from its first screen.
  const [screen, setScreen] = createSignal<ScreenState>(() =>
    screenAt(appMode() === 'play' ? 'title' : 'tool')
  )

  const startGame = (game: GameType) => {
    engine.mutate((state) => {
      if (game === 'arena') {
        const { opponents } = settings()
        startArena(state, DEFAULT_PLAYER_ID, opponents, engine.rng)
      } else restartGame(state, DEFAULT_PLAYER_ID, engine.rng)
    })
    moveCameraToShip(scene, engine.state, DEFAULT_PLAYER_ID)
  }

  /** Take the player out. The rocks stay and drift behind the title. */
  const clearGame = () => {
    engine.mutate((state) => {
      state.players.clear()
      state.ships.clear()
      state.bullets.clear()
      state.endedAt = null
    })
  }

  const result = (): ScreenEvent => {
    const score = engine.state.players.get(DEFAULT_PLAYER_ID)?.score ?? 0
    const madeTheList = highScores.madeTheList(screen().game, score)
    return { type: 'end', score, madeTheList, at: performance.now() }
  }

  const send = (request: ScreenEvent) => {
    // After the last crash there is nothing left to pause.
    const isOver = request.type === 'pause' && engine.state.endedAt !== null
    const event = isOver ? result() : request
    const next = nextScreen(screen(), event)
    if (next === screen()) return

    if (event.type === 'close-tool') {
      setAppMode('play')
      return
    }

    inputs.reset()
    if (event.type === 'start') startGame(event.game)
    if (event.type === 'end') clearGame()
    setScreen(next)
  }

  onAppModeChange(() => {
    inputs.reset()
    clearGame()
  })

  // Let the last explosion finish before the menu opens.
  onBeforeRender(() => {
    const { endedAt, now } = engine.state
    if (endedAt === null || now - endedAt < LAST_CRASH_MS) return
    if (screen().phase === 'playing') send(result())
  })

  const value: GameScreenContextValue = {
    screen,
    paused: () => screen().phase === 'paused',
    send,
    endGame: () => send(result()),
    openTool: setAppMode,
    highScores,
  }

  return <GameScreenContext value={value}>{props.children}</GameScreenContext>
}
