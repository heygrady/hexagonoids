import {
  type EngineInstance,
  killPlayer,
  PLAYER_STARTING_LIVES,
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROUND_COUNTDOWN,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { fireEvent, screen, within } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  engine: undefined as EngineInstance | undefined,
}))

vi.mock('@heygrady/hexagonoids-engine', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@heygrady/hexagonoids-engine')>()
  const createGame: typeof original.createGame = (options) => {
    mocks.engine = original.createGame({ ...options, seed: 'rounds' })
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
import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import { SETTINGS_KEY } from '../../src/components/hexagonoids/menu/settings'
import { act, cleanUpGame, renderGame } from '../helpers/renderGame'
import { stubStorage } from '../helpers/storage'

// The first test loads the whole game.
vi.setConfig({ testTimeout: 60_000 })

const FRAME_MS = 16
const DEGREE = Math.PI / 180

beforeEach(() => {
  stubStorage(new Map([[SETTINGS_KEY, '{"opponents":4}']]))
})
afterEach(() => {
  cleanUpGame()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const button = (name: string) => screen.getByRole('button', { name })
const click = (name: string) => act(() => fireEvent.click(button(name)))
const down = (key: string, init: KeyboardEventInit = {}) =>
  act(() =>
    fireEvent.keyDown(document.activeElement ?? document.body, { key, ...init })
  )
const rows = () => screen.queryAllByRole('button').map((r) => r.textContent)
const boardTitle = () =>
  screen.queryByRole('heading', { level: 3 })?.textContent ?? null
const listed = (name: string) =>
  within(screen.getByRole('list', { name })).getAllByRole('listitem')

/** Start the arena, and let everybody come in. */
async function startArena() {
  const game = await renderGame(() => mocks.engine)
  click('Arena')
  click('Play')
  game.safeFrames(330)
  const { state, player, frames, lastCommit } = game

  const framesFor = (ms: number) => frames(Math.ceil(ms / FRAME_MS))
  /** Lose the last ship, with these points for the player and for the opponents. */
  const loseRound = (...scores: number[]) => {
    for (const [i, each] of [...state.players.values()].entries()) {
      each.score = scores[i] ?? 0
    }
    player().lives = 0
    act(() => killPlayer(state, DEFAULT_PLAYER_ID))
    frames()
  }
  /** The point of the globe under the camera, in the last picture. */
  const camera = () => {
    const rotation = lastCommit()?.[0].rotation
    if (rotation === undefined) throw new Error('No picture')
    return new Vector3(0, 1, 0).applyRotationQuaternion(rotation)
  }
  return { ...game, framesFor, loseRound, camera }
}

const angle = (a: Vector3, b: { x: number; y: number; z: number }) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))

it('plays three rounds without a key in between, and the camera never jumps', async () => {
  const { state, player, frames, camera, loseRound } = await startArena()
  const boards: string[] = []
  const counts: string[] = []
  let last = camera()
  let fastest = 0

  /** Draws pictures until something is so, and looks at each. */
  const until = (isSo: () => boolean) => {
    for (let i = 0; !isSo(); i++) {
      if (i > 2000) throw new Error('It never came')
      frames()
      const now = camera()
      fastest = Math.max(fastest, angle(last, now))
      last = now
      const board = boardTitle()
      if (board !== null && boards.at(-1) !== board) boards.push(board)
      const count = screen.queryByText(/^[0-9]$/, {
        selector: '.scoreboard-countdown *',
      })?.textContent
      if (count != null && counts.at(-1) !== count) counts.push(count)
    }
  }

  for (const [i, points] of [300, 4000, 50].entries()) {
    loseRound(points, 100, 2000)
    expect(rows()).toEqual([])
    if (i === 2) break
    until(() => state.nextRoundAt !== null)
    // The new ship has room, and starts with everything that a round needs.
    const { shipId, lives, score } = player()
    const ship = state.ships.get(shipId ?? '')
    if (ship === undefined) throw new Error('No ship')
    expect([lives, score]).toEqual([PLAYER_STARTING_LIVES, 0])
    until(() => state.endedAt === null)
    for (const rock of state.rocks.values()) {
      const room = angle(new Vector3(rock.x, rock.y, rock.z), ship)
      expect(room).toBeGreaterThan(ROCK_LARGE_RADIUS / RADIUS + 2 * DEGREE)
    }
    expect(boardTitle()).toBeNull()
  }
  until(() => rows().length > 0)

  expect(boards).toEqual(['Round 1 of 3', 'Round 2 of 3', 'Round 3 of 3'])
  expect(counts).toEqual(['3', '2', '1', '3', '2', '1'])
  // In a normal game the camera turns 0.4 degrees in a picture at most. A long way goes faster.
  expect(fastest).toBeGreaterThan(0)
  expect(fastest).toBeLessThan(1.5 * DEGREE)

  // The end: all three rounds, all points together, and the only rows of the whole game.
  const table = screen.getByRole('table')
  const cells = within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent)
  expect(cells).toEqual(['Round 13002000', 'Round 240002000', 'Round 3502000'])
  expect(screen.getByText('Score 4350, new best')).toBeInTheDocument()
  expect(rows()).toEqual(expect.arrayContaining(['Play again', 'Back']))
})

it('opens the scoreboard into the result, the best first, and folds it up again', async () => {
  const { state, frames, framesFor, loseRound } = await startArena()
  loseRound(300, 100, 2000, 300, 0)
  framesFor(CRASH_MS - 100)
  expect(boardTitle()).toBeNull()
  framesFor(200)
  expect(boardTitle()).toBe('Round 1 of 3')

  const byPlace = () =>
    listed('Points of round 1')
      .map((line) => ({
        place: Number(line.style.getPropertyValue('--place')),
        points: line.textContent,
        isPlayer: line.classList.contains('scoreboard-player'),
      }))
      .toSorted((a, b) => a.place - b.place)
  const result = byPlace()
  expect(result.map(({ points }) => points)).toEqual([
    '2000',
    '300',
    '300',
    '100',
    '0',
  ])
  expect(result.map(({ isPlayer }) => isPlayer).indexOf(true)).toBe(1)

  // Whatever happens in the world, these points stay.
  for (const { id } of state.players.values()) {
    for (let i = 0; i <= PLAYER_STARTING_LIVES; i++) killPlayer(state, id)
  }
  frames(30)
  expect(byPlace()).toEqual(result)

  framesFor(BOARD_MS)
  expect(boardTitle()).toBeNull()
  expect(listed('Opponents').map((line) => line.textContent)).toEqual([
    '0',
    '0',
    '0',
    '0',
  ])
})

describe('in a hurry', () => {
  const isCounting = () => mocks.engine?.state.nextRoundAt !== null

  it.each([
    ['fire', () => down(' ')],
    ['thrust', () => down('ArrowUp')],
    ['Enter', () => down('Enter')],
    [
      'a tap',
      () => {
        const canvas = document.querySelector('canvas')
        if (canvas === null) throw new Error('No canvas')
        act(() => fireEvent.pointerDown(canvas))
      },
    ],
  ])('one press of %s goes on, but not in the first second', async (_, go) => {
    const { framesFor, loseRound } = await startArena()
    loseRound(0)
    framesFor(900)
    go()
    expect(isCounting()).toBe(false)
    framesFor(200)
    go()
    expect(isCounting()).toBe(true)
  })

  it('needs a new press, and turning is none', async () => {
    const { framesFor, loseRound } = await startArena()
    loseRound(0)
    framesFor(3000)
    down(' ', { repeat: true })
    down('Enter', { repeat: true })
    down('ArrowLeft')
    down('v')
    expect(isCounting()).toBe(false)
  })

  it('flies from the first moment with a key that is held through the countdown', async () => {
    const { state, player, framesFor, loseRound } = await startArena()
    loseRound(0)
    framesFor(2000)
    down('ArrowUp')
    framesFor(ROUND_COUNTDOWN - 100)
    const speed = () =>
      state.ships.get(player().shipId ?? '')?.angularVelocity.length()
    expect(speed()).toBe(0)
    framesFor(300)
    expect(speed()).toBeGreaterThan(0)
  })
})

describe('Escape between two rounds', () => {
  it.each([
    ['the crash', 500],
    ['the board', 3000],
    ['the countdown', CRASH_MS + BOARD_MS + 1000],
  ])('pauses in %s, and goes on from there', async (_, ms) => {
    const { state, framesFor, loseRound } = await startArena()
    loseRound(400)
    framesFor(ms)
    down('Escape')
    expect(rows().slice(0, 2)).toEqual(['Resume', 'End game'])
    expect(boardTitle()).toBeNull()
    const { now } = state
    framesFor(20_000)
    expect(state.now).toBe(now)
    down('Escape')
    framesFor(CRASH_MS + BOARD_MS + ROUND_COUNTDOWN - ms + 200)
    expect(state.endedAt).toBeNull()
    expect(rows()).toEqual([])
  })

  it('leaves the game from there, with the points of all rounds so far', async () => {
    const { state, player, framesFor, loseRound } = await startArena()
    loseRound(400)
    framesFor(CRASH_MS + BOARD_MS + ROUND_COUNTDOWN + 200)
    player().score = 50
    down('Escape')
    click('End game')
    expect(screen.getByText('Score 450, new best')).toBeInTheDocument()
    expect(state.players.size).toBe(0)
    framesFor(FRAME_MS)
    expect(screen.queryByRole('list')).toBeNull()
  })
})

describe('after the last round', () => {
  const end = async (...points: number[]) => {
    const game = await startArena()
    for (const score of [0, 0]) {
      game.loseRound(score)
      game.framesFor(1100)
      down('Enter')
      game.framesFor(ROUND_COUNTDOWN + 100)
    }
    game.loseRound(...points)
    game.framesFor(CRASH_MS + 100)
    return game
  }
  const waitAMoment = () => {
    const later = performance.now() + 501
    vi.spyOn(performance, 'now').mockReturnValue(later)
  }

  it('the world goes on, and one press plays again', async () => {
    const { state, player, framesFor } = await end(0)
    const { now } = state
    framesFor(1000)
    expect(state.now).toBeGreaterThan(now)
    expect(state.players.size).toBe(5)
    expect(rows()).toEqual(['Play again', 'Back'])
    expect(button('Play again')).toHaveFocus()

    // Not with a key that was meant for the ship.
    down(' ')
    expect(rows()).toHaveLength(2)
    waitAMoment()
    down(' ')
    expect(rows()).toEqual([])
    expect(state.rounds).toEqual([])
    expect(state.endedAt).toBeNull()
    expect(player().alive).toBe(true)
  })

  it('Escape goes back to the screen of the arena, and clears the world', async () => {
    const { state, frames } = await end(0)
    waitAMoment()
    down('Escape')
    frames()
    expect(rows()).toContain('Play')
    expect(state.players.size).toBe(0)
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
  })

  it('stands still while the player is in another window', async () => {
    const { state, framesFor } = await end(0)
    act(() => fireEvent.blur(window))
    const { now } = state
    framesFor(1000)
    expect(state.now).toBe(now)
    expect(rows()).toEqual(['Play again', 'Back'])
    act(() => fireEvent.focus(window))
    framesFor(1000)
    expect(state.now).toBeGreaterThan(now)
  })
})
