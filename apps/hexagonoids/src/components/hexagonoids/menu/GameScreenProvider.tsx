import {
  findFreePlace,
  type GameState,
  hasNextRound,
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

import { canSkipBoard, isBoardDone, isGameOver } from '../arena/roundFlow'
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
import { createLivingWorlds } from '../overseer/livingWorld'
import type { AppMode } from '../types'
import { createHighScores, type HighScores } from './highScores'
import {
  type GameType,
  nextScreen,
  QUIET_MS,
  type ScreenEvent,
  type ScreenState,
  screenAt,
} from './screenState'
import { opponentsOn, ROCKS, rocksOfWorld, shipsOn } from './settings'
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
  /** While the board of the arena is up: go on now, to the next round or to the result. Else it does nothing. */
  skipBoard: () => void
  /** The player looks at another window, or is back. */
  setAway: (away: boolean) => void
  /** On the map of the overseer: fly down to the chosen world. */
  travel: () => void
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
  /** Where all games but the overseer's are played. */
  const home = engine.state.world
  const worlds = createLivingWorlds(home)
  // A change of mode starts again from its first screen.
  const [screen, setScreen] = createSignal<ScreenState>(() =>
    screenAt(appMode() === 'play' ? 'title' : 'tool')
  )

  const [gameNumber, setGameNumber] = createSignal(0)
  const [away, setAway] = createSignal(false)

  const enterWorld = (state: GameState) => {
    const { ships: chosen, overseerRocks } = settings()
    const ships = shipsOn(state.world, chosen)
    const rocks = rocksOfWorld(chosen, overseerRocks)
    worlds.enter(state, { ships, rocks }, engine.rng)
  }

  const startGame = (game: GameType) => {
    setGameNumber((number) => number + 1)
    if (settings().lastGame !== game) change({ lastGame: game })
    engine.mutate((state) => {
      state.world = game === 'overseer' ? worlds.last : home
      if (game === 'arena') {
        const { opponents: chosen, rocks } = settings()
        const opponents = opponentsOn(state.world, chosen)
        const amount = ROCKS[rocks]
        startArena(state, DEFAULT_PLAYER_ID, opponents, engine.rng, amount)
      } else if (game === 'overseer') enterWorld(state)
      else restartGame(state, DEFAULT_PLAYER_ID, engine.rng)
    })
    frame.startGame()
  }

  /** Take the players out. The rocks stay and drift behind the title, and no more come in for the arena. */
  const clearGame = () => {
    engine.mutate((state) => {
      worlds.leave(state)
      state.players.clear()
      state.ships.clear()
      state.bullets.clear()
      state.endedAt = null
      state.rounds = []
      state.nextRoundAt = null
      state.mode = 'single'
    })
    // Behind the menus is always a globe.
    if (frame.map.isOpen) frame.view.zoom = 'normal'
  }

  /** From the map down to the world that the camera is at. */
  const travel = () => {
    const { chosen } = frame.map
    inputs.reset()
    if (chosen.id === engine.state.world.id) {
      frame.view.zoom = 'normal'
      return
    }
    engine.mutate((state) => {
      worlds.leave(state)
      state.world = chosen
      enterWorld(state)
    })
    frame.startGame()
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
    const { endedAt, now, world } = engine.state
    // The lists are of Earth.
    const isEarth = world.id === 'earth'
    const row = isEarth ? highScores.rowOf(screen().game, score) : null
    const at = performance.now()
    const locked = endedAt === null ? 0 : endedAt + KEY_LOCK_DURATION - now
    // The press that ends the board must not choose a row of the result as well.
    const unlockAt = at + Math.max(QUIET_MS, locked)
    const isOver = isGameOver(engine.state)
    return { type: 'end', isOver, score, row, at, unlockAt }
  }

  const send = (request: ScreenEvent) => {
    // After the last crash there is nothing left to pause, but the board of the arena has a clock.
    const { endedAt, mode } = engine.state
    const isLate =
      request.type === 'pause' && endedAt !== null && mode !== 'arena'
    const event = isLate ? result() : request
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

  /** What comes after the board. */
  const leaveBoard = () => {
    if (hasNextRound(engine.state)) beginNextRound()
    else send(result())
  }

  onTick(() => {
    const { state } = engine
    const { endedAt, mode, now } = state
    if (endedAt === null || screen().phase !== 'playing') return
    if (mode === 'arena') {
      if (isBoardDone(state)) leaveBoard()
      // Let the last explosion finish before the result opens.
    } else if (now - endedAt >= LAST_CRASH_MS) send(result())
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
    skipBoard: () => {
      const isPlaying = screen().phase === 'playing'
      if (isPlaying && canSkipBoard(engine.state)) leaveBoard()
    },
    setAway,
    travel,
    openTool: setAppMode,
    highScores,
  }

  return <GameScreenContext value={value}>{props.children}</GameScreenContext>
}
