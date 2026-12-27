import {
  findFreePlace,
  type GameState,
  hasNextRound,
  pointsOf,
  ROUND_COUNTDOWN,
  startArena,
  startNextRound,
  type WorldId,
} from '@heygrady/hexagonoids-engine'
import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  createContext,
  createSignal,
  useContext,
} from 'solid-js'

import { canSkipBoard, isGameOver, isRoundLeft } from '../arena/roundFlow'
import { DEFAULT_PLAYER_ID, KEY_LOCK_DURATION } from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { onTick, useFrame } from '../engine/FrameProvider'
import { useInputs } from '../engine/InputBridgeProvider'
import { showTitleWorld } from '../engine/titleWorld'
import { pointUnderCamera } from '../frame/view'
import { sendEnvoys } from '../league/league'
import { useAppMode } from '../modes/AppModeProvider'
import { createLivingWorlds } from '../overseer/livingWorld'
import { hasEnvoys } from '../training/populations'
import type { AppMode } from '../types'
import { createHighScores, type HighScores, type ScoreList } from './highScores'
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
  /** While the result of a round is up: go on now, to the next round or to the result. Else it does nothing. */
  skipBoard: () => void
  /** The player looks at another window, or is back. */
  setAway: (away: boolean) => void
  /** On the map of the overseer: fly down to the chosen world. */
  travel: () => void
  openTool: (mode: Exclude<AppMode, 'play'>) => void
  highScores: HighScores
  /** The world of a game that is on, or that would start now. */
  worldOfGame: (game: GameType) => WorldId
  /** The list that games in the arena count for, as it is set up now. */
  scoreList: () => ScoreList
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
  /** Where the arena is. */
  const home = engine.state.world
  const worlds = createLivingWorlds(home)
  /** Where the overseer is, or was last. */
  const [overseen, setOverseen] = createSignal<WorldId>(home.id)
  const scoreList = () => (settings().opponents === 0 ? 'alone' : 'arena')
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
    setOverseen(state.world.id)
  }

  const startGame = (game: GameType) => {
    setGameNumber((number) => number + 1)
    if (settings().lastGame !== game) change({ lastGame: game })
    engine.mutate((state) => {
      state.world = game === 'overseer' ? worlds.last : home
      if (game === 'arena') {
        const { opponents: chosen, rocks, population } = settings()
        const opponents = opponentsOn(state.world, chosen)
        const amount = ROCKS[rocks]
        startArena(state, DEFAULT_PLAYER_ID, opponents, engine.rng, amount)
        const world = state.world.id
        if (hasEnvoys({ game, world, population })) sendEnvoys(state)
      } else enterWorld(state)
    })
    frame.startGame()
  }

  const clearGame = () => {
    engine.mutate((state) => {
      worlds.leave(state)
      showTitleWorld(state, engine.rng)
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
    // The lists are of Home.
    const isScored = screen().game === 'arena' && world.id === 'home'
    const row = isScored ? highScores.rowOf(scoreList(), score) : null
    const at = performance.now()
    const locked = endedAt === null ? 0 : endedAt + KEY_LOCK_DURATION - now
    // The press that ends the board must not choose a row of the result as well.
    const unlockAt = at + Math.max(QUIET_MS, locked)
    const isOver = isGameOver(engine.state)
    return { type: 'end', isOver, score, row, at, unlockAt }
  }

  const send = (event: ScreenEvent) => {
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

  /** What comes after a round. */
  const leaveRound = () => {
    if (hasNextRound(engine.state)) beginNextRound()
    else send(result())
  }

  onTick(() => {
    if (screen().phase === 'playing' && isRoundLeft(engine.state)) leaveRound()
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
      if (isPlaying && canSkipBoard(engine.state)) leaveRound()
    },
    setAway,
    travel,
    worldOfGame: (game) => (game === 'overseer' ? overseen() : home.id),
    openTool: setAppMode,
    highScores,
    scoreList,
  }

  return <GameScreenContext value={value}>{props.children}</GameScreenContext>
}
