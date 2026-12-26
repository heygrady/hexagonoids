import {
  findFreePlace,
  pointsOf,
  restartGame,
  ROUND_COUNTDOWN,
  startArena,
  startNextRound,
} from '@heygrady/hexagonoids-engine'
import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  createContext,
  createSignal,
  useContext,
} from 'solid-js'

import {
  canSkipToNextRound,
  isGameOver,
  isTimeForNextRound,
} from '../arena/roundFlow'
import {
  BULLET_LIFETIME,
  DEFAULT_PLAYER_ID,
  KEY_LOCK_DURATION,
} from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { onTick, useFrame } from '../engine/FrameProvider'
import { useInputs } from '../engine/InputBridgeProvider'
import { pointUnderCamera } from '../frame/view'
import { useAppMode } from '../modes/AppModeProvider'
import { createLivingWorld } from '../overseer/livingWorld'
import type { AppMode } from '../types'
import { createHighScores, type HighScores } from './highScores'
import {
  type GameType,
  nextScreen,
  type ScreenEvent,
  type ScreenState,
  screenAt,
} from './screenState'
import { ROCKS, rocksOfWorld } from './settings'
import { useSettings } from './SettingsProvider'

/** The pieces of a ship fly for as long as a bullet, at most. */
const LAST_CRASH_MS = BULLET_LIFETIME + 100

/** The player's ship in a new round has room around it until this long after the countdown. */
const ROOM_MS = 1000

export interface GameScreenContextValue {
  screen: Accessor<ScreenState>
  /** Whether the game stands still. */
  paused: Accessor<boolean>
  /** Counts the games that were started. */
  gameNumber: Accessor<number>
  /** Move to another screen, and start or clear the game to match. */
  send: (event: ScreenEvent) => void
  /** End a paused game. Its score counts. */
  endGame: () => void
  /** After a round of the arena: go on to the next one now. At any other time it does nothing. */
  goToNextRound: () => void
  /** The player looks at another window, or is back. */
  setAway: (away: boolean) => void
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
  const engine = useEngine()
  const frame = useFrame()
  const inputs = useInputs()
  const { appMode, setAppMode, onAppModeChange } = useAppMode()
  const { settings, change } = useSettings()
  const highScores = createHighScores()
  const world = createLivingWorld()
  // A change of mode starts again from its first screen.
  const [screen, setScreen] = createSignal<ScreenState>(() =>
    screenAt(appMode() === 'play' ? 'title' : 'tool')
  )

  const [gameNumber, setGameNumber] = createSignal(0)
  const [away, setAway] = createSignal(false)

  const startGame = (game: GameType) => {
    setGameNumber((number) => number + 1)
    if (settings().lastGame !== game) change({ lastGame: game })
    engine.mutate((state) => {
      if (game === 'arena') {
        const { opponents, rocks } = settings()
        const amount = ROCKS[rocks]
        startArena(state, DEFAULT_PLAYER_ID, opponents, engine.rng, amount)
      } else if (game === 'overseer') {
        const { ships, overseerRocks } = settings()
        const rocks = rocksOfWorld(ships, overseerRocks)
        world.enter(state, { ships: Number(ships), rocks }, engine.rng)
      } else restartGame(state, DEFAULT_PLAYER_ID, engine.rng)
    })
    frame.startGame()
  }

  /** Take the players out. The rocks stay and drift behind the title, and no more come in for the arena. */
  const clearGame = () => {
    engine.mutate((state) => {
      world.leave(state)
      state.players.clear()
      state.ships.clear()
      state.bullets.clear()
      state.endedAt = null
      state.rounds = []
      state.nextRoundAt = null
      state.mode = 'single'
    })
  }

  const beginNextRound = () => {
    const camera = pointUnderCamera(frame.view)
    engine.mutate((state) => {
      const place = findFreePlace(state, camera, ROUND_COUNTDOWN + ROOM_MS)
      startNextRound(state, DEFAULT_PLAYER_ID, place, engine.rng)
    })
  }

  const result = (): ScreenEvent => {
    const score = pointsOf(engine.state, DEFAULT_PLAYER_ID)
    const row = highScores.rowOf(screen().game, score)
    const { endedAt, now } = engine.state
    const at = performance.now()
    const locked = endedAt === null ? 0 : endedAt + KEY_LOCK_DURATION - now
    return { type: 'end', score, row, at, unlockAt: at + Math.max(0, locked) }
  }

  const send = (request: ScreenEvent) => {
    // After the last crash there is nothing left to pause, but the world of the arena goes on.
    const { endedAt, mode } = engine.state
    const isOver =
      request.type === 'pause' && endedAt !== null && mode !== 'arena'
    const event = isOver ? result() : request
    const next = nextScreen(screen(), event)
    if (next === screen()) return

    if (event.type === 'close-tool') {
      setAppMode('play')
      return
    }

    inputs.reset()
    const { phase } = screen()
    if (next.phase === 'playing' && phase !== 'paused') startGame(next.game)
    if (next.phase === 'title' && phase !== 'title') clearGame()
    setScreen(next)
  }

  onAppModeChange(() => {
    inputs.reset()
    clearGame()
  })

  onTick(() => {
    const { state } = engine
    if (state.endedAt === null || screen().phase !== 'playing') return
    if (isTimeForNextRound(state)) beginNextRound()
    // Let the last explosion finish before the menu opens.
    const isOver =
      state.mode === 'arena'
        ? isGameOver(state)
        : state.now - state.endedAt >= LAST_CRASH_MS
    if (isOver) send(result())
  })

  const value: GameScreenContextValue = {
    screen,
    paused: () => {
      const { phase } = screen()
      return phase === 'paused' || (phase === 'over' && away())
    },
    gameNumber,
    send,
    endGame: () => send(result()),
    goToNextRound: () => {
      const isPlaying = screen().phase === 'playing'
      if (isPlaying && canSkipToNextRound(engine.state)) beginNextRound()
    },
    setAway,
    openTool: setAppMode,
    highScores,
  }

  return <GameScreenContext value={value}>{props.children}</GameScreenContext>
}
