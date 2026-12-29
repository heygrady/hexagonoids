import {
  findFreePlace,
  type GameState,
  hasNextRound,
  HOME,
  isOpponent,
  PLAYER_STARTING_LIVES,
  pointsOf,
  ROUND_COUNTDOWN,
  startArena,
  startNextGame,
  startNextRound,
  startWithCountdown,
  type World,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  createContext,
  createEffect,
  createMemo,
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
import { byOrbit, keepWonWorlds, loadWonWorlds } from '../campaign/wonWorlds'
import { DEFAULT_PLAYER_ID, KEY_LOCK_DURATION } from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { onTick, useFrame } from '../engine/FrameProvider'
import { useInputs } from '../engine/InputBridgeProvider'
import { showTitleWorldOnEngine } from '../engine/titleWorld'
import { isWasmEngine } from '../engine/wasmEngine'
import { pointUnderCamera } from '../frame/view'
import { rowOf, sendEnvoys } from '../league/league'
import { createLivingWorlds } from '../overseer/livingWorld'
import { recordCampaignGame } from '../telemetry/recordCampaignGame'
import { applyBurstFuel } from '../training/populations'
import { isColony } from '../worlds/colonies'
import { createHighScores, type HighScores, type ScoreList } from './highScores'
import {
  type GameType,
  nextScreen,
  QUIET_MS,
  type ScreenEvent,
  type ScreenState,
  screenAt,
} from './screenState'
import { DIFFICULTY_LIVES, ROCKS, rocksOfWorld, shipsOn } from './settings'
import { useSettings } from './SettingsProvider'

/** Put the game on a world, if it is not there already. */
const goTo = (state: GameState, id: WorldId) => {
  if (state.world.id !== id) state.world = worldOf(id)
}

/** The player's ship in a new round has room around it until this long after the countdown. */
const ROOM_MS = 1000

export interface GameScreenContextValue {
  screen: Accessor<ScreenState>
  /** Whether the game stands still. */
  paused: Accessor<boolean>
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
  highScores: HighScores
  /** The world of a game that is on, or that would start now. */
  worldOfGame: (game: GameType) => WorldId
  /** The worlds that the arena can be on, in the order of their orbits: Home, and each one that was ever won in a campaign. */
  openWorlds: () => readonly WorldId[]
  /** Hold the arena on this world from now on. */
  chooseWorld: (world: WorldId) => void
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
  const { settings, change } = useSettings()
  const highScores = createHighScores()
  /** Home, or the world that the address of the page asks for. */
  const first = engine.state.world
  const worlds = createLivingWorlds(first)
  /** Where the overseer is, or was last. */
  const [overseen, setOverseen] = createSignal<WorldId>(first.id)
  const saved = loadCampaign() ?? newCampaign(rowOf)
  const [campaign, setCampaign] = createSignal<Campaign>(saved)
  const [outcome, setOutcome] = createSignal<string>()
  const crossing = createCrossing(frame)
  /** The world of the campaign where the player is, or flies to. */
  const [visited, setVisited] = createSignal<WorldId>(first.id)
  const [wonWorlds, setWonWorlds] = createSignal(loadWonWorlds(saved))
  const openWorlds = createMemo(() =>
    byOrbit([HOME.id, first.id, ...wonWorlds()])
  )
  /** The arena is on this world until the player chooses another one. */
  const [asked, setAsked] = createSignal(
    first.id === HOME.id ? undefined : first.id
  )
  const arenaWorld = createMemo((): WorldId => {
    const world = asked() ?? settings().arenaWorld
    return openWorlds().includes(world) ? world : HOME.id
  })
  const [screen, setScreen] = createSignal<ScreenState>(screenAt('title'))

  const scoreList = (): ScoreList => {
    if (screen().game === 'campaign') return 'campaign'
    return settings().opponents === 0 ? 'alone' : 'arena'
  }

  const [away, setAway] = createSignal(false)

  createEffect(
    () => settings().meteredFire,
    (meteredFire) => {
      if (isWasmEngine(engine)) engine.setMeteredFire(meteredFire)
      else engine.state.meteredFire = meteredFire
    }
  )

  const enterArena = (state: GameState, world: WorldId) => {
    const { opponents, rocks, meteredFire, difficulty } = settings()
    const amount = ROCKS[rocks]
    if (isWasmEngine(engine)) {
      engine.setWorld(worldOf(world))
      engine.setMeteredFire(meteredFire)
      engine.setOpponentLives(DIFFICULTY_LIVES[difficulty])
      engine.startArena(opponents, amount)
      sendEnvoys(engine.state)
      applyBurstFuel(engine.state)
      return
    }
    goTo(state, world)
    state.meteredFire = meteredFire
    state.opponentLives = DIFFICULTY_LIVES[difficulty]
    startArena(state, DEFAULT_PLAYER_ID, opponents, engine.rng, amount)
    sendEnvoys(state)
    applyBurstFuel(state)
  }

  /** The watched world. On Home, envoys of all colonies compete in a never-ending tournament. */
  const enterWorld = (state: GameState) => {
    const { ships: chosen, overseerRocks } = settings()
    const ships = shipsOn(state.world, chosen)
    const rocks = rocksOfWorld(chosen, overseerRocks)
    if (isWasmEngine(engine)) {
      engine.setOpponentLives(PLAYER_STARTING_LIVES + 1)
    } else {
      state.opponentLives = PLAYER_STARTING_LIVES + 1
    }
    worlds.enter(state, { ships, rocks }, engine.rng, engine)
    if (
      state.world.id === HOME.id &&
      [...state.players.values()].some(
        (player) => isOpponent(player) && !isColony(player.from)
      )
    ) {
      sendEnvoys(state)
    }
    applyBurstFuel(state)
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
    setWonWorlds(keepWonWorlds(wonWorlds(), next))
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
    const { campaignRocks, campaignShips, meteredFire, difficulty } = settings()
    const rocks = ROCKS[campaignRocks]
    const opponents = shipsOn(world, campaignShips)
    if (isWasmEngine(engine)) {
      engine.setWorld(world)
      engine.setMeteredFire(meteredFire)
      engine.setOpponentLives(DIFFICULTY_LIVES[difficulty])
      engine.startArena(opponents, rocks)
      applyBurstFuel(engine.state)
      engine.startWithCountdown(DEFAULT_PLAYER_ID)
    } else {
      engine.mutate((state) => {
        state.world = world
        state.meteredFire = meteredFire
        state.opponentLives = DIFFICULTY_LIVES[difficulty]
        startArena(state, DEFAULT_PLAYER_ID, opponents, engine.rng, rocks)
        applyBurstFuel(state)
        startWithCountdown(state, DEFAULT_PLAYER_ID)
      })
    }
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
    const opened = openWorlds().includes(world.id) ? undefined : world.id
    keep(after)
    setOutcome(describeOutcome(won, won >= ROUNDS_TO_WIN, after, opened))
    const { campaignRocks } = settings()
    recordCampaignGame(world, before, rounds, campaignRocks)
  }

  /** After the last board of a game: on to the next world, or once more on this one. */
  const goOnWithCampaign = () => {
    const next = nextWorld(campaign())
    if (next === undefined) send(result())
    else if (next !== engine.state.world.id) crossOver(campaign())
    else {
      forgetOutcome()
      const camera = pointUnderCamera(frame.view)
      if (isWasmEngine(engine)) {
        const place = findFreePlace(
          engine.state,
          camera,
          ROUND_COUNTDOWN + ROOM_MS
        )
        engine.startNextGame(DEFAULT_PLAYER_ID, place)
      } else {
        engine.mutate((state) => {
          const place = findFreePlace(state, camera, ROUND_COUNTDOWN + ROOM_MS)
          startNextGame(state, DEFAULT_PLAYER_ID, place, engine.rng)
        })
      }
    }
  }

  const startGame = (game: GameType) => {
    if (settings().lastGame !== game) change({ lastGame: game })
    if (game === 'campaign') {
      const last = campaign()
      const isDone = nextWorld(last) === undefined
      const now = isDone ? newCampaign(rowOf, last.order) : last
      if (isDone) keep(now)
      crossOver(now)
      return
    }
    const world = arenaWorld()
    engine.mutate((state) => {
      if (game === 'arena') enterArena(state, world)
      else {
        state.world = worlds.last
        enterWorld(state)
      }
    })
    frame.startGame()
  }

  const clearGame = () => {
    crossing.stop()
    forgetOutcome()
    worlds.leave(engine.state, engine)
    showTitleWorldOnEngine(engine)
    // Behind the menus is always a globe.
    if (frame.map.isOpen) frame.view.zoom = 'normal'
  }

  /** While the player sets up the arena, the globe behind the menu is its world. */
  const worldBehind = createMemo(() => {
    const { phase, sub } = screen()
    return phase === 'title' && sub === 'arena' ? arenaWorld() : undefined
  })
  createEffect(worldBehind, (id) => {
    if (id === undefined || id === engine.state.world.id) return
    if (isWasmEngine(engine)) {
      engine.setWorld(worldOf(id))
    } else {
      engine.mutate((state) => {
        goTo(state, id)
        state.rocks.clear()
      })
    }
    showTitleWorldOnEngine(engine)
    frame.startGame()
  })

  /** From the map down to the world that the camera is at. */
  const travel = () => {
    const { chosen } = frame.map
    inputs.reset()
    if (chosen.id === engine.state.world.id) {
      frame.view.zoom = 'normal'
      return
    }
    engine.mutate((state) => {
      worlds.leave(state, engine)
      state.world = chosen
      enterWorld(state)
    })
    frame.startGame()
  }

  const beginNextRound = () => {
    const camera = pointUnderCamera(frame.view)
    if (isWasmEngine(engine)) {
      const place = findFreePlace(
        engine.state,
        camera,
        ROUND_COUNTDOWN + ROOM_MS
      )
      engine.startNextRound(DEFAULT_PLAYER_ID, place)
    } else {
      engine.mutate((state) => {
        const place = findFreePlace(state, camera, ROUND_COUNTDOWN + ROOM_MS)
        startNextRound(state, DEFAULT_PLAYER_ID, place, engine.rng)
      })
    }
  }

  const result = (): ScreenEvent => {
    const isCampaign = screen().game === 'campaign'
    const score = isCampaign
      ? campaignPoints(campaign())
      : isWasmEngine(engine)
        ? engine.pointsOf(DEFAULT_PLAYER_ID)
        : pointsOf(engine.state, DEFAULT_PLAYER_ID)
    const { endedAt, now } = engine.state
    const at = performance.now()
    const locked = endedAt === null ? 0 : endedAt + KEY_LOCK_DURATION - now
    // The press that ends the board must not choose a row of the result as well.
    const unlockAt = at + Math.max(QUIET_MS, locked)
    const isOver = isCampaign
      ? nextWorld(campaign()) === undefined
      : isGameOver(engine.state)
    // A campaign counts when all of its worlds are won.
    const isScored = isCampaign ? isOver : screen().game === 'arena'
    const row = isScored ? highScores.rowOf(scoreList(), score) : null
    return { type: 'end', isOver, score, row, at, unlockAt }
  }

  const send = (event: ScreenEvent) => {
    const next = nextScreen(screen(), event)
    if (next === screen()) return

    inputs.reset()
    const { phase } = screen()
    if (next.phase === 'playing' && phase !== 'paused') startGame(next.game)
    if (next.phase === 'title' && phase !== 'title') clearGame()
    setScreen(next)
  }

  /** What comes after a round. */
  const leaveRound = () => {
    const next = isWasmEngine(engine)
      ? engine.hasNextRound()
      : hasNextRound(engine.state)
    if (next) beginNextRound()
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
      if (game === 'arena') return arenaWorld()
      const isThere = screen().phase !== 'title'
      return isThere ? visited() : (nextWorld(campaign()) ?? HOME.id)
    },
    openWorlds,
    chooseWorld: (arenaWorld) => {
      setAsked(undefined)
      change({ arenaWorld })
    },
    highScores,
    scoreList,
    campaign,
    restartCampaign: () => keep(newCampaign(rowOf, campaign().order)),
    outcome,
  }

  return <GameScreenContext value={value}>{props.children}</GameScreenContext>
}
