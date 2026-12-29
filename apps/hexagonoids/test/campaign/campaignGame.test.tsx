import {
  ARENA_ENTRY_PERIOD,
  ROUND_COUNTDOWN,
} from '@heygrady/hexagonoids-engine'
import { fireEvent, screen } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import type { WasmEngineInstance } from '../../src/components/hexagonoids/engine/wasmEngine'

const mocks = vi.hoisted(() => ({
  engine: undefined as WasmEngineInstance | undefined,
}))

vi.mock(
  '../../src/components/hexagonoids/engine/wasmEngine',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('../../src/components/hexagonoids/engine/wasmEngine')
      >()
    const createWasmEngine = (
      options?: Parameters<typeof original.createWasmEngine>[0]
    ) => {
      mocks.engine = original.createWasmEngine({ ...options, seed: 'campaign' })
      return mocks.engine
    }
    return { ...original, createWasmEngine }
  }
)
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
import {
  DEFAULT_PLAYER_ID,
  KEY_LOCK_DURATION,
} from '../../src/components/hexagonoids/constants'
import { TITLE_OPPONENTS } from '../../src/components/hexagonoids/engine/titleWorld'
import { HIGH_SCORES_KEY } from '../../src/components/hexagonoids/menu/highScores'
import { ROCKS } from '../../src/components/hexagonoids/menu/settings'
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
    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    for (const each of state.players.values()) {
      wasmEngine.setPlayerScore(each.id, each.opponent ? theirs : mine)
    }
    wasmEngine.setPlayerLives(DEFAULT_PLAYER_ID, 0)
    act(() => wasmEngine.killPlayer(DEFAULT_PLAYER_ID))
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
const WON: [number, number] = [9000, 4500]
const LOST: [number, number] = [2000, 4500]

it('goes from world to world, each full of rocks and pilots from the first one on', async () => {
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
    ['pale', 4, ROCKS.high],
    ['rust', 8, ROCKS.high],
    ['haze', 15, ROCKS.high],
  ])
  expect(texts[0]).toContain('You won 3 of 3. Pale is open in the Arena')
  expect(texts[1]).toContain('You won 2 of 3. Rust is open in the Arena')
  // Competing against the world's best individual pilot (4500 each round).
  expect(texts[1]).toContain('Round 1 lost: you 2000, Rust 4500')
  expect(texts[1]).toContain('Round 3 won: you 9000, Rust 4500')
  expect(saved()).toMatchObject({
    won: [
      { points: 27_000, theirs: 13_500, tries: 1 },
      { points: 20_000, theirs: 13_500, tries: 1 },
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

it('takes other rocks in the middle of a campaign, and keeps what is won', async () => {
  const won = [{ points: 50, tries: 2 }]
  localStorage.setItem(
    CAMPAIGN_KEY,
    JSON.stringify({ ...(await orderOf()), won })
  )
  const { state, arrive } = await openCampaign()
  const rocks = () => screen.getByRole('spinbutton', { name: 'Rocks' })
  expect(rocks()).toHaveAttribute('aria-valuetext', 'High')
  press('ArrowDown')
  press('ArrowDown')
  press('ArrowRight')
  expect(rocks()).toHaveAttribute('aria-valuetext', 'Max')
  click('Play')
  arrive()
  expect([state.world.id, state.globeRocks]).toEqual(['rust', ROCKS.max])
  expect(saved()).toMatchObject({ won, lost: 0 })
  cleanUpGame()

  // It is there on another day, and the rocks of the arena are not changed.
  await openCampaign()
  expect(rocks()).toHaveAttribute('aria-valuetext', 'Max')
  click('Back')
  click('Arena')
  expect(rocks()).toHaveAttribute('aria-valuetext', 'Medium')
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
  expect(document.activeElement?.textContent).toMatch(/Play|Ships|Rocks|Back/)
})

it('opens each world in the arena once, for ever', async () => {
  // Pale was won before the game wrote down which worlds are open.
  const won = [{ points: 50, tries: 2 }]
  const before = JSON.stringify({ ...(await orderOf()), won })
  localStorage.setItem(CAMPAIGN_KEY, before)
  const worlds = () => {
    const row = screen.getByRole('spinbutton', { name: 'World' })
    return Array.from({ length: Number(row.ariaValueMax) }, () => {
      click('Next World')
      return row.getAttribute('aria-valuetext')
    })
  }
  await openCampaign()
  click('Start over')
  click('Press again to start over')
  click('Back')
  click('Arena')
  expect(worlds()).toEqual(['Pale', 'Home'])
  cleanUpGame()

  // It is no news when it is won again, but Rust is.
  const { arrive, playWorld, framesFor } = await openCampaign()
  click('Play')
  arrive()
  playWorld(WON, WON, WON)
  expect(document.body).toHaveTextContent('You won 3 of 3. Next: Rust')
  framesFor(BOARD_MS)
  arrive()
  playWorld(WON, LOST, LOST)
  expect(document.body).toHaveTextContent('You won 1 of 3. Again!')
  framesFor(BOARD_MS + 100)
  arrive()
  playWorld(WON, WON, LOST)
  expect(document.body).toHaveTextContent('Rust is open in the Arena')
  press('Escape')
  click('Leave')
  click('Arena')
  expect(worlds()).toEqual(['Pale', 'Rust', 'Home'])
})

it('takes no keys on the way, and can be left there', async () => {
  const { state, frames, framesFor } = await openCampaign()
  click('Play')
  frames(100)
  const { now } = state
  for (const key of ['v', 'ArrowRight', 'ArrowUp', ' ', 'Enter']) press(key)
  framesFor(300)
  expect(state.players.has('player-1')).toBe(false)
  expect(state.players.size).toBe(TITLE_OPPONENTS)
  press('Escape')
  framesFor(5000)
  // Everything stands still in a pause.
  expect(state.players.has('player-1')).toBe(false)
  expect(state.players.size).toBe(TITLE_OPPONENTS)
  click('Leave')
  framesFor(5000)
  expect(state.players.has('player-1')).toBe(false)
  expect(state.players.size).toBe(TITLE_OPPONENTS)
  expect(state.now).toBeGreaterThanOrEqual(now)
  expect(screen.getByRole('button', { name: 'Campaign' })).toHaveFocus()
})

describe('the end', () => {
  /** The last world is won, and the result is there. */
  async function finish() {
    // The first one is from a time when the points of its pilots were not kept.
    const won = Array.from({ length: 9 }, (_, i) =>
      i === 0
        ? { points: 1000, tries: 1 }
        : { points: 1000, theirs: 400 + i, tries: 2 }
    )
    const campaign = { ...(await orderOf()), won }
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(campaign))
    const game = await openCampaign()
    click('Play')
    game.arrive()
    expect(game.state.world.id).toBe('ultima')
    expect(game.state.globeRocks).toBe(ROCKS.high)
    game.playWorld(WON, WON, WON)
    expect(document.body).toHaveTextContent('Ultima is open in the Arena')
    game.framesFor(BOARD_MS + KEY_LOCK_DURATION)
    // Now it takes keys that were not meant for the ship.
    const later = performance.now() + KEY_LOCK_DURATION
    vi.spyOn(performance, 'now').mockReturnValue(later)
    return game
  }

  it('has all worlds with the points of both sides, and the total', async () => {
    await finish()
    expect(screen.getByText('36000')).toBeInTheDocument()
    expect(document.body).toHaveTextContent('All 10 worlds won in 18 games')
    const rows = screen.getAllByRole('row').map((row) => row.textContent)
    const ultima = 3 * WON[1]
    expect(rows.join(' ')).toBe(
      `WorldYouAI Pale1000- Rust1000401 Haze1000402 Cinder1000403 Brim1000404 WorldYouAI Magnus1000405 Amber1000406 Halo1000407 Deep1000408 Ultima27000${ultima}`
    )
  })

  it('has a list of high scores of its own', async () => {
    await finish()
    expect(document.body).toHaveTextContent('New best')
    for (const letter of 'ace') press(letter)
    click('Back')
    expect(screen.getByText('All 10 worlds won')).toBeInTheDocument()
    expect(document.body).toHaveTextContent('Score 36000, new best')
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
    const lists = JSON.parse(localStorage.getItem(HIGH_SCORES_KEY) ?? 'null')
    expect(lists.campaign).toMatchObject([{ initials: 'ACE', score: 36_000 }])
    expect([lists.arena, lists.alone]).toEqual([[], []])

    click('Back')
    click('High scores')
    const list = screen.getByRole('region', { name: 'Campaign' })
    expect(list).toHaveTextContent('ACE36000')
  })

  it('is the beginning of a new campaign, in the order of now', async () => {
    const { arrive, state } = await finish()
    click('Play again')
    arrive()
    expect(state.world.id).toBe('pale')
    expect(saved()).toMatchObject({ won: [], lost: 0 })
  })
})

/** A campaign that stands at its start. */
async function orderOf() {
  const { newCampaign } =
    await import('../../src/components/hexagonoids/campaign/campaign')
  return newCampaign(() => ({ turns: 0, middle: undefined }))
}
