import {
  PLAYER_STARTING_LIVES,
  RADIUS,
  ROCK_LARGE_RADIUS,
  ROUND_COUNTDOWN,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { fireEvent, screen, within } from '@testing-library/dom'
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
      mocks.engine = original.createWasmEngine({ ...options, seed: 'rounds' })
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
import {
  DEFAULT_PLAYER_ID,
  KEY_LOCK_DURATION,
} from '../../src/components/hexagonoids/constants'
import { TITLE_OPPONENTS } from '../../src/components/hexagonoids/engine/titleWorld'
import { HIGH_SCORES_KEY } from '../../src/components/hexagonoids/menu/highScores'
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
const up = (key: string) =>
  act(() => fireEvent.keyUp(document.activeElement ?? document.body, { key }))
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
    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    for (const [i, each] of [...state.players.values()].entries()) {
      wasmEngine.setPlayerScore(each.id, scores[i] ?? 0)
    }
    wasmEngine.setPlayerLives(DEFAULT_PLAYER_ID, 0)
    act(() => wasmEngine.killPlayer(DEFAULT_PLAYER_ID))
    frames()
  }
  /** Press and release thrust and fire ten times a second, until so long after the last crash. */
  const mash = (ms: number) => {
    while (state.now - (state.endedAt ?? 0) < ms) {
      for (const key of ['ArrowUp', ' ', 'Enter', 'a']) {
        down(key)
        up(key)
      }
      frames(6)
    }
  }
  /** The point of the globe under the camera, in the last picture. */
  const camera = () => {
    const rotation = lastCommit()?.[0].camera.rotation
    if (rotation === undefined) throw new Error('No picture')
    return new Vector3(0, 1, 0).applyRotationQuaternion(rotation)
  }
  return { ...game, framesFor, loseRound, mash, camera }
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
        selector: '.round-countdown *',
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
  // The last board has its eight seconds as well.
  const since = state.now - (state.endedAt ?? 0)
  expect(since).toBeGreaterThanOrEqual(CRASH_MS + BOARD_MS)
  expect(since).toBeLessThan(CRASH_MS + BOARD_MS + 100)

  expect(boards).toEqual(['Round 1 of 3', 'Round 2 of 3', 'Round 3 of 3'])
  expect(counts).toEqual(['3', '2', '1', '3', '2', '1'])
  // In a normal game the camera turns 0.4 degrees in a picture at most. A long way goes faster.
  expect(fastest).toBeGreaterThan(0)
  expect(fastest).toBeLessThan(1.5 * DEGREE)

  // The end: all points together, the three rounds, and the only rows of the whole game. Nothing else.
  const cells = within(screen.getByRole('table'))
    .getAllByRole('row')
    .map((row) => [...row.children].map(({ textContent }) => textContent))
  expect(cells).toEqual([
    ['Points', 'Round 1', 'Round 2', 'Round 3'],
    ['You', '300', '4000', '50'],
    ['Best AI', '2000', '2000', '2000'],
  ])
  expect(screen.getByText('4350')).toBeInTheDocument()
  expect(screen.getByText('New best')).toBeInTheDocument()
  expect(rows()).toEqual(expect.arrayContaining(['Play again', 'Back']))
  expect(boardTitle()).toBeNull()
  expect(screen.queryByRole('list')).toBeNull()
})

it('opens the scoreboard into the result, the best first, and folds it up again', async () => {
  const { state, player, frames, framesFor, loseRound } = await startArena()
  loseRound(300, 100, 2000, 300, 0)
  framesFor(CRASH_MS - 100)
  expect(boardTitle()).toBeNull()
  framesFor(200)
  expect(boardTitle()).toBe('Round 1 of 3')

  const points = () =>
    listed('Points of round 1').map((line) => line.textContent)
  const result = points()
  expect(result).toEqual([
    'Rust 2000',
    'You 300',
    'Haze 300',
    'Pale 100',
    'Cinder 0',
  ])

  // Whatever happens in the world, these points stay.
  const wasmEngine = mocks.engine
  if (wasmEngine === undefined) throw new Error('No engine')
  for (const { id } of state.players.values()) {
    for (let i = 0; i <= PLAYER_STARTING_LIVES; i++) {
      wasmEngine.killPlayer(id)
    }
  }
  frames(30)
  expect(points()).toEqual(result)

  framesFor(BOARD_MS)
  expect(boardTitle()).toBeNull()
  expect(listed('Opponents').map((line) => line.textContent)).toEqual([
    // The pilots go on with the points that they had. Only the player starts again.
    'Pale 100',
    'Rust 2000',
    'Haze 300',
    'Cinder 0',
  ])
  expect(player().score).toBe(0)
})

describe('a player who is alone', () => {
  const useStorage = (best?: number) => {
    const row = { initials: 'ACE', score: best, date: '2026-12-01' }
    const lists = { alone: best === undefined ? [] : [row] }
    stubStorage(
      new Map([
        [SETTINGS_KEY, '{"opponents":0}'],
        [HIGH_SCORES_KEY, JSON.stringify(lists)],
      ])
    )
  }
  const texts = () =>
    [...document.querySelectorAll('.sr-only, .game-menu')]
      .map(({ textContent }) => textContent)
      .join(' ')

  it('plays three rounds, and never reads a word about others', async () => {
    useStorage(5000)
    const { state, framesFor, loseRound, lastCommit } = await startArena()
    const distance = () => lastCommit()?.[0].camera.distance ?? Number.NaN
    const near = distance()
    expect(texts()).toBe('')

    loseRound(300)
    framesFor(CRASH_MS - 100)
    expect(boardTitle()).toBeNull()
    expect(distance()).toBe(near)
    framesFor(4000)
    // The camera is on its way out, and it is back before the next round begins.
    expect(distance()).toBeGreaterThan(near + 1)
    expect(boardTitle()).toBe('Round 1 of 3')
    expect(listed('Your rounds').map((line) => line.textContent)).toEqual([
      'Round 1 300',
    ])
    expect(screen.getByText('Best 5000')).toBeInTheDocument()
    framesFor(BOARD_MS - 3000)
    expect(state.nextRoundAt).not.toBeNull()
    framesFor(ROUND_COUNTDOWN)
    expect(state.endedAt).toBeNull()
    expect(distance()).toBeCloseTo(near, 3)

    expect(listed('Your rounds')).toHaveLength(1)
    loseRound(4000)
    framesFor(CRASH_MS + 500)
    expect(screen.getByText('Total 4300, best 5000')).toBeInTheDocument()
    framesFor(BOARD_MS + ROUND_COUNTDOWN)
    expect(state.endedAt).toBeNull()

    // The last round has no board. Its result comes when the keys work again.
    loseRound(50)
    framesFor(KEY_LOCK_DURATION - 100)
    expect([rows(), boardTitle()]).toEqual([[], null])
    expect(distance()).toBeGreaterThan(near + 0.5)
    framesFor(200)
    expect(rows()).toEqual(expect.arrayContaining(['Play again', 'Back']))
    const cells = within(screen.getByRole('table'))
      .getAllByRole('row')
      .map((row) => [...row.children].map(({ textContent }) => textContent))
    expect(cells).toEqual([
      ['Points', 'Round 1', 'Round 2', 'Round 3'],
      ['You', '300', '4000', '50'],
    ])
    expect(screen.getByText('4350')).toBeInTheDocument()
    expect(screen.getByText('Your best 5000')).toBeInTheDocument()
    expect(screen.getByText('2nd best')).toBeInTheDocument()
    expect(texts()).not.toMatch(/\bAI\b|generations|opponent/i)
  })

  it('reads what the best was when this game is better', async () => {
    useStorage(500)
    const { framesFor, loseRound } = await startArena()
    loseRound(700)
    framesFor(CRASH_MS + 500)
    expect(screen.getByText('New best')).toBeInTheDocument()
    for (const score of [50, 0]) {
      framesFor(BOARD_MS + ROUND_COUNTDOWN)
      loseRound(score)
      framesFor(CRASH_MS + 500)
    }
    framesFor(KEY_LOCK_DURATION)
    expect(screen.getByText('750')).toBeInTheDocument()
    expect(screen.getByText('Best before 500')).toBeInTheDocument()
  })

  it('has nothing to beat in the first game', async () => {
    useStorage()
    const { framesFor, loseRound } = await startArena()
    loseRound(700)
    framesFor(CRASH_MS + 500)
    expect(boardTitle()).toBe('Round 1 of 3')
    expect(texts()).not.toMatch(/best/i)
  })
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
  ])(
    'one press of %s goes on, but not in the first 4 seconds',
    async (_, go) => {
      const { framesFor, loseRound } = await startArena()
      loseRound(0)
      framesFor(3900)
      go()
      expect(isCounting()).toBe(false)
      framesFor(200)
      expect(isCounting()).toBe(false)
      go()
      expect(isCounting()).toBe(true)
    }
  )

  it('mashing thrust and fire from the last crash on does nothing for 4 seconds', async () => {
    const { state, framesFor, loseRound, mash } = await startArena()
    loseRound(0)
    mash(3900)
    expect(isCounting()).toBe(false)
    expect(boardTitle()).toBe('Round 1 of 3')
    framesFor(4100 - (state.now - (state.endedAt ?? 0)))
    expect(isCounting()).toBe(false)
    down('ArrowUp')
    expect(isCounting()).toBe(true)
  })

  it('needs a new press, and turning is none', async () => {
    const { framesFor, loseRound } = await startArena()
    loseRound(0)
    framesFor(4100)
    down(' ', { repeat: true })
    down('Enter', { repeat: true })
    down('ArrowLeft')
    down('v')
    expect(isCounting()).toBe(false)
  })

  it('flies from the first moment with a key that is held through the countdown', async () => {
    const { state, player, framesFor, loseRound } = await startArena()
    loseRound(0)
    framesFor(4100)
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

  it('folds up the board in the picture, to make room for the menu', async () => {
    const { lists, framesFor, loseRound } = await startArena()
    loseRound(400)
    framesFor(CRASH_MS - 100)
    const closed = lists.words.count
    framesFor(3000)
    const open = lists.words.count
    down('Escape')
    const inPause = lists.words.count
    down('Escape')
    framesFor(1000)
    expect(open).toBeGreaterThan(closed)
    expect(inPause).toBe(closed)
    expect(lists.words.count).toBe(open)
  })

  it('leaves the game from there, with the points of all rounds so far', async () => {
    const { state, player, framesFor, loseRound } = await startArena()
    loseRound(400)
    framesFor(CRASH_MS + BOARD_MS + ROUND_COUNTDOWN + 200)
    const wasmEngine = mocks.engine
    if (wasmEngine === undefined) throw new Error('No engine')
    wasmEngine.setPlayerScore(player().id, 50)
    down('Escape')
    click('End game')
    expect(screen.getByText('450')).toBeInTheDocument()
    expect(screen.getByText('New best')).toBeInTheDocument()
    expect(state.players.has('player-1')).toBe(false)
    expect(state.players.size).toBe(TITLE_OPPONENTS)
    framesFor(FRAME_MS)
    expect(screen.queryByRole('list')).toBeNull()
  })
})

describe('after the last round', () => {
  const lastRound = async () => {
    const game = await startArena()
    for (const score of [0, 0]) {
      game.loseRound(score)
      game.framesFor(4100)
      down('Enter')
      game.framesFor(ROUND_COUNTDOWN + 100)
    }
    return game
  }
  const end = async (...points: number[]) => {
    const game = await lastRound()
    game.loseRound(...points)
    game.framesFor(CRASH_MS + BOARD_MS + 100)
    return game
  }
  const waitAMoment = () => {
    const later = performance.now() + 4001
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

  it('the board folds up, and all of the hud goes away with it', async () => {
    const { lists, framesFor, loseRound } = await lastRound()
    loseRound(0)
    framesFor(CRASH_MS + 1000)
    expect(boardTitle()).toBe('Round 3 of 3')
    expect(lists.words.count).toBeGreaterThan(150)
    framesFor(BOARD_MS - 900)
    expect(rows()).toHaveLength(2)
    expect(lists.words.count).toBeGreaterThan(50)
    framesFor(700)
    expect(lists.words.count).toBe(0)

    // It is back in the next game.
    waitAMoment()
    down('Enter')
    framesFor(FRAME_MS)
    expect(lists.words.count).toBeGreaterThan(50)
  })

  it.each([
    ['the rows', 0],
    ['the letters of a new high score', 5000],
  ])('%s survive the presses that end the board', async (_, points) => {
    const { state, framesFor, loseRound, mash } = await lastRound()
    // The clock of the page goes with that of the game.
    vi.spyOn(performance, 'now').mockImplementation(() => 1000 + state.now)
    loseRound(points)
    const letters = () =>
      screen
        .queryAllByRole('spinbutton')
        .map((letter) => letter.getAttribute('aria-valuetext'))
    mash(3950)
    expect(rows()).toEqual([])
    expect(boardTitle()).toBe('Round 3 of 3')
    down('ArrowUp')
    framesFor(100)
    // A key goes down again, and that ends the board.
    down(' ')
    expect(boardTitle()).toBeNull()
    const before = [rows(), letters(), document.activeElement]
    expect(letters()).toHaveLength(points > 0 ? 3 : 0)
    expect(rows()).toContain('Play again')

    // Half a second of nothing.
    up(' ')
    mash(4350)
    click('Play again')
    click('Back')
    expect([rows(), letters(), document.activeElement]).toEqual(before)
    // Thrust has been down since then, and goes on repeating.
    down('ArrowUp')
    framesFor(300)
    down('ArrowUp', { repeat: true })
    expect([rows(), letters(), document.activeElement]).toEqual(before)

    up('ArrowUp')
    down('ArrowUp')
    expect([letters(), document.activeElement]).not.toEqual(before.slice(1))
    click('Play again')
    expect(rows()).toEqual([])
    expect(state.endedAt).toBeNull()
  })

  it('pauses on the last board, and has its result also from there', async () => {
    const { state, framesFor, loseRound } = await lastRound()
    loseRound(0)
    framesFor(3000)
    down('Escape')
    expect(rows().slice(0, 2)).toEqual(['Resume', 'End game'])
    const { now } = state
    framesFor(20_000)
    expect(state.now).toBe(now)
    down('Escape')
    framesFor(500)
    expect(boardTitle()).toBe('Round 3 of 3')

    down('Escape')
    click('End game')
    expect(rows()).toEqual(['Play again', 'Back'])
    expect(screen.getByRole('table')).toBeInTheDocument()
    // Nobody was flying, so the keys work at once.
    down('Enter')
    expect(state.rounds).toEqual([])
    expect(state.endedAt).toBeNull()
  })

  it('Escape goes back to the screen of the arena, and clears the world', async () => {
    const { state, frames } = await end(0)
    waitAMoment()
    down('Escape')
    frames()
    expect(rows()).toContain('Play')
    expect(state.players.has('player-1')).toBe(false)
    expect(state.players.size).toBe(TITLE_OPPONENTS)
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
