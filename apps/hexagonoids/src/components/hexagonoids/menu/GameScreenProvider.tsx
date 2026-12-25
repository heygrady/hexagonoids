import { restartGame } from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import {
  type Accessor,
  createContext,
  createEffect,
  createSignal,
  type JSX,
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
  nextScreen,
  type ScreenEvent,
  type ScreenState,
  screenAt,
} from './screenState'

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

const GameScreenContext = createContext<GameScreenContextValue>()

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
  const { appMode, setAppMode } = useAppMode()
  const highScores = createHighScores()
  const [screen, setScreen] = createSignal(
    screenAt(appMode() === 'play' ? 'title' : 'tool')
  )

  const startGame = () => {
    engine.mutate((state) => {
      restartGame(state, DEFAULT_PLAYER_ID, engine.rng)
    })
    moveCameraToShip(scene, engine.state, DEFAULT_PLAYER_ID)
  }

  /** Take the player out. The rocks stay and drift behind the title. */
  const clearGame = () => {
    engine.mutate((state) => {
      state.players.clear()
      state.ships.clear()
      state.bullets.clear()
      state.wave = 0
      state.endedAt = null
    })
  }

  const result = (): ScreenEvent => {
    const score = engine.state.players.get(DEFAULT_PLAYER_ID)?.score ?? 0
    const madeTheList = highScores.madeTheList(score)
    return { type: 'end', score, madeTheList, at: performance.now() }
  }

  const send = (request: ScreenEvent) => {
    // After the last crash there is nothing left to pause.
    const isOver = request.type === 'pause' && engine.state.endedAt !== null
    const event = isOver ? result() : request
    const next = nextScreen(screen(), event)
    if (next === screen()) return

    // The mode follows the URL, so change that first. The effect below comes
    // back here once it has changed.
    if (event.type === 'close-tool' && appMode() !== 'play') {
      setAppMode('play')
      return
    }

    inputs.reset()
    if (event.type === 'start') startGame()
    if (event.type === 'end' || event.type === 'close-tool') clearGame()
    setScreen(next)
  }

  // The browser's Back button changes the mode too.
  createEffect(() => {
    send({ type: appMode() === 'play' ? 'close-tool' : 'open-tool' })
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
    openTool: (mode) => {
      clearGame()
      setAppMode(mode)
    },
    highScores,
  }

  return (
    <GameScreenContext.Provider value={value}>
      {props.children}
    </GameScreenContext.Provider>
  )
}
