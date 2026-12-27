import {
  findFreePlace,
  type GameState,
  hasNextRound,
  pointsOf,
  ROUND_COUNTDOWN,
  startArena,
  startNextGame,
  startNextRound,
  startWithCountdown,
  type World,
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
import {
  afterGame,
  type Campaign,
  campaignPoints,
  loadCampaign,
  newCampaign,
  nextWorld,
  roundsWon,
  ROUNDS_TO_WIN,
  saveCampaign,
} from '../campaign/campaign'
import { describeOutcome, describePlace } from '../campaign/campaignNews'
import { createCrossing } from '../campaign/crossing'
import { stageOf } from '../campaign/stages'
import { DEFAULT_PLAYER_ID, KEY_LOCK_DURATION } from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { onTick, useFrame } from '../engine/FrameProvider'
import { useInputs } from '../engine/InputBridgeProvider'
import { showTitleWorld } from '../engine/titleWorld'
import { pointUnderCamera } from '../frame/view'
import { rowOf, sendEnvoys } from '../league/league'
import { useAppMode } from '../modes/AppModeProvider'
import { createLivingWorlds } from '../overseer/livingWorld'
import { recordCampaignGame } from '../telemetry/recordCampaignGame'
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
  /** The list that the game counts for: a campaign, or the arena as it is set up now. */
  scoreList: () => ScoreList
  campaign: Accessor<Campaign>
  /** Go back to the first world of the campaign. */
  restartCampaign: () => void
  /** How the last game of the campaign ended, in a few words. Undefined until its last round is over. */
  outcome: Accessor<string | undefined>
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
  const [campaign, setCampaign] = createSignal<Campaign>(
    loadCampaign() ?? newCampaign(rowOf)
  )
  const [outcome, setOutcome] = createSignal<string>()
  const crossing = createCrossing(frame)
  /** The world of the campaign where the player is, or flies to. */
  const [visited, setVisited] = createSignal<WorldId>(home.id)
  // A change of mode starts again from its first screen.
  const [screen, setScreen] = createSignal<ScreenState>(() =>
    screenAt(appMode() === 'play' ? 'title' : 'tool')
  )

  const scoreList = (): ScoreList => {
    if (screen().game === 'campaign') return 'campaign'
    return settings().opponents === 0 ? 'alone' : 'arena'
  }

  const [gameNumber, setGameNumber] = createSignal(0)
  const [away, setAway] = createSignal(false)

  const enterWorld = (state: GameState) => {
    const { ships: chosen, overseerRocks } = settings()
    const ships = shipsOn(state.world, chosen)
    const rocks = rocksOfWorld(chosen, overseerRocks)
    worlds.enter(state, { ships, rocks }, engine.rng)
    setOverseen(state.world.id)
  }

  /** Whether the campaign knows already how the game ended. */
  let isCounted = false
  const forgetOutcome = () => {
    isCounted = false
    setOutcome(undefined)
  }

  const keep = (next: Campaign) => {
    setCampaign(next)
    saveCampaign(next)
  }

  /** Fly to the world that is next in the campaign, from wherever the camera is. */
  const crossOver = (now: Campaign) => {
    const world = nextWorld(now)
    if (world === undefined) return
    setVisited(world)
    crossing.begin(world, describePlace(now))
  }

  /** The camera is above the next world, and comes down with the countdown. */
  const land = (world: World) => {
    forgetOutcome()
    const { rocks, opponents } = stageOf(world, campaign().won.length)
    engine.mutate((state) => {
      state.world = world
      startArena(state, DEFAULT_PLAYER_ID, opponents, engine.rng, rocks)
      startWithCountdown(state, DEFAULT_PLAYER_ID)
    })
    frame.startGame()
    frame.view.zoom = 'normal'
  }

  /** The last round on a world of the campaign is over. It counts at once, also if the player leaves now. */
  const countGame = () => {
    isCounted = true
    const { rounds, world } = engine.state
    const before = campaign()
    const after = afterGame(before, rounds)
    const won = roundsWon(rounds)
    keep(after)
    setOutcome(describeOutcome(won, won >= ROUNDS_TO_WIN, after))
    recordCampaignGame(
      world.id,
      before,
      rounds,
      stageOf(world, before.won.length)
    )
  }

  /** After the last board of a game: on to the next world, or once more on this one. */
  const goOnWithCampaign = () => {
    const next = nextWorld(campaign())
    if (next === undefined) send(result())
    else if (next !== engine.state.world.id) crossOver(campaign())
    else {
      forgetOutcome()
      const camera = pointUnderCamera(frame.view)
      engine.mutate((state) => {
        const place = findFreePlace(state, camera, ROUND_COUNTDOWN + ROOM_MS)
        startNextGame(state, DEFAULT_PLAYER_ID, place, engine.rng)
      })
    }
  }

  const startGame = (game: GameType) => {
    setGameNumber((number) => number + 1)
    if (settings().lastGame !== game) change({ lastGame: game })
    if (game === 'campaign') {
      const last = campaign()
      const isDone = nextWorld(last) === undefined
      const now = isDone ? newCampaign(rowOf, last.order) : last
      if (isDone) keep(now)
      crossOver(now)
      return
    }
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
    crossing.stop()
    forgetOutcome()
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
    const isCampaign = screen().game === 'campaign'
    const score = isCampaign
      ? campaignPoints(campaign())
      : pointsOf(engine.state, DEFAULT_PLAYER_ID)
    const { endedAt, now, world } = engine.state
    const at = performance.now()
    const locked = endedAt === null ? 0 : endedAt + KEY_LOCK_DURATION - now
    // The press that ends the board must not choose a row of the result as well.
    const unlockAt = at + Math.max(QUIET_MS, locked)
    const isOver = isCampaign
      ? nextWorld(campaign()) === undefined
      : isGameOver(engine.state)
    // The lists of the arena are of Home. A campaign counts when all of its worlds are won.
    const isScored = isCampaign
      ? isOver
      : screen().game === 'arena' && world.id === 'home'
    const row = isScored ? highScores.rowOf(scoreList(), score) : null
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
    else if (screen().game === 'campaign') goOnWithCampaign()
    else send(result())
  }

  onTick((milliseconds) => {
    const { phase, game } = screen()
    if (phase !== 'playing') return
    if (crossing.isOn) {
      const there = crossing.move(milliseconds)
      if (there !== undefined) land(there)
      return
    }
    if (game === 'campaign' && isGameOver(engine.state) && !isCounted) {
      countGame()
    }
    if (isRoundLeft(engine.state)) leaveRound()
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
      const isPlaying = screen().phase === 'playing' && !crossing.isOn
      if (isPlaying && canSkipBoard(engine.state)) leaveRound()
    },
    setAway,
    travel,
    worldOfGame: (game) => {
      if (game === 'overseer') return overseen()
      if (game === 'arena') return home.id
      const isThere = screen().phase !== 'title'
      return isThere ? visited() : (nextWorld(campaign()) ?? home.id)
    },
    openTool: setAppMode,
    highScores,
    scoreList,
    campaign,
    restartCampaign: () => keep(newCampaign(rowOf, campaign().order)),
    outcome,
  }

  return <GameScreenContext value={value}>{props.children}</GameScreenContext>
}
