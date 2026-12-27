import {
  ARENA_ENTRY_PERIOD,
  type EngineInstance,
  killPlayer,
  ROUND_COUNTDOWN,
} from '@heygrady/hexagonoids-engine'
import { fireEvent, screen } from '@testing-library/dom'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  engine: undefined as EngineInstance | undefined,
}))

vi.mock('@heygrady/hexagonoids-engine', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@heygrady/hexagonoids-engine')>()
  const createGame: typeof original.createGame = (options) => {
    mocks.engine = original.createGame({ ...options, seed: 'campaign' })
    return mocks.engine
  }
  return { ...original, createGame }
})
vi.mock('@heygrady/solid-tone', () => ({
  play: vi.fn(),
  hold: vi.fn(),
  release: vi.fn(),
  LazyAudio: () => null,
}))
// Nobody learns here: training needs web workers.
vi.mock('../../src/components/hexagonoids/training/startPopulations', () => ({
  startPopulations: () => ({
    evolve: async () => {},
    stop: async () => {},
    close: async () => {},
  }),
}))

import {
  BOARD_MS,
  CRASH_MS,
} from '../../src/components/hexagonoids/arena/roundFlow'
import { CAMPAIGN_KEY } from '../../src/components/hexagonoids/campaign/campaign'
import { STAGES } from '../../src/components/hexagonoids/campaign/stages'
import {
  DEFAULT_PLAYER_ID,
  KEY_LOCK_DURATION,
} from '../../src/components/hexagonoids/constants'
import { act, cleanUpGame, renderGame } from '../helpers/renderGame'

// The first test loads the whole game.
vi.setConfig({ testTimeout: 60_000 })

const FRAME_MS = 16

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanUpGame()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const click = (name: string) =>
  act(() => fireEvent.click(screen.getByRole('button', { name })))
const press = (key: string) =>
  act(() => {
    const target = document.activeElement ?? document.body
    fireEvent.keyDown(target, { key })
    fireEvent.keyUp(target, { key })
  })
const saved = () => JSON.parse(localStorage.getItem(CAMPAIGN_KEY) ?? 'null')

async function openCampaign() {
  const game = await renderGame(() => mocks.engine)
  click('Campaign')
  const { state, player, frames, safeFrames } = game
  const framesFor = (ms: number) => frames(Math.ceil(ms / FRAME_MS))

  /** Wait for the flight, for 3, 2, 1, and until everybody is there. */
  const arrive = () => {
    for (let i = 0; state.nextRoundAt === null; i++) {
      if (i > 600) throw new Error('It never came')
      frames()
    }
    // Only so few rocks that nothing happens to the player.
    safeFrames(Math.ceil((ROUND_COUNTDOWN + ARENA_ENTRY_PERIOD) / FRAME_MS))
  }
  /** Lose the last ship, with these points for the player and for every pilot. */
  const loseRound = (mine: number, theirs: number) => {
    for (const each of state.players.values()) {
      each.score = each.opponent ? theirs : mine
      each.roundPoints = each.score
    }
    player().lives = 0
    act(() => killPlayer(state, DEFAULT_PLAYER_ID))
    frames()
  }
  /** Three rounds. The last board is still there at the end. */
  const playWorld = (...rounds: Array<[mine: number, theirs: number]>) => {
    for (const [i, round] of rounds.entries()) {
      if (i > 0) framesFor(CRASH_MS + BOARD_MS + ROUND_COUNTDOWN + 100)
      loseRound(...round)
    }
    framesFor(CRASH_MS + 200)
  }
  return { ...game, framesFor, arrive, loseRound, playWorld }
}
const WON: [number, number] = [9000, 1000]
const LOST: [number, number] = [2000, 1000]

it('goes from world to world, each with more rocks and more pilots', async () => {
  const { state, arrive, playWorld, framesFor } = await openCampaign()
  expect(screen.getByText('World 1 of 10: Pale')).toBeInTheDocument()
  click('Play')
  expect(screen.queryByRole('button')).toBeNull()

  const seen: unknown[] = []
  const texts: string[] = []
  const rounds = [
    [WON, WON, WON],
    [LOST, WON, WON],
  ]
  for (const each of rounds) {
    arrive()
    seen.push([state.world.id, state.players.size - 1, state.globeRocks])
    playWorld(...each)
    texts.push(document.body.textContent ?? '')
    framesFor(BOARD_MS)
  }
  arrive()
  seen.push([state.world.id, state.players.size - 1, state.globeRocks])
  expect(seen).toEqual([
    ['pale', 3, STAGES[0].rocks],
    ['rust', 5, STAGES[1].rocks],
    ['haze', 8, STAGES[2].rocks],
  ])
  expect(texts[0]).toContain('You won 3 of 3. Next: Rust')
  expect(texts[1]).toContain('You won 2 of 3. Next: Haze')
  // There are five pilots on Rust.
  expect(texts[1]).toContain('Round 1 lost: you 2000, Rust 5000')
  expect(texts[1]).toContain('Round 3 won: you 9000, Rust 5000')
  expect(saved()).toMatchObject({
    won: [
      { points: 27_000, tries: 1 },
      { points: 20_000, tries: 1 },
    ],
    lost: 0,
  })
  // All of them are pilots of that world.
  const from = [...state.players.values()].filter(({ opponent }) => opponent)
  expect(new Set(from.map((pilot) => pilot.from))).toEqual(new Set(['haze']))
})

it('plays the same world again at once after a lost game', async () => {
  const { state, arrive, playWorld, framesFor, player } = await openCampaign()
  click('Play')
  arrive()
  const pilots = [...state.players.keys()]
  playWorld(WON, LOST, LOST)
  expect(document.body).toHaveTextContent('You won 1 of 3. Again!')
  framesFor(BOARD_MS + 100)
  expect(state.world.id).toBe('pale')
  expect(state.rounds).toEqual([])
  expect(state.nextRoundAt).not.toBeNull()
  expect(document.body).toHaveTextContent('Round 1')
  expect([...state.players.keys()]).toEqual(pilots)
  expect(player()).toMatchObject({ score: 0, alive: true })
  expect(saved()).toMatchObject({ won: [], lost: 1 })
})

it('is saved, and goes on there on another day', async () => {
  const first = await openCampaign()
  click('Play')
  first.arrive()
  first.playWorld(WON, WON, LOST)
  // Before the flight has even begun.
  press('Escape')
  click('Leave')
  press('Enter')
  expect(screen.getByText('World 2 of 10: Rust')).toBeInTheDocument()
  cleanUpGame()

  const { state, arrive } = await openCampaign()
  expect(screen.getByText('World 2 of 10: Rust')).toBeInTheDocument()
  click('Play')
  arrive()
  expect(state.world.id).toBe('rust')
})

it('starts over only on a second press', async () => {
  localStorage.setItem(
    CAMPAIGN_KEY,
    JSON.stringify({ ...(await orderOf()), won: [{ points: 50, tries: 2 }] })
  )
  await openCampaign()
  expect(screen.getByText('World 2 of 10: Rust')).toBeInTheDocument()
  click('Start over')
  expect(screen.getByText('World 2 of 10: Rust')).toBeInTheDocument()
  click('Press again to start over')
  expect(screen.getByText('World 1 of 10: Pale')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
  // The keys still find a row.
  press('ArrowDown')
  expect(document.activeElement?.textContent).toMatch(/Play|Back/)
})

it('takes no keys on the way, and can be left there', async () => {
  const { state, frames, framesFor } = await openCampaign()
  click('Play')
  frames(100)
  const { now } = state
  for (const key of ['v', 'ArrowRight', 'ArrowUp', ' ', 'Enter']) press(key)
  framesFor(300)
  expect(state.players.size).toBe(0)
  press('Escape')
  framesFor(5000)
  // Everything stands still in a pause.
  expect(state.players.size).toBe(0)
  click('Leave')
  framesFor(5000)
  expect(state.players.size).toBe(0)
  expect(state.now).toBeGreaterThanOrEqual(now)
  expect(screen.getByRole('button', { name: 'Campaign' })).toHaveFocus()
})

it('ends after the tenth world, and begins again', async () => {
  const won = Array.from({ length: 9 }, () => ({ points: 1000, tries: 1 }))
  localStorage.setItem(
    CAMPAIGN_KEY,
    JSON.stringify({ ...(await orderOf()), won })
  )
  const { state, arrive, playWorld, framesFor } = await openCampaign()
  expect(screen.getByText('World 10 of 10: Ultima')).toBeInTheDocument()
  click('Play')
  arrive()
  expect(state.globeRocks).toBe(STAGES[9].rocks)
  playWorld(WON, WON, WON)
  expect(document.body).toHaveTextContent('That was the last world!')
  framesFor(BOARD_MS + KEY_LOCK_DURATION)
  expect(screen.getByText('36000')).toBeInTheDocument()
})

/** A campaign that stands at its start. */
async function orderOf() {
  const { newCampaign } =
    await import('../../src/components/hexagonoids/campaign/campaign')
  return newCampaign(() => ({ turns: 0, middle: undefined }))
}
